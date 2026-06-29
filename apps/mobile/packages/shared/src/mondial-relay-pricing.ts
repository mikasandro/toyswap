import { DEFAULT_TOY_WEIGHT_G } from "./delivery";

/**
 * Tarifs Mondial Relay 2026 — tranche 5 000–10 000 colis, point relais, FR→FR (HT).
 * Source : offre contractuelle Loopi (réduction 11 % déjà incluse).
 */
export const MONDIAL_RELAY_VOLUME_TIER = "5000-10000";

/** Marge nette visée par livraison (après coût transporteur TTC et frais Stripe). */
export const MONDIAL_RELAY_TARGET_NET_MARGIN_EUR = 1;

/** Frais Stripe Checkout — cartes EEE (1,5 % + 0,25 € par session). */
export const STRIPE_CHECKOUT_FEE_FIXED_EUR = 0.25;
export const STRIPE_CHECKOUT_FEE_RATE = 0.015;

/** Participation sûreté + éco-responsable (HT / colis). */
export const MONDIAL_RELAY_FIXED_PARTICIPATIONS_HT_EUR = 0.07 + 0.06;

/** Taxe gasoil estimée (fourchette contractuelle 1–3 %). */
export const MONDIAL_RELAY_FUEL_SURCHARGE_RATE = 0.02;

export const MONDIAL_RELAY_VAT_RATE = 0.2;

/** Supplément Corse point relais (HT / colis, offre MR 2026). */
export const MONDIAL_RELAY_CORSICA_SUPPLEMENT_HT_EUR = 5;

/** Supplément Corse / zones éloignées (HT / colis). */
export const MONDIAL_RELAY_REMOTE_ZONE_SUPPLEMENT_HT_EUR = MONDIAL_RELAY_CORSICA_SUPPLEMENT_HT_EUR;

export type MondialRelayRoute = "FR-FR";

export interface MondialRelayPricingOptions {
  route?: MondialRelayRoute;
  /** Code postal du destinataire (détecte Corse automatiquement). */
  destinationPostalCode?: string;
  /** Supplément Corse ou zone difficile d'accès (+5 € HT). */
  remoteZoneSupplement?: boolean;
  /** Coût transporteur minimum (centimes TTC) — ex. devis API Sendcloud. */
  minCarrierCostCents?: number;
}

/** Paliers poids max (g) → tarif de base HT (€). */
const FR_FR_WEIGHT_TIERS_HT: ReadonlyArray<{ maxWeightG: number; tariffHtEur: number }> = [
  { maxWeightG: 250, tariffHtEur: 2.93 },
  { maxWeightG: 500, tariffHtEur: 2.93 },
  { maxWeightG: 750, tariffHtEur: 3.23 },
  { maxWeightG: 1_000, tariffHtEur: 3.23 },
  { maxWeightG: 2_000, tariffHtEur: 4.57 },
  { maxWeightG: 3_000, tariffHtEur: 4.86 },
  { maxWeightG: 4_000, tariffHtEur: 4.86 },
  { maxWeightG: 5_000, tariffHtEur: 9.79 },
  { maxWeightG: 7_000, tariffHtEur: 9.79 },
  { maxWeightG: 10_000, tariffHtEur: 9.79 },
  { maxWeightG: 15_000, tariffHtEur: 15.43 },
  { maxWeightG: 20_000, tariffHtEur: 15.43 },
  { maxWeightG: 25_000, tariffHtEur: 15.43 },
  { maxWeightG: 30_000, tariffHtEur: 17.68 },
];

/**
 * Prix client TTC par palier (jusqu'à 20 kg) — arrondis .49 / .99.
 * Calibrés sur coût MR + frais Stripe + ~1 € net (500 g volontairement à 4,99 €).
 */
const FR_FR_RETAIL_TIERS_EUR: ReadonlyArray<{ maxWeightG: number; retailEur: number }> = [
  { maxWeightG: 250, retailEur: 4.99 },
  { maxWeightG: 500, retailEur: 4.99 },
  { maxWeightG: 750, retailEur: 5.49 },
  { maxWeightG: 1_000, retailEur: 5.49 },
  { maxWeightG: 2_000, retailEur: 7.49 },
  { maxWeightG: 3_000, retailEur: 7.49 },
  { maxWeightG: 4_000, retailEur: 7.49 },
  { maxWeightG: 5_000, retailEur: 13.99 },
  { maxWeightG: 7_000, retailEur: 13.99 },
  { maxWeightG: 10_000, retailEur: 13.99 },
  { maxWeightG: 15_000, retailEur: 20.99 },
  { maxWeightG: 20_000, retailEur: 20.99 },
];

