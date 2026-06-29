import { isModeCategory } from "./conditions";
import { getIndicativeMondialRelayRetailEur } from "./mondial-relay-pricing";
import { formatPriceEur, type ToyCategory } from "./types";

/** Estimation indicative Mondial Relay pour un jouet type ~1 kg (devis exact au paiement). */
export const INDICATIVE_MONDIAL_RELAY_EUR = getIndicativeMondialRelayRetailEur();

export const MIN_ORIGINAL_VALUE_EUR = 1;
export const MAX_ORIGINAL_VALUE_EUR = 1000;

export function getDonationItemLabel(category: ToyCategory): string {
  return isModeCategory(category) ? "article" : "jouet";
}

export function parseOriginalValueEurInput(input: string): number | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const value = Number.parseFloat(trimmed.replace(",", "."));
  if (!Number.isFinite(value)) return null;
  return Math.round(value * 100) / 100;
}

export function isValidOriginalValueEur(value: number): boolean {
  return value >= MIN_ORIGINAL_VALUE_EUR && value <= MAX_ORIGINAL_VALUE_EUR;
}

export function mapOriginalValueEur(raw: unknown): number | undefined {
  if (raw == null) return undefined;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) return undefined;
  return Math.round(value * 100) / 100;
}

export interface DonationSavingsResult {
  originalValueEur: number;
  shippingEur: number;
  savingsEur: number;
  shippingIsEstimate: boolean;
  headline: string;
  message: string;
}

export function computeDonationSavings(params: {
  originalValueEur?: number | null;
  shippingEur: number;
  handDelivery: boolean;
  shippingIsEstimate?: boolean;
  itemLabel?: string;
}): DonationSavingsResult | null {
  const originalValueEur = params.originalValueEur;
  if (originalValueEur == null || originalValueEur <= 0) return null;

  const itemLabel = params.itemLabel ?? "jouet";
  const shippingEur = params.handDelivery ? 0 : params.shippingEur;
  const shippingIsEstimate = !params.handDelivery && (params.shippingIsEstimate ?? false);

  if (params.handDelivery) {
    return {
      originalValueEur,
      shippingEur: 0,
      savingsEur: originalValueEur,
      shippingIsEstimate: false,
      headline: `Vous économisez ${formatPriceEur(originalValueEur)} !`,
      message: `Ce ${itemLabel} vaut environ ${formatPriceEur(originalValueEur)}. En remise en main propre, vous ne payez rien.`,
    };
  }

  const savingsEur = Math.max(0, Math.round((originalValueEur - shippingEur) * 100) / 100);

  if (savingsEur <= 0) {
    return {
      originalValueEur,
      shippingEur,
      savingsEur: 0,
      shippingIsEstimate,
      headline: `Valeur estimée : ${formatPriceEur(originalValueEur)}`,
      message: shippingIsEstimate
        ? `Frais de livraison estimés à environ ${formatPriceEur(shippingEur)}. Le montant exact sera confirmé au paiement.`
        : `Frais de livraison : ${formatPriceEur(shippingEur)}.`,
    };
  }

  const shippingPhrase = shippingIsEstimate
    ? `environ ${formatPriceEur(shippingEur)} de livraison`
    : `seulement ${formatPriceEur(shippingEur)} de livraison`;

  return {
    originalValueEur,
    shippingEur,
    savingsEur,
    shippingIsEstimate,
    headline: `Vous économisez ${formatPriceEur(savingsEur)} !`,
    message: `Si ce ${itemLabel} a une valeur d'environ ${formatPriceEur(originalValueEur)} et que vous payez ${shippingPhrase}, vous êtes gagnant de ${formatPriceEur(savingsEur)} !`,
  };
}
