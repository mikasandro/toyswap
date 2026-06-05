import type { Exchange, ExchangeStatus } from "@loopi/shared";
import {
  MAX_EXCHANGE_CANCELLATIONS,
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
  hasUserPaidServiceFee,
} from "@loopi/shared";

const PRE_SHIPMENT_STATUSES: ExchangeStatus[] = [
  "requested",
  "accepted",
  "mutually_validated",
  "awaiting_shipment",
];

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
  if (!PRE_SHIPMENT_STATUSES.includes(exchange.status)) return false;
  if (exchange.status === "requested" && userId !== exchange.initiatorId) return false;
  return userId === exchange.initiatorId || userId === exchange.recipientId;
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