/** Poids max couvert par la grille tarifaire client (20 kg). */
export const MONDIAL_RELAY_MAX_RETAIL_WEIGHT_G = 20_000;

function roundEur(amount: number): number {
  return Math.round(amount * 100) / 100;
}

function eurosToCents(eur: number): number {
  return Math.round(roundEur(eur) * 100);
}

/** Codes postaux 20000–20999 = Corse (2A / 2B). */
export function isCorsicaPostalCode(postalCode: string | undefined | null): boolean {
  if (!postalCode?.trim()) return false;
  const normalized = postalCode.trim().replace(/\s+/g, "");
  if (!/^\d{5}$/.test(normalized)) return false;
  const code = Number.parseInt(normalized, 10);
  return code >= 20_000 && code <= 20_999;
}

/** Supplément MR requis selon le code postal destinataire. */
export function requiresMondialRelayRemoteZoneSupplement(
  destinationPostalCode: string | undefined | null
): boolean {
  return isCorsicaPostalCode(destinationPostalCode);
}

function resolveRemoteZoneSupplement(options: MondialRelayPricingOptions): boolean {
  if (options.remoteZoneSupplement != null) return options.remoteZoneSupplement;
  if (options.destinationPostalCode) {
    return requiresMondialRelayRemoteZoneSupplement(options.destinationPostalCode);
  }
  return false;
}

function resolveBaseTariffHtEur(weightG: number, route: MondialRelayRoute): number {
  if (route !== "FR-FR") {
    const _exhaustive: never = route;
    return _exhaustive;
  }

  const weight = Math.max(1, Math.floor(weightG));
  const tier = FR_FR_WEIGHT_TIERS_HT.find((entry) => weight <= entry.maxWeightG);
  return tier?.tariffHtEur ?? FR_FR_WEIGHT_TIERS_HT[FR_FR_WEIGHT_TIERS_HT.length - 1].tariffHtEur;
}

function resolveTableRetailEur(weightG: number, route: MondialRelayRoute): number | null {
  if (route !== "FR-FR") {
    const _exhaustive: never = route;
    return _exhaustive;
  }

  const weight = Math.max(1, Math.floor(weightG));
  if (weight > MONDIAL_RELAY_MAX_RETAIL_WEIGHT_G) return null;

  const tier = FR_FR_RETAIL_TIERS_EUR.find((entry) => weight <= entry.maxWeightG);
  return tier?.retailEur ?? FR_FR_RETAIL_TIERS_EUR[FR_FR_RETAIL_TIERS_EUR.length - 1].retailEur;
}

/** Coût transporteur estimé TTC (€) pour un colis Mondial Relay. */
export function getMondialRelayCarrierCostEur(
  weightG: number,
  options: MondialRelayPricingOptions = {}
): number {
  const route = options.route ?? "FR-FR";
  const remoteZoneSupplement = resolveRemoteZoneSupplement(options);
  const baseHt = resolveBaseTariffHtEur(weightG, route);
  const remoteSupplementHt = remoteZoneSupplement
    ? MONDIAL_RELAY_REMOTE_ZONE_SUPPLEMENT_HT_EUR
    : 0;

  const subtotalHt =
    baseHt + MONDIAL_RELAY_FIXED_PARTICIPATIONS_HT_EUR + remoteSupplementHt;
  const fuelHt = subtotalHt * MONDIAL_RELAY_FUEL_SURCHARGE_RATE;
  const totalHt = subtotalHt + fuelHt;

  return roundEur(totalHt * (1 + MONDIAL_RELAY_VAT_RATE));
}

/** Frais Stripe estimés pour un montant encaissé (session Checkout). */
export function estimateStripeCheckoutFeeEur(chargeEur: number): number {
  if (chargeEur <= 0) return 0;
  return roundEur(STRIPE_CHECKOUT_FEE_FIXED_EUR + chargeEur * STRIPE_CHECKOUT_FEE_RATE);
}

/**
 * Part des frais Stripe imputable à la ligne livraison quand elle est payée
 * avec d'autres articles dans la même session (ex. frais de service 0,50 €).
 */
