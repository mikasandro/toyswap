import {
  SERVICE_FEE_FREE_EUR,
  SERVICE_FEE_PREMIUM_EUR,
  isPremiumSubscription,
} from "./types";

export const BUNDLE_MAX_ITEMS = 3;

/** Non abonné : 0,99 € + 0,50 € par jouet supplémentaire (même vendeur). */
export const BUNDLE_BASE_FEE_FREE_EUR = SERVICE_FEE_FREE_EUR;
export const BUNDLE_EXTRA_FEE_FREE_EUR = 0.5;

/** Abonné Loopi Illimité : 0,50 € + 0,25 € par jouet supplémentaire. */
export const BUNDLE_BASE_FEE_PREMIUM_EUR = SERVICE_FEE_PREMIUM_EUR;
export const BUNDLE_EXTRA_FEE_PREMIUM_EUR = 0.25;

export function getBundleServiceFeeEur(
  itemCount: number,
  subscriptionStatus: string | undefined,
  premiumGraceUntil?: string | null
): number {
  const count = Math.min(Math.max(Math.floor(itemCount), 1), BUNDLE_MAX_ITEMS);
  const isPremium = isPremiumSubscription(subscriptionStatus, premiumGraceUntil);
  const base = isPremium ? BUNDLE_BASE_FEE_PREMIUM_EUR : BUNDLE_BASE_FEE_FREE_EUR;
  const extra = isPremium ? BUNDLE_EXTRA_FEE_PREMIUM_EUR : BUNDLE_EXTRA_FEE_FREE_EUR;
  return Math.round((base + (count - 1) * extra) * 100) / 100;
}

export function getBundleServiceFeeCents(
  itemCount: number,
  subscriptionStatus: string | undefined,
  premiumGraceUntil?: string | null
): number {
  return Math.round(getBundleServiceFeeEur(itemCount, subscriptionStatus, premiumGraceUntil) * 100);
}

/** Un seul jouet : tarif historique (identique au 1er jouet d'un lot). */
export function getServiceFeeEurForExchange(
  itemCount: number,
  subscriptionStatus: string | undefined,
  premiumGraceUntil?: string | null
): number {
  return getBundleServiceFeeEur(itemCount, subscriptionStatus, premiumGraceUntil);
}

export function formatBundleFeeBreakdown(
  itemCount: number,
  subscriptionStatus: string | undefined,
  premiumGraceUntil?: string | null
): string {
  const count = Math.min(Math.max(Math.floor(itemCount), 1), BUNDLE_MAX_ITEMS);
  const total = getBundleServiceFeeEur(count, subscriptionStatus, premiumGraceUntil);
  const isPremium = isPremiumSubscription(subscriptionStatus, premiumGraceUntil);
  const base = isPremium ? BUNDLE_BASE_FEE_PREMIUM_EUR : BUNDLE_BASE_FEE_FREE_EUR;
  const extra = isPremium ? BUNDLE_EXTRA_FEE_PREMIUM_EUR : BUNDLE_EXTRA_FEE_FREE_EUR;
  if (count === 1) {
    return `1 jouet · ${total.toFixed(2).replace(".", ",")} €`;
  }
  const extras = (count - 1) * extra;
  return `${count} jouets · ${base.toFixed(2).replace(".", ",")} € + ${extras.toFixed(2).replace(".", ",")} € = ${total.toFixed(2).replace(".", ",")} €`;
}
