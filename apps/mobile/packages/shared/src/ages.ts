import type { ToyCategory } from "./types";
import { needsSizeLabel } from "./sizes";

/** Catégories sans âge recommandé à la publication (taille / pointure à la place). */
export function categoryShowsRecommendedAge(category: ToyCategory): boolean {
  return category !== "vetements" && category !== "chaussures";
}

/** Âges jouets — ordre strict pour les pickers De / À. */
export const TOY_AGE_OPTIONS = [
  { label: "1 mois", sortOrder: 0, ageYears: 0 },
  { label: "3 mois", sortOrder: 1, ageYears: 0 },
  { label: "6 mois", sortOrder: 2, ageYears: 0 },
  { label: "9 mois", sortOrder: 3, ageYears: 0 },
  { label: "12 mois", sortOrder: 4, ageYears: 1 },
  { label: "24 mois", sortOrder: 5, ageYears: 2 },
  { label: "3 ans", sortOrder: 6, ageYears: 3 },
  { label: "4 ans", sortOrder: 7, ageYears: 4 },
  { label: "5 ans", sortOrder: 8, ageYears: 5 },
  { label: "6 ans", sortOrder: 9, ageYears: 6 },
  { label: "7 ans", sortOrder: 10, ageYears: 7 },
  { label: "8 ans", sortOrder: 11, ageYears: 8 },
  { label: "9 ans", sortOrder: 12, ageYears: 9 },
  { label: "10 ans", sortOrder: 13, ageYears: 10 },
  { label: "11 ans", sortOrder: 14, ageYears: 11 },
  { label: "12 ans", sortOrder: 15, ageYears: 12 },
  { label: "13 ans", sortOrder: 16, ageYears: 13 },
  { label: "14 ans", sortOrder: 17, ageYears: 14 },
  { label: "15 ans", sortOrder: 18, ageYears: 15 },
  { label: "16 ans", sortOrder: 19, ageYears: 16 },
] as const;

export type ToyAgeLabel = (typeof TOY_AGE_OPTIONS)[number]["label"];

export const DEFAULT_TOY_AGE_FROM: ToyAgeLabel = "3 ans";
export const DEFAULT_TOY_AGE_TO: ToyAgeLabel = "8 ans";

const TOY_AGE_BY_LABEL = new Map(TOY_AGE_OPTIONS.map((o) => [o.label, o]));

export function getToyAgeOption(label: ToyAgeLabel) {
  return TOY_AGE_BY_LABEL.get(label)!;
}

export function getToyAgeOptionsFromMin(fromLabel: ToyAgeLabel): typeof TOY_AGE_OPTIONS[number][] {
  const minOrder = getToyAgeOption(fromLabel).sortOrder;
  return TOY_AGE_OPTIONS.filter((o) => o.sortOrder >= minOrder);
}

export function isValidToyAgeRange(fromLabel: ToyAgeLabel, toLabel: ToyAgeLabel): boolean {
  return getToyAgeOption(toLabel).sortOrder >= getToyAgeOption(fromLabel).sortOrder;
}

export function getToyAgeRangeYears(fromLabel: ToyAgeLabel, toLabel: ToyAgeLabel): {
  ageMin: number;
  ageMax: number;
} {
  const from = getToyAgeOption(fromLabel);
  const to = getToyAgeOption(toLabel);
  return { ageMin: from.ageYears, ageMax: to.ageYears };
}

export function formatToyAgeRangeLabel(fromLabel: ToyAgeLabel, toLabel: ToyAgeLabel): string {
  return `${fromLabel} – ${toLabel}`;
}

/** Valeurs par défaut en base pour les annonces vêtements (sans âge affiché). */
export const CLOTHING_DEFAULT_AGE = { ageMin: 0, ageMax: 16 } as const;

/** Anciennes tranches (annonces déjà publiées). */
export const LEGACY_RECOMMENDED_AGE_OPTIONS = [
  { label: "Prématuré", ageMin: 0, ageMax: 0 },
  { label: "0-1 mois", ageMin: 0, ageMax: 0 },
  { label: "1-3 mois", ageMin: 0, ageMax: 0 },
  { label: "3-6 mois", ageMin: 0, ageMax: 1 },
  { label: "6-9 mois", ageMin: 0, ageMax: 1 },
  { label: "9-12 mois", ageMin: 0, ageMax: 1 },
  { label: "12-18 mois", ageMin: 1, ageMax: 2 },
  { label: "18-24 mois", ageMin: 1, ageMax: 2 },
  { label: "2-3 ans", ageMin: 2, ageMax: 3 },
  { label: "3-4 ans", ageMin: 3, ageMax: 4 },
  { label: "4-5 ans", ageMin: 4, ageMax: 5 },
  { label: "5-6 ans", ageMin: 5, ageMax: 6 },
  { label: "6-8 ans", ageMin: 6, ageMax: 8 },
  { label: "8-10 ans", ageMin: 8, ageMax: 10 },
  { label: "10-12 ans", ageMin: 10, ageMax: 12 },
  { label: "12-14 ans", ageMin: 12, ageMax: 14 },
  { label: "14-16 ans", ageMin: 14, ageMax: 16 },
] as const;

const LEGACY_LABEL_SET = new Set(LEGACY_RECOMMENDED_AGE_OPTIONS.map((o) => o.label));

function isLegacyRecommendedAgeLabel(value: string): boolean {
  return LEGACY_LABEL_SET.has(value);
}

/** Affichage âge sur les cartes et fiches annonce. */
export function formatListingRecommendedAge(listing: {
  ageMin: number;
  ageMax: number;
  sizeLabel?: string | null;
  category?: ToyCategory;
}): string {
  if (listing.category === "vetements" || listing.category === "chaussures") {
    return "";
  }

  if (listing.sizeLabel?.includes(" – ")) {
    return listing.sizeLabel;
  }

  if (
    listing.sizeLabel &&
    listing.category &&
    !needsSizeLabel(listing.category) &&
    isLegacyRecommendedAgeLabel(listing.sizeLabel)
  ) {
    return listing.sizeLabel;
  }

  const legacy = LEGACY_RECOMMENDED_AGE_OPTIONS.find(
    (o) => o.ageMin === listing.ageMin && o.ageMax === listing.ageMax
  );
  if (legacy) return legacy.label;

  if (listing.ageMin === listing.ageMax) {
    const single = TOY_AGE_OPTIONS.find((o) => o.ageYears === listing.ageMin);
    if (single) return single.label;
  }

  return `${listing.ageMin}–${listing.ageMax} ans`;
}

/** Ligne méta annonce : âge + ville (sans âge pour vêtements). */
export function formatListingAgeAndLocation(listing: {
  ageMin: number;
  ageMax: number;
  sizeLabel?: string | null;
  category?: ToyCategory;
  owner?: { city?: string | null };
}): string {
  const age = formatListingRecommendedAge(listing);
  const city = listing.owner?.city ?? "France";
  return age ? `${age} · ${city}` : city;
}
