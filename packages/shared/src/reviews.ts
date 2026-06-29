/** Fenêtre pour laisser un avis après un échange terminé (jours). */
export const REVIEW_WINDOW_DAYS = 30;

export const REVIEW_COMMENT_MAX_LENGTH = 500;

/** Nombre d'avis affichés au chargement initial du profil. */
export const REVIEWS_INITIAL_COUNT = 3;

/** Nombre d'avis chargés à chaque clic sur « Voir + ». */
export const REVIEWS_LOAD_MORE_COUNT = 5;

export function formatRatingAverage(average?: number | null): string | null {
  if (average == null || average <= 0) return null;
  return average.toFixed(1).replace(".", ",");
}

export function formatRatingCount(count?: number | null): string {
  const n = count ?? 0;
  if (n === 0) return "Pas encore d'avis";
  return n === 1 ? "1 avis" : `${n} avis`;
}

export function formatRatingSummary(average?: number | null, count?: number | null): string {
  const formatted = formatRatingAverage(average);
  if (!formatted) return formatRatingCount(count);
  return `${formatted} · ${formatRatingCount(count)}`;
}

export function isWithinReviewWindow(completedAt?: string | null): boolean {
  if (!completedAt) return false;
  const deadline = new Date(completedAt);
  deadline.setDate(deadline.getDate() + REVIEW_WINDOW_DAYS);
  return Date.now() <= deadline.getTime();
}

export function exchangeTypeReviewLabel(type?: "don"): string {
  switch (type) {
    case "don":
    case undefined:
      return "Don";
    default: {
      const _exhaustive: never = type;
      return _exhaustive;
    }
  }
}
