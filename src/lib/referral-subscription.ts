import type Stripe from "stripe";
import { SUBSCRIPTION_INTRO_PRICE_EUR } from "./pricing";
import { resolveIntroCouponId } from "./stripe-subscription-offer";

export interface ReferralCheckoutProfile {
  referred_by: string | null;
  referral_intro_eligible: boolean;
  referral_intro_redeemed: boolean;
}

export function shouldApplyReferralIntroCoupon(profile: ReferralCheckoutProfile): boolean {
  return profile.referral_intro_eligible && !profile.referral_intro_redeemed;
}

export async function resolveSubscriptionCheckoutDiscounts(
  stripe: Stripe,
  profile: ReferralCheckoutProfile
): Promise<Stripe.Checkout.SessionCreateParams.Discount[] | undefined> {
  void profile;
  const introCouponId = await resolveIntroCouponId(stripe);
  if (!introCouponId) return undefined;
  return [{ coupon: introCouponId }];
}

export function buildCheckoutMetadata(
  userId: string,
  profile: ReferralCheckoutProfile
): Record<string, string> {
  const metadata: Record<string, string> = { supabase_user_id: userId };
  if (shouldApplyReferralIntroCoupon(profile)) {
    metadata.referral_intro = "1";
  }
  return metadata;
}

export function getReferralIntroLabel(): string {
  return `${SUBSCRIPTION_INTRO_PRICE_EUR.toFixed(2).replace(".", ",")} €`;
}
