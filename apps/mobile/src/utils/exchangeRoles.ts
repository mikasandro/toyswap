import type { Exchange } from "@loopi/shared";
import {
  MAX_EXCHANGE_CANCELLATIONS,
  canCancelExchangeForUser,
  canConfirmReceiptForUser,
  canPayServiceFeeForUser,
  canSubmitShipmentForUser,
  getDonReceiverId,
  getDonShipperId,
  hasUserPaidServiceFee,
} from "@loopi/shared";

export {
  getDonReceiverId,
  getDonShipperId,
  canConfirmReceiptForUser,
  canDonShipperProceed,
  canSwapShipperProceed,
  getLabelShipmentUserId,
  hasUserPaidServiceFee,
  canCancelExchangeForUser,
} from "@loopi/shared";

/** Utilisateur qui règle frais de port + service sur un don. */
export function getDonFeePayerId(
  exchange: Pick<Exchange, "type" | "initiatorId">
): string | null {
  return getDonReceiverId(exchange);
}

export function canPayServiceFee(
  exchange: Pick<Exchange, "type" | "initiatorId" | "recipientId">,
  userId: string
): boolean {
  return canPayServiceFeeForUser(exchange, userId);
}

export function canCancelExchange(exchange: Exchange, userId: string): boolean {
  return canCancelExchangeForUser(exchange, userId);
}

export function remainingCancellations(cancellationCount = 0): number {
  return Math.max(0, MAX_EXCHANGE_CANCELLATIONS - cancellationCount);
}

export function canSubmitShipmentTracking(exchange: Exchange, userId: string): boolean {
  return canSubmitShipmentForUser(exchange, userId);
}

export function canConfirmReceipt(exchange: Exchange, userId: string): boolean {
  return canConfirmReceiptForUser(exchange, userId);
}
