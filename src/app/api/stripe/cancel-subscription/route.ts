import { NextResponse } from "next/server";
import { corsOptions, withCors } from "@/lib/cors";
import { SUBSCRIPTION_CANCELLATION_REASONS } from "@/lib/pricing";
import {
  getActiveStripeSubscription,
  getStripe,
  getSupabaseUserClient,
  saveCancellationSurvey,
  upsertSubscription,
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
      .select("subscription_status")
      .eq("id", user.id)
      .single();

    if (profile?.subscription_status !== "active" && profile?.subscription_status !== "trialing") {
      return withCors(NextResponse.json({ error: "Aucun abonnement actif." }, { status: 400 }));
    }

    const subRow = await getActiveStripeSubscription(user.id);
    if (!subRow?.stripe_subscription_id) {
      return withCors(NextResponse.json({ error: "Abonnement Stripe introuvable." }, { status: 404 }));
    }

    const stripe = getStripe();
    const subscription = await stripe.subscriptions.update(subRow.stripe_subscription_id, {
      cancel_at_period_end: true,
    });

    await upsertSubscription(user.id, subscription);
    await saveCancellationSurvey(user.id, reason, "cancelled");

    return withCors(
      NextResponse.json({
        ok: true,
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
        currentPeriodEnd: subscription.items.data[0]?.current_period_end ?? null,
      })
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur Stripe";
    return withCors(NextResponse.json({ error: message }, { status: 500 }));
  }
}
