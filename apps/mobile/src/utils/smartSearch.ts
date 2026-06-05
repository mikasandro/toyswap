import type { Listing, ToyCategory } from "@loopi/shared";
import { CATEGORY_LABELS } from "../theme/colors";
import { categoriesMatchingQuery, listingMatchesSearchQuery, normalizeForMatch, normalizeSearchQuery } from "./listingSearch";

/** Synonymes et intentions courantes pour enrichir la recherche sans API externe. */
const INTENT_EXPANSIONS: Record<string, string[]> = {
  spiderman: ["spider-man", "marvel", "super-héros", "super heros", "figurine"],
  spider: ["spiderman", "marvel", "figurine"],
  batman: ["dc", "super-héros", "super heros", "figurine"],
  super: ["figurines", "héros", "heros"],
  héros: ["figurines", "super-héros"],
  heros: ["figurines", "super-héros"],
  pokemon: ["pokémon", "figurine", "cartes", "pikachu"],
  pokémon: ["pokemon", "figurine", "cartes"],
  pikachu: ["pokemon", "figurine"],
  lego: ["construction", "briques", "jeux construction"],
  playmobil: ["figurine", "véhicules", "vehicules"],
  poupée: ["poupees", "poupée", "poupee", "barbie"],
  poupee: ["poupees", "poupée"],
  poupées: ["poupees"],
  bébé: ["bebe", "peluches", "0-3"],
  bebe: ["peluches", "bébé"],
  puzzle: ["puzzles", "éducatif", "education"],
  puzzles: ["puzzle"],
  vélo: ["velo", "sport", "véhicules", "extérieur"],
  velo: ["sport", "véhicules", "extérieur"],
  trottinette: ["sport", "extérieur"],
  ballon: ["sport", "foot", "extérieur"],
  dinosaure: ["dino", "figurine", "peluches"],
  dino: ["dinosaure", "figurine"],
  princesse: ["poupees", "disney", "créatif"],
  disney: ["figurine", "poupees", "princesse"],
  voiture: ["véhicules", "vehicules", "hot wheels"],
  camion: ["véhicules", "vehicules", "playmobil"],
  jeu: ["jeux societe", "jeux construction", "société"],
  société: ["jeux societe", "jeux de société"],
  educatif: ["education", "puzzle", "éducatif"],
  éducatif: ["education", "puzzle"],
  musique: ["instrument", "créatif"],
  peluche: ["peluches", "doudou"],
  doudou: ["peluches", "peluche"],
  minecraft: ["jeux video", "figurine", "construction"],
  fortnite: ["jeux video", "figurine"],
  star: ["wars", "lego", "figurine"],
  wars: ["star wars", "lego", "figurine"],
  harry: ["potter", "figurine", "lego"],
  potter: ["harry potter", "figurine"],
  gratuit: ["don", "gratuit"],
  pyjama: ["pyjamas", "mode", "nuit", "dormir"],
  pyjamas: ["pyjama", "mode", "nuit"],
  vetement: ["vetements", "mode", "vêtements", "habits"],
  vetements: ["mode", "vêtements", "habits", "taille"],
  chaussure: ["chaussures", "mode", "baskets", "bottes"],
  chaussures: ["mode", "baskets", "bottes"],
  manteau: ["manteaux_vestes", "mode", "veste", "hiver"],
  veste: ["manteaux_vestes", "mode", "manteau"],
  puériculture: ["puericulture", "bébé", "bebe", "poussette"],
  puericulture: ["puériculture", "bébé", "bebe", "poussette"],
  accessoire: ["accessoires", "mode", "sac", "bonnet"],
  accessoires: ["mode", "sac", "bonnet", "écharpe"],
};

const SUGGESTION_CHIPS = [
  "Lego pour 6 ans",
  "Peluche douce",
  "Jeu de société famille",
  "Figurine super-héros",
  "Vélo enfant",
  "Puzzle 100 pièces",
];

export const ALERT_KEYWORD_SUGGESTIONS = [
  "Spiderman",
  "Lego",
  "Peluche",
  "Playmobil",
  "Pokemon",
  "Vélo",
  "Puzzle",
  "Poupée",
  "Dinosaure",
  "Jeu de société",
  "Hot Wheels",
  "Barbie",
] as const;

export interface SmartSearchResult {
  /** Termes à envoyer au moteur de listings. */
  searchTerms: string[];
  /** Catégories déduites de l'intention. */
  suggestedCategories: ToyCategory[];
  /** Pistes affichées à l'utilisateur. */
  hints: string[];
  /** Mots-clés extraits pour alertes ou affinage. */
  keywords: string[];
}

