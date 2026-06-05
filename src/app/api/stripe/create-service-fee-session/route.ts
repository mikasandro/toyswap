import {
  formatPriceEur,
  getBundleServiceFeeCents,
  getServiceFeeEurForExchange,
  hasUserPaidServiceFee,
} from "@/lib/pricing";
import { NextResponse } from "next/server";
import { corsOptions, withCors } from "@/lib/cors";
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

    const body = (await request.json()) as { exchangeId?: string };
    if (!body.exchangeId) {
      return withCors(NextResponse.json({ error: "exchangeId requis." }, { status: 400 }));
    }

    const { data: exchange } = await supabase
      .from("exchanges")
      .select(
        "id, type, status, initiator_id, recipient_id, service_fee_paid_at, initiator_service_fee_paid_at, recipient_service_fee_paid_at, bundle_item_count"
      )
      .eq("id", body.exchangeId)
      .single();

    if (!exchange) {
      return withCors(NextResponse.json({ error: "Échange introuvable." }, { status: 404 }));
    }
    if (exchange.initiator_id !== user.id && exchange.recipient_id !== user.id) {
      return withCors(NextResponse.json({ error: "Action non autorisée." }, { status: 403 }));
    }
    if (exchange.type === "don" && exchange.initiator_id !== user.id) {
      return withCors(
        NextResponse.json(
          { error: "En mode don, seul le receveur peut régler les frais." },
          { status: 403 }
        )
      );
    }
    if (exchange.status !== "awaiting_shipment") {
      return withCors(
        NextResponse.json({ error: "L'échange n'est pas en attente d'envoi." }, { status: 400 })
      );
    }

    const mappedExchange = {
      type: exchange.type as "swap" | "don",
      initiatorId: exchange.initiator_id,
      recipientId: exchange.recipient_id,
      serviceFeePaidAt: exchange.service_fee_paid_at ?? undefined,
      initiatorServiceFeePaidAt: exchange.initiator_service_fee_paid_at ?? undefined,
      recipientServiceFeePaidAt: exchange.recipient_service_fee_paid_at ?? undefined,
    };

    if (hasUserPaidServiceFee(mappedExchange, user.id)) {
      return withCors(NextResponse.json({ error: "Frais de service déjà réglés." }, { status: 400 }));
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("email, stripe_customer_id, subscription_status, premium_grace_until")
      .eq("id", user.id)
      .single();

    const bundleCount = Math.min(Math.max(exchange.bundle_item_count ?? 1, 1), 3);
    const feeStatus = profile?.subscription_status;
    const feeGrace = profile?.premium_grace_until ?? null;
    const serviceFeeEur = getServiceFeeEurForExchange(bundleCount, feeStatus, feeGrace);
    const serviceFeeCents = getBundleServiceFeeCents(bundleCount, feeStatus, feeGrace);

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

    const session = await getStripe().checkout.sessions.create({
      mode: "payment",
      customer: customerId,
      line_items: [
        {
          price_data: {
            currency: "eur",
            unit_amount: serviceFeeCents,
            product_data: {
              name: "Frais de service Loopi",
              description:
                bundleCount > 1
                  ? `Lot ${bundleCount} jouets · ${formatPriceEur(serviceFeeEur)}`
                  : `Commission envoi · ${formatPriceEur(serviceFeeEur)}`,
            },
          },
          quantity: 1,
        },
      ],
      success_url: `loopi://exchange/shipment-fee-success?exchange_id=${exchange.id}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `loopi://exchange/${exchange.id}`,
      client_reference_id: user.id,
      metadata: {
        supabase_user_id: user.id,
        exchange_id: exchange.id,
        payment_type: "service_fee",
        service_fee_eur: String(serviceFeeEur),
      },
    });

    return withCors(NextResponse.json({ url: session.url, serviceFeeEur }));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur Stripe";
    return withCors(NextResponse.json({ error: message }, { status: 500 }));
  }
}
