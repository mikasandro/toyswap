import type { Listing, ListingGender, ToyCategory, ToyCondition } from "@loopi/shared";
import { getConditionLabels, getConditionEmojis, LISTING_CONDITIONS, MODE_CATEGORIES } from "@loopi/shared";

export { MODE_CATEGORIES };

export const colors = {
  coral: "#FF4757",
  coralSoft: "#FF6B81",
  coralMuted: "rgba(255, 71, 87, 0.22)",
  mint: "#00C9A7",
  mintSoft: "#2EDFC0",
  mintMuted: "rgba(0, 201, 167, 0.22)",
  mintPale: "#B8FFF4",
  sunshine: "#FFD32A",
  sunshineSoft: "#FFE566",
  sunshineMuted: "rgba(255, 211, 42, 0.45)",
  eco: "#2ECC71",
  ecoSoft: "#7BED9F",
  sky: "#3B9DFF",
  skyPale: "#8EC5FF",
  skyMuted: "rgba(59, 157, 255, 0.28)",
  blush: "#FF6B9D",
  blushSoft: "#FF8FAB",
  blushMuted: "rgba(255, 107, 157, 0.35)",
  lavender: "#A855F7",
  lavenderSoft: "#C084FC",
  lavenderMuted: "rgba(168, 85, 247, 0.28)",
  peach: "#FF8C42",
  peachSoft: "#FFA96B",
  peachMuted: "rgba(255, 140, 66, 0.35)",
  ink: "#2D3436",
  deep: "#2D3436",
  slate: "#636E72",
  slateLight: "#9AA5A9",
  cloud: "#F0F3F8",
  surface: "#FFFFFF",
  white: "#FFFFFF",
  border: "#DCE3EB",
  borderLight: "#E8EDF3",
  error: "#FF4757",
  success: "#00C9A7",
  gold: "#FFB800",
  silver: "#94A3B8",
  bronze: "#E67E22",
  overlay: "rgba(45, 52, 54, 0.45)",
  heroBg: "#8EC5FF",
} as const;

/** Pastels doux pour cadres et cartes (hors barre de recherche) */
export const pastel = {
  sky: "#C5E3FF",
  blush: "#FFD6E5",
  mint: "#B8F5E8",
  lavender: "#DDD0FF",
  peach: "#FFE4CC",
  sunshine: "#FFF0B8",
  cream: "#FFFBE6",
  hero: "#C5E3FF",
  nav: "#DDD0FF",
} as const;

/** Dégradé icône / splash — rose → orange → jaune → vert → bleu */
export const iconSplashGradient = {
  colors: ["#E848A8", "#FF8C42", "#FFD32A", "#00C9A7", "#3B9DFF"] as const,
  locations: [0, 0.25, 0.5, 0.75, 1] as const,
  start: { x: 0, y: 0 } as const,
  end: { x: 1, y: 1 } as const,
};

/** Dégradé global clair — bleu ciel → mint → lavande → rose */
export const appGradient = {
  colors: ["#C5E3FF", "#B8F5E8", "#DDD0FF", "#FFDCE8"] as const,
  locations: [0, 0.35, 0.68, 1] as const,
  start: { x: 0, y: 0 } as const,
  end: { x: 1, y: 1 } as const,
};

/** Dégradé barre de navigation — même palette, effet verre */
export const tabBarGradient = {
  colors: [
    "rgba(197, 227, 255, 0.88)",
    "rgba(184, 245, 232, 0.88)",
    "rgba(221, 208, 255, 0.88)",
    "rgba(255, 220, 232, 0.88)",
  ] as const,
  locations: appGradient.locations,
  start: appGradient.start,
  end: appGradient.end,
  glassOverlay: "rgba(255, 255, 255, 0.32)",
  border: "rgba(255, 255, 255, 0.55)",
} as const;

/** Texte lisible sur le dégradé clair */
export const onGradient = {
  title: "#2D3436",
  body: "#636E72",
  muted: "#9AA5A9",
  accent: "#FF4757",
} as const;

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 40 } as const;
export const radius = { sm: 12, md: 16, lg: 20, xl: 24, pill: 999 } as const;

