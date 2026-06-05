/** Emoji « Tout » par rubrique (emoji texte uniquement). */
export const CATEGORY_ALL_FILTER_EMOJIS = {
  jouets: "\u{1F381}",
  mode: "\u{1F9F3}",
} as const;

export type CategoryGroupKey = keyof typeof CATEGORY_ALL_FILTER_EMOJIS;

export function getCategoryAllFilterEmoji(groupKey: string): string {
  if (groupKey in CATEGORY_ALL_FILTER_EMOJIS) {
    return CATEGORY_ALL_FILTER_EMOJIS[groupKey as CategoryGroupKey];
  }
  return CATEGORY_ALL_FILTER_EMOJIS.jouets;
}
