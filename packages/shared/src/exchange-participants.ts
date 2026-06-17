import type { Exchange } from "./types";

type ExchangeParty = Pick<
  Exchange,
  | "type"
  | "initiatorId"
  | "recipientId"
  | "serviceFeePaidAt"
  | "initiatorServiceFeePaidAt"
  | "recipientServiceFeePaidAt"
  | "initiatorShippedAt"
  | "recipientShippedAt"
  | "initiatorReceivedAt"
  | "recipientReceivedAt"
>;

export function isInitiatorUser(exchange: Pick<Exchange, "initiatorId">, userId: string): boolean {
  return exchange.initiatorId === userId;
}

export function getDonReceiverId(exchange: Pick<Exchange, "type" | "initiatorId">): string | null {
  return exchange.type === "don" ? exchange.initiatorId : null;
}

export function getDonShipperId(
  exchange: Pick<Exchange, "type" | "recipientId">
): string | null {
  return exchange.type === "don" ? exchange.recipientId : null;
}

/** Receveur du don = seul payeur des frais. */
export function getDonFeePayerId(
  exchange: Pick<Exchange, "type" | "initiatorId">
): string | null {
  return getDonReceiverId(exchange);
}

export function getUserServiceFeePaidAt(
  exchange: ExchangeParty,
  userId: string
): string | undefined {
  if (exchange.type === "don") {
    if (userId !== exchange.initiatorId) return undefined;
    return exchange.initiatorServiceFeePaidAt ?? exchange.serviceFeePaidAt;
  }
  if (userId === exchange.initiatorId) return exchange.initiatorServiceFeePaidAt;
  if (userId === exchange.recipientId) return exchange.recipientServiceFeePaidAt;
  return undefined;
}

export function hasUserPaidServiceFee(exchange: ExchangeParty, userId: string): boolean {
  return !!getUserServiceFeePaidAt(exchange, userId);
}

export function hasUserShipped(exchange: ExchangeParty, userId: string): boolean {
  if (exchange.type === "don") {
    return userId === exchange.recipientId && !!exchange.recipientShippedAt;
  }
  if (userId === exchange.initiatorId) return !!exchange.initiatorShippedAt;
  if (userId === exchange.recipientId) return !!exchange.recipientShippedAt;
  return false;
}

export function hasUserConfirmedReceipt(exchange: ExchangeParty, userId: string): boolean {
  if (exchange.type === "don") {
    return userId === exchange.initiatorId && !!exchange.initiatorReceivedAt;
  }
  if (userId === exchange.initiatorId) return !!exchange.initiatorReceivedAt;
  if (userId === exchange.recipientId) return !!exchange.recipientReceivedAt;
  return false;
}

export function bothPartiesShipped(exchange: ExchangeParty): boolean {
  if (exchange.type === "don") return !!exchange.recipientShippedAt;
  return !!exchange.initiatorShippedAt && !!exchange.recipientShippedAt;
}

export function canPayServiceFeeForUser(
  exchange: Pick<Exchange, "type" | "initiatorId" | "recipientId">,
  userId: string
): boolean {
  if (exchange.type === "don") {
    return userId === exchange.initiatorId;
  }
  return userId === exchange.initiatorId || userId === exchange.recipientId;
}

export function canSubmitShipmentForUser(exchange: ExchangeParty, userId: string): boolean {
  if (hasUserShipped(exchange, userId)) return false;
  if (exchange.type === "don") {
    return userId === exchange.recipientId;
  }
  return userId === exchange.initiatorId || userId === exchange.recipientId;
}

/** Receveur du don a réglé ses frais (service + port). */
export function hasDonReceiverPaidFees(exchange: ExchangeParty): boolean {
  if (exchange.type !== "don") return false;
  return hasUserPaidServiceFee(exchange, exchange.initiatorId);
}

/** Donateur peut expédier une fois le receveur payé. */
export function canDonShipperProceed(exchange: ExchangeParty): boolean {
  if (exchange.type !== "don") return false;
  return hasDonReceiverPaidFees(exchange);
}

/** Ligne exchange_shipments utilisée pour le checkout Stripe. */
export function getCheckoutShipmentUserId(
  exchange: Pick<Exchange, "type" | "initiatorId" | "recipientId">,
  payerUserId: string
): string {
  if (exchange.type === "don") {
    return exchange.initiatorId;
  }
  return payerUserId;
}

export function canConfirmReceiptForUser(exchange: ExchangeParty, userId: string): boolean {
  if (hasUserConfirmedReceipt(exchange, userId)) return false;
  if (exchange.type === "don") {
    return userId === exchange.initiatorId && !!exchange.recipientShippedAt;
  }
  if (userId === exchange.initiatorId) {
    return !!exchange.recipientShippedAt;
  }
  if (userId === exchange.recipientId) {
    return !!exchange.initiatorShippedAt;
  }
  return false;
}