export function estimateStripeFeeOnShippingEur(
  shippingEur: number,
  companionCheckoutEur = 0
): number {
  if (shippingEur <= 0) return 0;
  const totalEur = shippingEur + Math.max(0, companionCheckoutEur);
  const totalStripe = estimateStripeCheckoutFeeEur(totalEur);
  if (companionCheckoutEur <= 0) return totalStripe;
  return roundEur(totalStripe * (shippingEur / totalEur));
}

/** Prix TTC minimum avant arrondi marketing pour atteindre la marge cible. */
function getMinimumRetailBeforeCharmEur(
  carrierCostEur: number,
  targetNetEur: number = MONDIAL_RELAY_TARGET_NET_MARGIN_EUR
): number {
  // retail - carrier - (fixed + retail * rate) >= targetNet
  const numerator = carrierCostEur + STRIPE_CHECKOUT_FEE_FIXED_EUR + targetNetEur;
  return roundEur(numerator / (1 - STRIPE_CHECKOUT_FEE_RATE));
}

/** Arrondi marketing : .49 ou .99, au plus proche au-dessus du seuil cible. */
export function roundToCharmPriceEur(targetEur: number): number {
  const floor = Math.floor(Math.max(0, targetEur));
  const candidates: number[] = [];

  for (let whole = Math.max(0, floor - 1); whole <= floor + 3; whole += 1) {
    candidates.push(roundEur(whole + 0.49), roundEur(whole + 0.99));
  }

  const minAcceptable = targetEur - 0.05;
  const valid = candidates.filter((price) => price >= minAcceptable);
  if (valid.length === 0) {
    return roundEur(floor + 0.99);
  }

  return Math.min(...valid);
}

/** Prix client TTC (€) facturé au receveur, marge ~1 € après transporteur et Stripe. */
export function getMondialRelayRetailPriceEur(
  weightG: number,
  options: MondialRelayPricingOptions = {}
): number {
  const route = options.route ?? "FR-FR";
  const remoteZoneSupplement = resolveRemoteZoneSupplement(options);
  const carrierOptions: MondialRelayPricingOptions = {
    ...options,
    remoteZoneSupplement,
  };
  const carrierCostEur = getMondialRelayCarrierCostEur(weightG, carrierOptions);

  let retailEur: number;
  if (remoteZoneSupplement) {
    retailEur = roundToCharmPriceEur(getMinimumRetailBeforeCharmEur(carrierCostEur));
  } else {
    const tableRetailEur = resolveTableRetailEur(weightG, route);
    retailEur =
      tableRetailEur ??
      roundToCharmPriceEur(getMinimumRetailBeforeCharmEur(carrierCostEur));
  }

  if (options.minCarrierCostCents != null && options.minCarrierCostCents > 0) {
    const apiCarrierEur = options.minCarrierCostCents / 100;
    const apiTargetEur = getMinimumRetailBeforeCharmEur(apiCarrierEur);
    const apiRetailEur = roundToCharmPriceEur(apiTargetEur);
    retailEur = Math.max(retailEur, apiRetailEur);
  }

  return retailEur;
}

/** Grille client exportée (poids max en g → prix TTC €), jusqu'à 20 kg. */
export function getMondialRelayRetailTiers(): ReadonlyArray<{
  maxWeightG: number;
  retailEur: number;
}> {
  return FR_FR_RETAIL_TIERS_EUR;
}

export function getMondialRelayRetailPriceCents(
  weightG: number,
  options: MondialRelayPricingOptions = {}
): number {
  return eurosToCents(getMondialRelayRetailPriceEur(weightG, options));
}

export function getMondialRelayCarrierCostCents(
  weightG: number,
  options: Omit<MondialRelayPricingOptions, "minCarrierCostCents"> = {}
): number {
  return eurosToCents(getMondialRelayCarrierCostEur(weightG, options));
}

/** Marge nette estimée (€) après coût transporteur et frais Stripe (livraison seule). */
export function getMondialRelayEstimatedNetMarginEur(
  weightG: number,
  options: MondialRelayPricingOptions = {}
): number {
  const retail = getMondialRelayRetailPriceEur(weightG, options);
  const carrier = getMondialRelayCarrierCostEur(weightG, options);
  const stripe = estimateStripeFeeOnShippingEur(retail);
  return roundEur(retail - carrier - stripe);
}

/** Estimation affichée dans le parcours don (jouet type ~1 kg). */
export function getIndicativeMondialRelayRetailEur(
  weightG: number = DEFAULT_TOY_WEIGHT_G
): number {
  return getMondialRelayRetailPriceEur(weightG);
}
