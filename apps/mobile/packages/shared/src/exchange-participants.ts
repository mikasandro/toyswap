import type { Exchange } from "./types";

/** Valeurs encore présentes en base ; l'app ne crée plus que des dons. */
type ExchangeKind = "don" | "swap";

type WithExchangeKind<T> = Omit<T, "type"> & { type: ExchangeKind };

type PickExchange<K extends keyof Exchange> = WithExchangeKind<Pick<Exchange, K>>;

type ExchangeParty = PickExchange<
  | "initiatorId"
  | "recipientId"
  | "serviceFeePaidAt"
  | "initiatorServiceFeePaidAt"
  | "recipientServiceFeePaidAt"
  | "initiatorShippedAt"
  | "recipientShippedAt"
  | "initiatorReceivedAt"
  | "recipientReceivedAt"
> & { type: ExchangeKind };

export function isInitiatorUser(exchange: Pick<Exchange, "initiatorId">, userId: string): boolean {
  return exchange.initiatorId === userId;
}

export function getDonReceiverId(exchange: PickExchange<"type" | "initiatorId">): string | null {
  return exchange.type === "don" ? exchange.initiatorId : null;
}

export function getDonShipperId(
  exchange: PickExchange<"type" | "recipientId">
): string | null {
  return exchange.type === "don" ? exchange.recipientId : null;
}

/** Receveur du don = seul payeur des frais. */
export function getDonFeePayerId(
  exchange: PickExchange<"type" | "initiatorId">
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

type ShipmentProgress = Pick<
  ExchangeParty,
  "type" | "initiatorShippedAt" | "recipientShippedAt"
>;

export function bothPartiesShipped(exchange: ShipmentProgress): boolean {
  if (exchange.type === "don") return !!exchange.recipientShippedAt;
  return !!exchange.initiatorShippedAt && !!exchange.recipientShippedAt;
}

export function hasAnyPartyShipped(exchange: ShipmentProgress): boolean {
  if (exchange.type === "don") return !!exchange.recipientShippedAt;
  return !!exchange.initiatorShippedAt || !!exchange.recipientShippedAt;
}

const CANCELLABLE_EXCHANGE_STATUSES: Exchange["status"][] = [
  "requested",
  "accepted",
  "mutually_validated",
  "awaiting_shipment",
  "shipped",
];

/** Bloque l'annulation seulement quand un envoi a été confirmé (pas au simple bordereau). */
export function isExchangeShipmentBlockingCancel(
  exchange: PickExchange<"type" | "status" | "initiatorShippedAt" | "recipientShippedAt">
): boolean {
  if (exchange.status === "received") return true;

  if (exchange.type === "don") {
    return !!exchange.recipientShippedAt;
  }

  if (exchange.status === "awaiting_shipment" && hasAnyPartyShipped(exchange)) {
    return true;
  }

  if (exchange.status === "shipped") {
    return !!exchange.initiatorShippedAt && !!exchange.recipientShippedAt;
  }

  return false;
}

export function canCancelExchangeForUser(
  exchange: PickExchange<
    | "type"
    | "status"
    | "initiatorId"
    | "recipientId"
    | "initiatorShippedAt"
    | "recipientShippedAt"
  >,
  userId: string
): boolean {
  if (
    exchange.status === "completed" ||
    exchange.status === "cancelled" ||
    exchange.status === "disputed"
  ) {
    return false;
  }
  if (isExchangeShipmentBlockingCancel(exchange)) return false;
  if (!CANCELLABLE_EXCHANGE_STATUSES.includes(exchange.status)) return false;
  if (exchange.status === "requested" && userId !== exchange.initiatorId) return false;
  return userId === exchange.initiatorId || userId === exchange.recipientId;
}

export function canPayServiceFeeForUser(
  exchange: PickExchange<"type" | "initiatorId" | "recipientId">,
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
  exchange: PickExchange<"type" | "initiatorId" | "recipientId">,
  payerUserId: string
): string {
  if (exchange.type === "don") {
    return exchange.initiatorId;
  }
  return payerUserId;
}

/** Receveur du colis expédié par shipperUserId (payeur du devis port). */
export function getSwapShipmentReceiverId(
  exchange: Pick<Exchange, "initiatorId" | "recipientId">,
  shipperUserId: string
): string {
  return shipperUserId === exchange.initiatorId
    ? exchange.recipientId
    : exchange.initiatorId;
}

/** Ligne exchange_shipments liée au bordereau (payeur = receveur du colis). */
export function getLabelShipmentUserId(
  exchange: PickExchange<"type" | "initiatorId" | "recipientId">,
  shipperUserId: string
): string {
  if (exchange.type === "don") {
    return exchange.initiatorId;
  }
  return getSwapShipmentReceiverId(exchange, shipperUserId);
}

/** Expéditeur peut envoyer une fois le receveur du colis payé. */
export function canSwapShipperProceed(exchange: ExchangeParty, shipperUserId: string): boolean {
  if (exchange.type === "don") return false;
  const receiverId = getSwapShipmentReceiverId(exchange, shipperUserId);
  return hasUserPaidServiceFee(exchange, receiverId);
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
