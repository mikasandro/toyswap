import { NextResponse } from "next/server";
import { corsOptions, withCors } from "@/lib/cors";
import { SUBSCRIPTION_CANCELLATION_REASONS } from "@/lib/pricing";
import { resolveRetentionCouponId } from "@/lib/stripe-subscription-offer";
import {
  getActiveStripeSubscription,
  getStripe,
  getSupabaseAdmin,
  getSupabaseUserClient,
  saveCancellationSurvey,
} from "@/lib/stripe-server";

export function OPTIONS() {
  return corsOptions();
}

const VALID_REASONS = new Set(SUBSCRIPTION_CANCELLATION_REASONS.map((r) => r.id));

export async function POST(request: Request) {
  try {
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

    const body = (await request.json()) as { reason?: string };
    const reason = body.reason?.trim();
    if (!reason || !VALID_REASONS.has(reason as never)) {
      return withCors(NextResponse.json({ error: "Motif de résiliation invalide." }, { status: 400 }));
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("subscription_status, retention_offer_used")
      .eq("id", user.id)
      .single();

    if (profile?.subscription_status !== "active" && profile?.subscription_status !== "trialing") {
      return withCors(NextResponse.json({ error: "Aucun abonnement actif." }, { status: 400 }));
    }

    if (profile?.retention_offer_used) {
      return withCors(
        NextResponse.json({ error: "Offre de rétention déjà utilisée." }, { status: 400 })
      );
    }

    const subRow = await getActiveStripeSubscription(user.id);
    if (!subRow?.stripe_subscription_id) {
      return withCors(NextResponse.json({ error: "Abonnement Stripe introuvable." }, { status: 404 }));
    }

    const stripe = getStripe();
    const couponId = await resolveRetentionCouponId(stripe);
    await stripe.subscriptions.update(subRow.stripe_subscription_id, {
      discounts: [{ coupon: couponId }],
      cancel_at_period_end: false,
    });

    const admin = getSupabaseAdmin();
    await admin
      .from("profiles")
      .update({ retention_offer_used: true, updated_at: new Date().toISOString() })
      .eq("id", user.id);

    await saveCancellationSurvey(user.id, reason, "retained");

    return withCors(NextResponse.json({ ok: true }));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur Stripe";
    return withCors(NextResponse.json({ error: message }, { status: 500 }));
  }
}
