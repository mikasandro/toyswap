import {
  FREE_EXCHANGES_PER_MONTH,
  FREE_PLAN_NAME,
  FREE_SEMANTIC_MATCHES_LIMIT,
  PREMIUM_SEMANTIC_MATCHES_TOP_K,
  SERVICE_FEE_FREE_EUR,
  SERVICE_FEE_PREMIUM_EUR,
  SUBSCRIPTION_NAME,
  SUBSCRIPTION_PRICE_EUR,
  SUBSCRIPTION_INTRO_PRICE_EUR,
  SUBSCRIPTION_RETENTION_PRICE_EUR,
  SUBSCRIPTION_TRIAL_DAYS,
  SUBSCRIPTION_CANCEL_GRACE_WINDOW_DAYS,
  SUBSCRIPTION_CANCEL_BONUS_DAYS,
  SUBSCRIPTION_CANCELLATION_REASONS,
  isPremiumProfile,
  formatPriceEur,
  getSemanticMatchTopK,
  getServiceFeeEur,
  isPremiumSubscription,
} from "../../packages/shared/src/types";
import {
  getBundleServiceFeeCents,
  getBundleServiceFeeEur,
  getServiceFeeEurForExchange,
} from "../../packages/shared/src/pricing";
export { hasUserPaidServiceFee } from "../../packages/shared/src/exchange-participants";
export {
  getCheckoutShipmentUserId,
  hasDonReceiverPaidFees,
  canDonShipperProceed,
} from "../../packages/shared/src/exchange-participants";
export { isHandDelivery } from "../../packages/shared/src/delivery";

export {
  FREE_EXCHANGES_PER_MONTH,
  FREE_PLAN_NAME,
  FREE_SEMANTIC_MATCHES_LIMIT,
  PREMIUM_SEMANTIC_MATCHES_TOP_K,
  SERVICE_FEE_FREE_EUR,
  SERVICE_FEE_PREMIUM_EUR,
  SUBSCRIPTION_NAME,
  SUBSCRIPTION_PRICE_EUR,
  SUBSCRIPTION_INTRO_PRICE_EUR,
  SUBSCRIPTION_RETENTION_PRICE_EUR,
  SUBSCRIPTION_TRIAL_DAYS,
  SUBSCRIPTION_CANCEL_GRACE_WINDOW_DAYS,
  SUBSCRIPTION_CANCEL_BONUS_DAYS,
  SUBSCRIPTION_CANCELLATION_REASONS,
  isPremiumProfile,
  formatPriceEur,
  getSemanticMatchTopK,
  getServiceFeeEur,
  isPremiumSubscription,
  getBundleServiceFeeEur,
  getBundleServiceFeeCents,
  getServiceFeeEurForExchange,
};

export const SUBSCRIPTION_PRICE_CENTS = Math.round(SUBSCRIPTION_PRICE_EUR * 100);
export const SUBSCRIPTION_INTRO_DISCOUNT_CENTS = Math.round(
  (SUBSCRIPTION_PRICE_EUR - SUBSCRIPTION_INTRO_PRICE_EUR) * 100
);
export const SUBSCRIPTION_RETENTION_DISCOUNT_CENTS = Math.round(
  (SUBSCRIPTION_PRICE_EUR - SUBSCRIPTION_RETENTION_PRICE_EUR) * 100
);

export function getServiceFeeCents(subscriptionStatus: string | undefined): number {
  return Math.round(getServiceFeeEur(subscriptionStatus) * 100);
}