function tokenize(query: string): string[] {
  return normalizeSearchQuery(query)
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 1);
}

function findExpansions(token: string): string[] | undefined {
  if (INTENT_EXPANSIONS[token]) return INTENT_EXPANSIONS[token];
  const partialKey = Object.keys(INTENT_EXPANSIONS).find(
    (key) => token.includes(key) || key.includes(token)
  );
  return partialKey ? INTENT_EXPANSIONS[partialKey] : undefined;
}

export function analyzeSearchIntent(query: string): SmartSearchResult {
  const normalized = normalizeSearchQuery(query);
  if (!normalized) {
    return { searchTerms: [], suggestedCategories: [], hints: [], keywords: [] };
  }

  const tokens = tokenize(normalized);
  const searchTerms = new Set<string>([normalized, ...tokens]);
  const hints = new Set<string>();
  const keywords = new Set<string>();

  for (const token of tokens) {
    keywords.add(token);
    const expansions = findExpansions(token);
    if (expansions) {
      for (const term of expansions) {
        searchTerms.add(term);
        hints.add(term);
        if (!term.includes(" ")) keywords.add(term);
      }
    }
  }

  const suggestedCategories = categoriesMatchingQuery(normalized);
  for (const term of searchTerms) {
    for (const cat of categoriesMatchingQuery(term)) {
      if (!suggestedCategories.includes(cat)) {
        suggestedCategories.push(cat);
      }
    }
  }

  if (hints.size === 0 && suggestedCategories.length > 0) {
    hints.add("Catégories associées détectées");
  }

  return {
    searchTerms: [...searchTerms],
    suggestedCategories,
    hints: [...hints].slice(0, 4),
    keywords: [...keywords].slice(0, 8),
  };
}

export function getDefaultSearchSuggestions(): string[] {
  return SUGGESTION_CHIPS;
}

export function getAlertKeywordSuggestions(query: string, existingAlerts: string[] = []): string[] {
  const existing = new Set(existingAlerts.map((a) => a.toLowerCase()));
  const suggestions = new Set<string>();

  for (const chip of ALERT_KEYWORD_SUGGESTIONS) {
    suggestions.add(chip);
  }

  const normalized = normalizeSearchQuery(query);
  if (normalized.length >= 2) {
    suggestions.add(normalized);
  }

  const intent = analyzeSearchIntent(query);
  for (const keyword of intent.keywords) {
    if (keyword.length >= 2) suggestions.add(keyword);
  }
  for (const hint of intent.hints) {
    if (hint.length >= 2 && !hint.includes(" ")) suggestions.add(hint);
  }

  return [...suggestions]
    .filter((s) => !existing.has(s.toLowerCase()))
    .slice(0, 10);
}

export function pickBestSearchTerm(query: string): string {
  const normalized = normalizeSearchQuery(query);
  const tokens = tokenize(normalized);
  const specific = tokens.find((token) => findExpansions(token));
  if (specific) return specific;
  if (tokens.length > 0) {
    return tokens.sort((a, b) => b.length - a.length)[0] ?? normalized;
  }
  return normalized;
}

export function scoreListingRelevance(
  listing: Listing,
  query: string,
  intent: SmartSearchResult = analyzeSearchIntent(query)
): number {
  const normalized = normalizeSearchQuery(query);
  if (!normalized) return 0;

  if (!intent.searchTerms.some((term) => listingMatchesSearchQuery(listing, term))) {
    return 0;
  }

  let score = 0;
  const title = normalizeForMatch(listing.title);
  const description = normalizeForMatch(listing.description);
  const queryNorm = normalizeForMatch(normalized);

  if (title === queryNorm) score += 120;
  if (title.includes(queryNorm)) score += 60;
  if (description.includes(queryNorm)) score += 30;

  for (const token of tokenize(normalized)) {
    const tokenNorm = normalizeForMatch(token);
    if (title.includes(tokenNorm)) score += 18;
    else if (description.includes(tokenNorm)) score += 10;
  }

  if (intent.suggestedCategories.includes(listing.category)) score += 14;

  for (const term of intent.searchTerms) {
    if (term === normalized || normalizeForMatch(term) === queryNorm) continue;
    if (listingMatchesSearchQuery(listing, term)) score += 6;
  }

  if (listing.distanceKm != null) {
    score += Math.max(0, 12 - listing.distanceKm);
  }

  return score;
}
