export type DeliveryMethod = "mondial_relay" | "hand_delivery";

export const DONATION_DELIVERY_METHODS: DeliveryMethod[] = [
  "mondial_relay",
  "hand_delivery",
];

export const DELIVERY_METHODS: DeliveryMethod[] = [...DONATION_DELIVERY_METHODS];

export const DEFAULT_DELIVERY_METHOD: DeliveryMethod = "mondial_relay";

const DELIVERY_LABELS: Record<DeliveryMethod, string> = {
  mondial_relay: "Mondial Relay",
  hand_delivery: "Main propre",
};

const DELIVERY_DESCRIPTIONS: Record<DeliveryMethod, string> = {
  mondial_relay: "Point relais avec numéro de suivi",
  hand_delivery: "Rencontre sur place — convenez du lieu via le chat",
};

const DELIVERY_ICONS: Record<DeliveryMethod, string> = {
  mondial_relay: "🏪",
  hand_delivery: "🤝",
};

export function deliveryMethodLabel(method: DeliveryMethod | undefined): string {
  if (!method) return DELIVERY_LABELS.mondial_relay;
  return DELIVERY_LABELS[method];
}

export function deliveryMethodDescription(method: DeliveryMethod): string {
  return DELIVERY_DESCRIPTIONS[method];
}

export function deliveryMethodIcon(method: DeliveryMethod): string {
  return DELIVERY_ICONS[method];
}

export function isHandDelivery(method?: DeliveryMethod): boolean {
  return method === "hand_delivery";
}

export function requiresTrackingNumber(method?: DeliveryMethod): boolean {
  return !isHandDelivery(method);
}

export function trackingNumberLabel(method?: DeliveryMethod): string {
  switch (method) {
    case "hand_delivery":
      return "";
    case "mondial_relay":
    case undefined:
      return "Numéro de suivi Mondial Relay";
    default: {
      const _exhaustive: never = method;
      return _exhaustive;
    }
  }
}

export function trackingNumberPlaceholder(method?: DeliveryMethod): string {
  switch (method) {
    case "hand_delivery":
      return "";
    case "mondial_relay":
    case undefined:
      return "Ex. numéro de suivi MR";
    default: {
      const _exhaustive: never = method;
      return _exhaustive;
    }
  }
}

export function shipmentActionLabel(method?: DeliveryMethod): string {
  return isHandDelivery(method) ? "Confirmer la remise" : "Confirmer mon envoi";
}

export function shipmentDeadlineLabel(method?: DeliveryMethod): string {
  return isHandDelivery(method) ? "Remise avant" : "Expédition avant";
}

export function assertDeliveryMethod(value: unknown): DeliveryMethod {
  if (value === "mondial_relay" || value === "hand_delivery") {
    return value;
  }
  if (value === "colissimo" || value === "chronopost") {
    return "mondial_relay";
  }
  return DEFAULT_DELIVERY_METHOD;
}

export function parseAllowedDeliveryMethods(raw: unknown): DeliveryMethod[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return [...DONATION_DELIVERY_METHODS];
  }
  const parsed = raw
    .map((item) => assertDeliveryMethod(item))
    .filter((method, index, arr) => arr.indexOf(method) === index);
  return parsed.length > 0 ? parsed : [...DONATION_DELIVERY_METHODS];
}

export function isDeliveryMethodAllowed(
  method: DeliveryMethod,
  allowed?: DeliveryMethod[] | null
): boolean {
  const list = allowed?.length ? allowed : DONATION_DELIVERY_METHODS;
  return list.includes(method);
}

/** Poids par défaut pour un jouet (devis transporteur). */
export const DEFAULT_TOY_WEIGHT_G = 1000;

export function requiresShippingLabel(method?: DeliveryMethod): boolean {
  return requiresTrackingNumber(method);
}

/** Identifiant produit agrégateur (Sendcloud / Boxtal). */
export function carrierProductCode(method: DeliveryMethod): string {
  switch (method) {
    case "mondial_relay":
      return "mondial_relay_point";
    case "hand_delivery":
      throw new Error("Pas de bordereau pour la remise en main propre.");
    default: {
      const _exhaustive: never = method;
      return _exhaustive;
    }
  }
}

const EXTERNAL_GUIDE_URLS: Record<Exclude<DeliveryMethod, "hand_delivery">, string> = {
  mondial_relay: "https://www.mondialrelay.fr/envoi-de-colis/",
};

const EXTERNAL_GUIDE_LABELS: Record<Exclude<DeliveryMethod, "hand_delivery">, string> = {
  mondial_relay: "Acheter un bordereau Mondial Relay",
};

export function deliveryExternalGuideUrl(
  method: DeliveryMethod | undefined
): string | null {
  if (!method || method === "hand_delivery") return null;
  return EXTERNAL_GUIDE_URLS[method];
}

export function deliveryExternalGuideLabel(
  method: DeliveryMethod | undefined
): string {
  if (!method || method === "hand_delivery") return "";
  return EXTERNAL_GUIDE_LABELS[method];
}

export function validateTrackingNumber(
  method: DeliveryMethod | undefined,
  value: string
): { valid: boolean; error?: string } {
  const trimmed = value.trim();
  if (!trimmed) {
    return { valid: false, error: "Numéro de suivi requis." };
  }

  const normalized = trimmed.replace(/\s+/g, "").toUpperCase();
  const resolved = method ?? DEFAULT_DELIVERY_METHOD;

  switch (resolved) {
    case "hand_delivery":
      return { valid: true };
    case "mondial_relay":
      if (/^[0-9A-Z]{8,20}$/.test(normalized)) return { valid: true };
      return {
        valid: false,
        error: "Format Mondial Relay invalide.",
      };
    default: {
      const _exhaustive: never = resolved;
      return _exhaustive;
    }
  }
}

export function shipmentReminderBody(
  method: DeliveryMethod | null | undefined,
  hoursLeft: 48 | 24
): string {
  if (isHandDelivery(method ?? undefined)) {
    return hoursLeft === 24
      ? "Il vous reste 24h pour confirmer la remise — dernière chance !"
      : "Il vous reste 48h pour confirmer la remise en main propre.";
  }
  return hoursLeft === 24
    ? "Il vous reste 24h pour expédier votre colis — dernière chance !"
    : "Il vous reste 48h pour expédier votre colis.";
}

export function shipmentCancellationBody(
  method: DeliveryMethod | null | undefined
): string {
  if (isHandDelivery(method ?? undefined)) {
    return "Délai de 72h dépassé — remise non confirmée, don annulé.";
  }
  return "Délai de 72h dépassé — don annulé automatiquement.";
}

export function donAcceptanceSystemMessage(
  method: DeliveryMethod | undefined,
  deadlineHours: number
): string {
  if (isHandDelivery(method)) {
    return `✅ Don accepté. Remise en main propre sous ${deadlineHours}h.`;
  }
  return `✅ Don accepté. Expédition sous ${deadlineHours}h après paiement des frais de livraison.`;
}

export function donShipperNotificationBody(
  method: DeliveryMethod | null | undefined
): string {
  if (isHandDelivery(method ?? undefined)) {
    return "Convenez du lieu de remise avec le receveur sous 72h.";
  }
  return "Après paiement du receveur, expédiez le colis sous 72h.";
}
