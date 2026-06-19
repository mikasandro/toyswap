import { NextResponse } from "next/server";
import { corsOptions, withCors } from "@/lib/cors";
import {
  SUBSCRIPTION_NAME,
  SUBSCRIPTION_PRICE_CENTS,
} from "@/lib/pricing";
import {
  buildCheckoutMetadata,
  resolveSubscriptionCheckoutDiscounts,
} from "@/lib/referral-subscription";
import { buildSubscriptionCheckoutOptions } from "@/lib/stripe-subscription-offer";
import { getStripeCheckoutBranding } from "@/lib/stripe-branding";
import { getStripe, getSupabaseAdmin, getSupabaseUserClient } from "@/lib/stripe-server";

export function OPTIONS() {
  return corsOptions();
}

export async function POST(request: Request) {
  try {
    if (!process.env.STRIPE_SECRET_KEY) {
      return withCors(
        NextResponse.json({ error: "STRIPE_SECRET_KEY manquante." }, { status: 500 })
      );
    }

    const authHeader = request.headers.get("Authorization");
    const supabase = getSupabaseUserClient(authHeader);
    if (!supabase) {
      return withCors(NextResponse.json({ error: "Non authentifié" }, { status: 401 }));
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return withCors(NextResponse.json({ error: "Non authentifié" }, { status: 401 }));
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select(
        "email, stripe_customer_id, subscription_status, referred_by, referral_intro_eligible, referral_intro_redeemed"
      )
      .eq("id", user.id)
      .single();

    if (profile?.subscription_status === "active" || profile?.subscription_status === "trialing") {
      return withCors(NextResponse.json({ error: "Vous êtes déjà abonné." }, { status: 400 }));
    }

    let customerId = profile?.stripe_customer_id as string | null;
    if (!customerId) {
      const customer = await getStripe().customers.create({
        email: profile?.email ?? user.email ?? undefined,
        metadata: { supabase_user_id: user.id },
      });
      customerId = customer.id;
      await getSupabaseAdmin()
        .from("profiles")
        .update({ stripe_customer_id: customerId })
        .eq("id", user.id);
    }

    const priceId = process.env.STRIPE_PRICE_ID;
    const stripe = getStripe();
    const discounts = await resolveSubscriptionCheckoutDiscounts(stripe, {
      referred_by: profile?.referred_by ?? null,
      referral_intro_eligible: profile?.referral_intro_eligible ?? false,
      referral_intro_redeemed: profile?.referral_intro_redeemed ?? false,
    });
    const checkoutMetadata = buildCheckoutMetadata(user.id, {
      referred_by: profile?.referred_by ?? null,
      referral_intro_eligible: profile?.referral_intro_eligible ?? false,
      referral_intro_redeemed: profile?.referral_intro_redeemed ?? false,
    });
    const offer = buildSubscriptionCheckoutOptions(user.id);
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      ...getStripeCheckoutBranding(),
      ...(discounts ? { discounts } : {}),
      line_items: priceId
        ? [{ price: priceId, quantity: 1 }]
        : [
            {
              price_data: {
                currency: "eur",
                unit_amount: SUBSCRIPTION_PRICE_CENTS,
                recurring: { interval: "month" },
                product_data: {
                  name: SUBSCRIPTION_NAME,
                  description: "Échanges illimités · frais de service réduits à 0,50 €/envoi",
                },              },
              quantity: 1,
            },
          ],
      success_url: "loopi://subscription/success?session_id={CHECKOUT_SESSION_ID}",
      cancel_url: "loopi://subscription/cancel",
      client_reference_id: user.id,
      metadata: checkoutMetadata,
      subscription_data: offer.subscription_data,
    });

    return withCors(NextResponse.json({ url: session.url }));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur Stripe";
    return withCors(NextResponse.json({ error: message }, { status: 500 }));
  }
}
