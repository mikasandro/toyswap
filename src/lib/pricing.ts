import {
  FREE_DONATIONS_RECEIVED_LIMIT,
  FREE_PLAN_NAME,
  FREE_SEMANTIC_MATCHES_LIMIT,
  PREMIUM_SEMANTIC_MATCHES_TOP_K,
  SERVICE_FEE_FREE_EUR,
  SERVICE_FEE_PREMIUM_EUR,
  SUBSCRIPTION_NAME,
  SUBSCRIPTION_PRICE_EUR,
  SUBSCRIPTION_MONTHLY_EXCHANGES_LIMIT,
  DAILY_SWIPES_LIMIT,
  SUBSCRIPTION_CANCELLATION_REASONS,
  SUBSCRIPTION_CANCEL_GRACE_WINDOW_DAYS,
  SUBSCRIPTION_CANCEL_BONUS_DAYS,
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
  getLabelShipmentUserId,
  hasDonReceiverPaidFees,
  canDonShipperProceed,
  canSwapShipperProceed,
} from "../../packages/shared/src/exchange-participants";
export { isHandDelivery } from "../../packages/shared/src/delivery";

export {
  FREE_DONATIONS_RECEIVED_LIMIT,
  FREE_PLAN_NAME,
  FREE_SEMANTIC_MATCHES_LIMIT,
  PREMIUM_SEMANTIC_MATCHES_TOP_K,
  SERVICE_FEE_FREE_EUR,
  SERVICE_FEE_PREMIUM_EUR,
  SUBSCRIPTION_NAME,
  SUBSCRIPTION_PRICE_EUR,
  SUBSCRIPTION_MONTHLY_EXCHANGES_LIMIT,
  DAILY_SWIPES_LIMIT,
  SUBSCRIPTION_CANCELLATION_REASONS,
  SUBSCRIPTION_CANCEL_GRACE_WINDOW_DAYS,
  SUBSCRIPTION_CANCEL_BONUS_DAYS,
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

export function getServiceFeeCents(subscriptionStatus: string | undefined): number {
  return Math.round(getServiceFeeEur(subscriptionStatus) * 100);
}
