import type Stripe from "stripe";
import { SUBSCRIPTION_PRICE_EUR, formatPriceEur } from "../../packages/shared/src/types";

export interface ReferralCheckoutProfile {
  referred_by: string | null;
  referral_intro_eligible: boolean;
  referral_intro_redeemed: boolean;
}

export function shouldApplyReferralIntroCoupon(profile: ReferralCheckoutProfile): boolean {
  void profile;
  return false;
}

export async function resolveSubscriptionCheckoutDiscounts(
  stripe: Stripe,
  profile: ReferralCheckoutProfile
): Promise<Stripe.Checkout.SessionCreateParams.Discount[] | undefined> {
  void stripe;
  void profile;
  return undefined;
}

export function buildCheckoutMetadata(
  userId: string,
  profile: ReferralCheckoutProfile
): Record<string, string> {
  void profile;
  return { supabase_user_id: userId };
}

export function getReferralIntroLabel(): string {
  return formatPriceEur(SUBSCRIPTION_PRICE_EUR);
}
