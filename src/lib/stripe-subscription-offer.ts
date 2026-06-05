import type Stripe from "stripe";
import {
  SUBSCRIPTION_CANCEL_BONUS_DAYS,
  SUBSCRIPTION_CANCEL_GRACE_WINDOW_DAYS,
  SUBSCRIPTION_INTRO_DISCOUNT_CENTS,
  SUBSCRIPTION_RETENTION_DISCOUNT_CENTS,
  SUBSCRIPTION_TRIAL_DAYS,
} from "./pricing";

const INTRO_COUPON_ID = "loopi_premier_mois_195";
const RETENTION_COUPON_ID = "loopi_retention_290";

export async function resolveRetentionCouponId(stripe: Stripe): Promise<string> {
  const fromEnv = process.env.STRIPE_RETENTION_COUPON_ID?.trim();
  if (fromEnv) return fromEnv;
  try {
    const existing = await stripe.coupons.retrieve(RETENTION_COUPON_ID);
    if (!existing.deleted) return existing.id;
  } catch {
    // création ci-dessous
  }

  const created = await stripe.coupons.create({
    id: RETENTION_COUPON_ID,
    amount_off: SUBSCRIPTION_RETENTION_DISCOUNT_CENTS,
    currency: "eur",
    duration: "once",
    name: "Offre rétention — 1 mois à 2,90 €",
  });
  return created.id;
}

export async function resolveIntroCouponId(stripe: Stripe): Promise<string | undefined> {
  const fromEnv = process.env.STRIPE_INTRO_COUPON_ID?.trim();
  if (fromEnv) return fromEnv;
  try {
    const existing = await stripe.coupons.retrieve(INTRO_COUPON_ID);
    if (!existing.deleted) return existing.id;
  } catch {
    // création ci-dessous
  }

  const created = await stripe.coupons.create({
    id: INTRO_COUPON_ID,
    amount_off: SUBSCRIPTION_INTRO_DISCOUNT_CENTS,
    currency: "eur",
    duration: "once",
    name: "Premier mois à 1,95 €",
  });
  return created.id;
}

export function buildSubscriptionCheckoutOptions(userId: string): {
  subscription_data: Stripe.Checkout.SessionCreateParams.SubscriptionData;
  discounts?: Stripe.Checkout.SessionCreateParams.Discount[];
} {
  return {
    subscription_data: {
      trial_period_days: SUBSCRIPTION_TRIAL_DAYS,
      metadata: { supabase_user_id: userId },
    },
  };
}

export function shouldGrantCancelBonus(
  subscriptionStartedAt: string | null | undefined,
  canceledAt = new Date()
): boolean {
  if (!subscriptionStartedAt) return false;
  const started = new Date(subscriptionStartedAt);
  const elapsedMs = canceledAt.getTime() - started.getTime();
  return elapsedMs >= 0 && elapsedMs <= SUBSCRIPTION_CANCEL_GRACE_WINDOW_DAYS * 86_400_000;
}

export function computePremiumGraceUntil(canceledAt = new Date()): string {
  const until = new Date(canceledAt);
  until.setDate(until.getDate() + SUBSCRIPTION_CANCEL_BONUS_DAYS);
  return until.toISOString();
}