export const shadows = {
  soft: {
    shadowColor: "#2D3436",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  card: {
    shadowColor: "#FF4757",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 5,
  },
  fab: {
    shadowColor: "#FF4757",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 10,
  },
  premiumGold: {
    shadowColor: "#B8860B",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
    elevation: 8,
  },
} as const;

export const CATEGORY_LABELS: Record<string, string> = {
  peluches: "Peluches",
  jeux_construction: "Construction",
  jeux_societe: "Société",
  vehicules: "Véhicules",
  poupees: "Poupées",
  puzzle: "Puzzles",
  jeux_video: "Jeux vidéo",
  figurines: "Figurines",
  cartes: "Cartes",
  sport: "Sport",
  creatif: "Créatif",
  musique: "Musique",
  bebe: "Bébé",
  education: "Éducatif",
  exterieur: "Extérieur",
  autre: "Autre",
  vetements: "Vêtements",
  chaussures: "Chaussures",
  accessoires: "Accessoires",
  pyjamas: "Pyjamas",
  manteaux_vestes: "Manteaux & Vestes",
  puericulture: "Puériculture",
  mode_autre: "Autre",
};

/** Catégories jouets (groupe 1) */
export const JOUETS_CATEGORIES = [
  "peluches",
  "jeux_construction",
  "jeux_societe",
  "vehicules",
  "poupees",
  "puzzle",
  "jeux_video",
  "figurines",
  "cartes",
  "sport",
  "creatif",
  "musique",
  "bebe",
  "education",
  "exterieur",
  "autre",
] as const;

export const CATEGORY_GROUPS = [
  { key: "jouets", title: "Jouets", emoji: "🧸", categories: JOUETS_CATEGORIES },
  {
    key: "mode",
    title: "Mode & Accessoires",
    emoji: "👕",
    categories: MODE_CATEGORIES,
  },
] as const;

/** Toutes les catégories (publication, filtres, recherche) */
export const ALL_LISTING_CATEGORIES = [
  ...JOUETS_CATEGORIES,
  ...MODE_CATEGORIES,
] as const;

/** @deprecated Préférer ALL_LISTING_CATEGORIES ou JOUETS_CATEGORIES */
export const TOY_CATEGORIES = ALL_LISTING_CATEGORIES;

export const CAROUSEL_CATEGORIES = ALL_LISTING_CATEGORIES.filter(
  (c) => c !== "autre" && c !== "mode_autre"
);

export type ListingVisualStyle = {
  emoji: string;
  bg: string;
  accent: string;
  cardBg: string;
};

export const GENDER_STYLES: Record<ListingGender, ListingVisualStyle> = {
  boy: { emoji: "👦", bg: "#8EC5FF", accent: colors.sky, cardBg: "#C5E3FF" },
  girl: { emoji: "👧", bg: "#FFD6E8", accent: "#FF6B9D", cardBg: "#FFE8F2" },
};

export const CATEGORY_STYLES: Record<string, ListingVisualStyle> = {
  peluches: { emoji: "🧸", bg: "#FFE0EC", accent: "#FF4757", cardBg: "#FFE8F0" },
  jeux_construction: { emoji: "🧱", bg: "#C5E3FF", accent: "#3B9DFF", cardBg: "#D6EBFF" },
  jeux_societe: { emoji: "🎲", bg: "#E8DEFF", accent: "#A855F7", cardBg: "#F0E8FF" },
  vehicules: { emoji: "🚗", bg: "#FFE8D6", accent: "#FF8C42", cardBg: "#FFF0E6" },
  poupees: { emoji: "👸", bg: "#FFD6E8", accent: "#FF6B9D", cardBg: "#FFE0EC" },
  puzzle: { emoji: "🧩", bg: "#E8DEFF", accent: "#7C3AED", cardBg: "#F0E8FF" },
  jeux_video: { emoji: "🎮", bg: "#D6EBFF", accent: "#3B9DFF", cardBg: "#E0F0FF" },
  figurines: { emoji: "🦸", bg: "#FFE4CC", accent: "#FF8C42", cardBg: "#FFF0E6" },
  cartes: { emoji: "🃏", bg: "#E0F0FF", accent: "#2563EB", cardBg: "#EBF4FF" },
  sport: { emoji: "⚽", bg: "#C8FAE8", accent: "#2ECC71", cardBg: "#D8FAF0" },
  creatif: { emoji: "🎨", bg: "#FFF4C2", accent: "#FFD32A", cardBg: "#FFFBE6" },
  musique: { emoji: "🎵", bg: "#FFD6E8", accent: "#FF6B9D", cardBg: "#FFE8F0" },
  bebe: { emoji: "🍼", bg: "#FFFBE6", accent: "#FFB800", cardBg: "#FFF4C2" },
  education: { emoji: "📚", bg: "#C8FAF0", accent: "#00C9A7", cardBg: "#D8FAF8" },
  exterieur: { emoji: "🪁", bg: "#C5E3FF", accent: "#3B9DFF", cardBg: "#D6EBFF" },
  autre: { emoji: "🎁", bg: "#E8ECF0", accent: "#636E72", cardBg: "#F0F3F8" },
  vetements: { emoji: "👕", bg: "#FFD6E8", accent: "#E84393", cardBg: "#FFE8F2" },
  chaussures: { emoji: "👟", bg: "#E8DEFF", accent: "#6C5CE7", cardBg: "#F0EBFF" },
  accessoires: { emoji: "🎀", bg: "#FFF4C2", accent: "#F39C12", cardBg: "#FFFBE6" },
  pyjamas: { emoji: "🌙", bg: "#D6EBFF", accent: "#0984E3", cardBg: "#E8F4FF" },
  manteaux_vestes: { emoji: "🧥", bg: "#C8FAE8", accent: "#00B894", cardBg: "#D8FAF0" },
  puericulture: { emoji: "👶", bg: "#FFE8D6", accent: "#FF8C42", cardBg: "#FFF0E6" },
  mode_autre: { emoji: "🎁", bg: "#E8ECF0", accent: "#636E72", cardBg: "#F0F3F8" },
};

export function getListingVisualStyle(listing: Pick<Listing, "category" | "gender">): ListingVisualStyle {
  if (listing.gender) {
    return GENDER_STYLES[listing.gender];
  }
  return CATEGORY_STYLES[listing.category] ?? CATEGORY_STYLES.autre;
}

export const TOY_CONDITIONS = LISTING_CONDITIONS;

const CONDITION_STYLES: Record<
  ToyCondition,
  { emoji: string; color: string; bg: string }
> = {
  neuf: { emoji: "✨", color: "#2ECC71", bg: "#D8FAF0" },
  tres_bon: { emoji: "🌟", color: "#27AE60", bg: "#E8FAF0" },
  bon: { emoji: "👍", color: "#FFD32A", bg: "#FFFBE6" },
  correct: { emoji: "🔧", color: "#FF8C42", bg: "#FFF0E6" },
  usure: { emoji: "⚠️", color: "#FF4757", bg: "#FFE8EC" },
};

export type ConditionOption = {
  label: string;
  hint: string;
  emoji: string;
  color: string;
  bg: string;
};

export function getConditionOptions(category: ToyCategory): Record<ToyCondition, ConditionOption> {
  const labels = getConditionLabels(category);
  const emojis = getConditionEmojis(category);
  return TOY_CONDITIONS.reduce(
    (acc, key) => {
      acc[key] = { ...CONDITION_STYLES[key], ...labels[key], emoji: emojis[key] };
      return acc;
    },
    {} as Record<ToyCondition, ConditionOption>
  );
}

/** @deprecated Préférer getConditionOptions(category) */
export const CONDITION_OPTIONS = getConditionOptions("peluches");

export const CONDITION_LABELS: Record<ToyCondition, string> = Object.fromEntries(
  TOY_CONDITIONS.map((key) => [key, getConditionLabels("peluches")[key].label])
) as Record<ToyCondition, string>;
