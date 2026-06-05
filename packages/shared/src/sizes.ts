import type { ToyCategory } from "./types";

/** Guide des tailles vêtements (enfants) */
export const CLOTHING_SIZES = [
  "Naissance",
  "1 mois",
  "3 mois",
  "6 mois",
  "9 mois",
  "12 mois",
  "18 mois",
  "24 mois",
  "3 ans",
  "4 ans",
  "5 ans",
  "6 ans",
  "7 ans",
  "8 ans",
  "9 ans",
  "10 ans",
  "11 ans",
  "12 ans",
  "13 ans",
  "14 ans",
  "15 ans",
  "16 ans",
] as const;

export type ClothingSize = (typeof CLOTHING_SIZES)[number];

/** Pointures enfants françaises (EU), 15 → 39 par pas de 0,5 */
export function buildShoeSizes(min = 15, max = 39): readonly string[] {
  const sizes: string[] = [];
  for (let size = min; size <= max + 0.001; size += 0.5) {
    sizes.push(Number.isInteger(size) ? String(size) : size.toFixed(1));
  }
  return sizes;
}

export const SHOE_SIZES = buildShoeSizes();

export const CLOTHING_SIZE_CATEGORIES = ["vetements", "pyjamas", "manteaux_vestes"] as const;

export function isShoeCategory(category: ToyCategory): boolean {
  return category === "chaussures";
}

export function isClothingSizeCategory(category: ToyCategory): boolean {
  return (CLOTHING_SIZE_CATEGORIES as readonly string[]).includes(category);
}

export function needsSizeLabel(category: ToyCategory): boolean {
  return isShoeCategory(category) || isClothingSizeCategory(category);
}

/** Normalise pointure/taille avant envoi Supabase (virgule → point). */
export function normalizeSizeLabel(size: string | undefined | null): string | undefined {
  const trimmed = size?.trim();
  if (!trimmed) return undefined;
  return trimmed.replace(",", ".");
}
