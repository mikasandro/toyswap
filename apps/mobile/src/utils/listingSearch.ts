import type { Listing, ToyCategory } from "@loopi/shared";
import { CATEGORY_LABELS, ALL_LISTING_CATEGORIES } from "../theme/colors";

export function parseRouteQueryParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export function parseRouteFocusParam(value: string | string[] | undefined): boolean {
  const raw = parseRouteQueryParam(value);
  return raw === "1" || raw.toLowerCase() === "true";
}

export function normalizeSearchQuery(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

export function normalizeForMatch(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function sanitizePostgrestTerm(term: string): string {
  return term.replace(/[,()]/g, " ").replace(/\s+/g, " ").trim();
}

export function categoriesMatchingQuery(query: string): ToyCategory[] {
  const normalized = normalizeForMatch(normalizeSearchQuery(query));
  if (!normalized) return [];

  const matches = new Set<ToyCategory>();
  for (const category of ALL_LISTING_CATEGORIES) {
    const label = normalizeForMatch(CATEGORY_LABELS[category] ?? category);
    const slug = normalizeForMatch(category.replace(/_/g, " "));
    if (
      label.includes(normalized) ||
      normalized.includes(label) ||
      slug.includes(normalized) ||
      normalized.includes(slug)
    ) {
      matches.add(category);
    }
  }
  return [...matches];
}

export function buildListingsOrFilter(query: string): string | undefined {
  const term = sanitizePostgrestTerm(normalizeSearchQuery(query));
  if (!term) return undefined;

  const parts = [`title.ilike.%${term}%`, `description.ilike.%${term}%`];
  for (const category of categoriesMatchingQuery(term)) {
    parts.push(`category.eq.${category}`);
  }
  return parts.join(",");
}

export function listingMatchesSearchQuery(listing: Listing, query: string): boolean {
  const normalized = normalizeForMatch(normalizeSearchQuery(query));
  if (!normalized) return true;

  if (categoriesMatchingQuery(query).includes(listing.category)) return true;

  const title = normalizeForMatch(listing.title);
  const description = normalizeForMatch(listing.description);

  if (title.includes(normalized)) return true;
  if (description.includes(normalized)) return true;

  const categoryLabel = CATEGORY_LABELS[listing.category] ?? listing.category;
  if (normalizeForMatch(categoryLabel).includes(normalized)) return true;
  if (normalizeForMatch(listing.category.replace(/_/g, " ")).includes(normalized)) return true;

  const city = listing.owner?.city;
  if (city && normalizeForMatch(city).includes(normalized)) return true;

  const tokens = normalized.split(/\s+/).filter((t) => t.length > 1);
  if (tokens.length > 1) {
    return tokens.some(
      (token) => title.includes(token) || description.includes(token)
    );
  }

  return false;
}
