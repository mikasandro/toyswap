export type DeliveryMethod =
  | "colissimo"
  | "mondial_relay"
  | "chronopost"
  | "hand_delivery";

export const DELIVERY_METHODS: DeliveryMethod[] = [
  "colissimo",
  "mondial_relay",
  "chronopost",
  "hand_delivery",
];

export const DEFAULT_DELIVERY_METHOD: DeliveryMethod = "colissimo";

const DELIVERY_LABELS: Record<DeliveryMethod, string> = {
  colissimo: "Colissimo",
  mondial_relay: "Mondial Relay",
  chronopost: "Chronopost",
  hand_delivery: "Remise en main propre",
};

const DELIVERY_DESCRIPTIONS: Record<DeliveryMethod, string> = {
  colissimo: "Envoi postal avec numéro de suivi La Poste",
  mondial_relay: "Point relais avec numéro de suivi",
  chronopost: "Livraison express avec numéro de suivi Chronopost",
  hand_delivery: "Rencontre sur place — convenez du lieu via le chat",
};

const DELIVERY_ICONS: Record<DeliveryMethod, string> = {
  colissimo: "📦",
  mondial_relay: "🏪",
  chronopost: "🚚",
  hand_delivery: "🤝",
};

export function deliveryMethodLabel(method: DeliveryMethod | undefined): string {
  if (!method) return DELIVERY_LABELS.colissimo;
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
    case "mondial_relay":
      return "Numéro de suivi Mondial Relay";
    case "chronopost":
      return "Numéro de suivi Chronopost";
    case "hand_delivery":
      return "";
    case "colissimo":
    case undefined:
      return "Numéro de suivi Colissimo";
    default: {
      const _exhaustive: never = method;
      return _exhaustive;
    }
  }
}

export function trackingNumberPlaceholder(method?: DeliveryMethod): string {
  switch (method) {
    case "mondial_relay":
      return "Ex. numéro de suivi MR";
    case "chronopost":
      return "Ex. XY123456789FR";
    case "hand_delivery":
      return "";
    case "colissimo":
    case undefined:
      return "Ex. 6A12345678901";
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
  if (
    value === "colissimo" ||
    value === "mondial_relay" ||
    value === "chronopost" ||
    value === "hand_delivery"
  ) {
    return value;
  }
  return DEFAULT_DELIVERY_METHOD;
}

/** Poids par défaut pour un jouet (devis transporteur). */
export const DEFAULT_TOY_WEIGHT_G = 1000;

export function requiresShippingLabel(method?: DeliveryMethod): boolean {
  return requiresTrackingNumber(method);
}

/** Identifiant produit agrégateur (Sendcloud / Boxtal). */
export function carrierProductCode(method: DeliveryMethod): string {
  switch (method) {
    case "colissimo":
      return "colissimo_home";
    case "mondial_relay":
      return "mondial_relay_point";
    case "chronopost":
      return "chronopost_classic";
    case "hand_delivery":
      throw new Error("Pas de bordereau pour la remise en main propre.");
    default: {
      const _exhaustive: never = method;
      return _exhaustive;
    }
  }
}

const EXTERNAL_GUIDE_URLS: Record<
  Exclude<DeliveryMethod, "hand_delivery">,
  string
> = {
  colissimo: "https://www.laposte.fr/colissimo-en-ligne",
  mondial_relay: "https://www.mondialrelay.fr/envoi-de-colis/",
  chronopost: "https://www.chronopost.fr/expeditionAvanceeSec",
};

const EXTERNAL_GUIDE_LABELS: Record<
  Exclude<DeliveryMethod, "hand_delivery">,
  string
> = {
  colissimo: "Acheter un bordereau Colissimo en ligne",
  mondial_relay: "Acheter un bordereau Mondial Relay",
  chronopost: "Acheter un bordereau Chronopost",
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
    case "colissimo":
      if (/^[0-9A-Z]{10,18}$/.test(normalized)) return { valid: true };
      return {
        valid: false,
        error: "Format Colissimo invalide (ex. 6A12345678901).",
      };
    case "mondial_relay":
      if (/^[0-9A-Z]{8,20}$/.test(normalized)) return { valid: true };
      return {
        valid: false,
        error: "Format Mondial Relay invalide.",
      };
    case "chronopost":
      if (/^[A-Z]{2}[0-9]{9}[A-Z]{2}$/.test(normalized)) return { valid: true };
      return {
        valid: false,
        error: "Format Chronopost invalide (ex. XY123456789FR).",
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
    return "Délai de 72h dépassé — remise non confirmée, échange annulé.";
  }
  return "Délai de 72h dépassé — échange annulé automatiquement.";
}

export function donAcceptanceSystemMessage(
  method: DeliveryMethod | undefined,
  deadlineHours: number
): string {
  if (isHandDelivery(method)) {
    return `✅ Don accepté. Remise en main propre sous ${deadlineHours}h après paiement des frais.`;
  }
  return `✅ Don accepté. Expédition sous ${deadlineHours}h après paiement des frais.`;
}

export function donShipperNotificationBody(
  method: DeliveryMethod | null | undefined
): string {
  if (isHandDelivery(method ?? undefined)) {
    return "Après paiement du receveur, convenez du lieu de remise sous 72h.";
  }
  return "Après paiement du receveur, expédiez le colis sous 72h.";
}
