import {
  SERVICE_FEE_FREE_EUR,
  isPremiumSubscription,
  type Profile,
} from "./types";

export const BUNDLE_MAX_ITEMS = 3;

/** Gratuit : 0,50 € par échange ou don (forfait). */
export const BUNDLE_BASE_FEE_FREE_EUR = SERVICE_FEE_FREE_EUR;
export const BUNDLE_EXTRA_FEE_FREE_EUR = 0;

/** Premium : envois sans frais de service. */
export const BUNDLE_BASE_FEE_PREMIUM_EUR = 0;
export const BUNDLE_EXTRA_FEE_PREMIUM_EUR = 0;

export function getBundleServiceFeeEur(
  _itemCount: number,
  subscriptionStatus: string | undefined,
  premiumGraceUntil?: string | null,
  referralPremiumUntil?: string | null,
  leaderboardPremiumUntil?: string | null
): number {
  const isPremium = isPremiumSubscription(
    subscriptionStatus,
    premiumGraceUntil,
    referralPremiumUntil,
    leaderboardPremiumUntil
  );
  if (isPremium) return 0;
  return SERVICE_FEE_FREE_EUR;
}

export function getBundleServiceFeeCents(
  itemCount: number,
  subscriptionStatus: string | undefined,
  premiumGraceUntil?: string | null,
  referralPremiumUntil?: string | null,
  leaderboardPremiumUntil?: string | null
): number {
  return Math.round(
    getBundleServiceFeeEur(
      itemCount,
      subscriptionStatus,
      premiumGraceUntil,
      referralPremiumUntil,
      leaderboardPremiumUntil
    ) * 100
  );
}

export function getServiceFeeEurForExchange(
  itemCount: number,
  subscriptionStatus: string | undefined,
  premiumGraceUntil?: string | null,
  referralPremiumUntil?: string | null,
  leaderboardPremiumUntil?: string | null
): number {
  return getBundleServiceFeeEur(
    itemCount,
    subscriptionStatus,
    premiumGraceUntil,
    referralPremiumUntil,
    leaderboardPremiumUntil
  );
}

export function formatBundleFeeBreakdown(
  itemCount: number,
  subscriptionStatus: string | undefined,
  premiumGraceUntil?: string | null,
  referralPremiumUntil?: string | null,
  leaderboardPremiumUntil?: string | null
): string {
  const count = Math.min(Math.max(Math.floor(itemCount), 1), BUNDLE_MAX_ITEMS);
  const total = getBundleServiceFeeEur(
    count,
    subscriptionStatus,
    premiumGraceUntil,
    referralPremiumUntil,
    leaderboardPremiumUntil
  );
  if (total === 0) {
    return count > 1 ? `${count} jouets · inclus Premium` : "Inclus Premium";
  }
  if (count === 1) {
    return `1 jouet · ${total.toFixed(2).replace(".", ",")} €`;
  }
  return `${count} jouets · ${total.toFixed(2).replace(".", ",")} €`;
}

export function getServiceFeeEurForProfile(
  itemCount: number,
  profile:
    | Pick<
        Profile,
        | "subscriptionStatus"
        | "premiumGraceUntil"
        | "referralPremiumUntil"
        | "leaderboardPremiumUntil"
      >
    | null
    | undefined
): number {
  return getServiceFeeEurForExchange(
    itemCount,
    profile?.subscriptionStatus,
    profile?.premiumGraceUntil,
    profile?.referralPremiumUntil,
    profile?.leaderboardPremiumUntil
  );
}
