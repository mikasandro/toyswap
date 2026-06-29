import type { ToyCategory, ToyCondition } from "./types";

/** Catégories « Mode & Accessoires » */
export const MODE_CATEGORIES = [
  "vetements",
  "chaussures",
  "accessoires",
  "pyjamas",
  "manteaux_vestes",
  "puericulture",
  "mode_autre",
] as const;

export const LISTING_CONDITIONS = ["neuf", "tres_bon", "bon", "correct", "usure"] as const;

export function isModeCategory(category: ToyCategory): boolean {
  return (MODE_CATEGORIES as readonly string[]).includes(category);
}

const TOY_CONDITION_LABELS: Record<ToyCondition, { label: string; hint: string }> = {
  neuf: { label: "Neuf", hint: "Jamais utilisé" },
  tres_bon: { label: "Comme neuf", hint: "Très peu utilisé, presque parfait" },
  bon: { label: "Bon état", hint: "Quelques traces d'usure normales" },
  correct: { label: "État correct", hint: "Visiblement utilisé, fonctionne bien" },
  usure: { label: "À réparer", hint: "Pièces manquantes ou cassées" },
};

const MODE_CONDITION_LABELS: Record<ToyCondition, { label: string; hint: string }> = {
  neuf: { label: "Jamais porté", hint: "Neuf ou avec étiquette" },
  tres_bon: { label: "Porté très peu, comme neuf", hint: "Aucune trace visible d'usage" },
  bon: { label: "Quelques traces d'usure normales", hint: "Usure légère, bon état général" },
  correct: {
    label: "Visiblement utilisé mais encore en bon état",
    hint: "Signes d'usage visibles",
  },
  usure: {
    label: "À recycler",
    hint: "Taches, trous, fermetures cassées, etc.",
  },
};

const TOY_CONDITION_EMOJIS: Record<ToyCondition, string> = {
  neuf: "✨",
  tres_bon: "🌟",
  bon: "👍",
  correct: "🔧",
  usure: "⚠️",
};

const MODE_CONDITION_EMOJIS: Record<ToyCondition, string> = {
  neuf: "✨",
  tres_bon: "🌟",
  bon: "👍",
  correct: "🧺",
  usure: "🧵",
};

export function getConditionEmojis(
  category: ToyCategory
): Record<ToyCondition, string> {
  return isModeCategory(category) ? MODE_CONDITION_EMOJIS : TOY_CONDITION_EMOJIS;
}

export function getConditionLabels(
  category: ToyCategory
): Record<ToyCondition, { label: string; hint: string }> {
  return isModeCategory(category) ? MODE_CONDITION_LABELS : TOY_CONDITION_LABELS;
}

export function getConditionLabel(condition: ToyCondition, category: ToyCategory): string {
  return getConditionLabels(category)[condition].label;
}

export function getConditionPickerTitle(category: ToyCategory): string {
  return isModeCategory(category) ? "État de l'article" : "État du jouet";
}
