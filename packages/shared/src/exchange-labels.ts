import type { ExchangeStatus } from "./types";

export const EXCHANGE_STATUS_LABELS: Record<ExchangeStatus, string> = {
  requested: "Demande envoyée",
  accepted: "Acceptée",
  mutually_validated: "Validée",
  awaiting_shipment: "En attente d'envoi",
  shipped: "Colis expédié",
  received: "Reçu",
  completed: "Terminé",
  cancelled: "Annulé",
  disputed: "Litige",
};

export function exchangeStatusLabel(status: ExchangeStatus | string): string {
  return EXCHANGE_STATUS_LABELS[status as ExchangeStatus] ?? status.replace(/_/g, " ");
}

export const EXCHANGE_CLEANLINESS_NOTICE = {
  title: "Article bien propre",
  body: "Pensez à envoyer jouets et vêtements le plus propres possible — c'est plus agréable pour l'autre famille.",
} as const;
