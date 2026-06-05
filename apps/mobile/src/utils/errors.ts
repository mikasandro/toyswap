export function getErrorMessage(error: unknown, fallback = "Une erreur est survenue."): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message: unknown }).message;
    if (typeof message === "string" && message.trim()) {
      return message;
    }
  }
  return fallback;
}

export function formatListingPublishError(error: unknown): Error {
  const raw = getErrorMessage(error, "");
  const lower = raw.toLowerCase();

  if (lower.includes("invalid input value for enum toy_category")) {
    return new Error(
      "Cette catégorie n'est pas encore activée sur le serveur (migration Supabase 029 manquante)."
    );
  }
  if (lower.includes("size_label")) {
    if (lower.includes("does not exist") || (lower.includes("column") && lower.includes("size_label"))) {
      return new Error(
        "Colonne taille/pointure absente sur le serveur. Exécutez les migrations 030 et 031."
      );
    }
    if (lower.includes("check constraint") || lower.includes("violates check")) {
      return new Error(
        "Cette pointure/taille est bloquée par une contrainte serveur. Exécutez la migration 031."
      );
    }
  }
  if (lower.includes("wanted_description") && lower.includes("column")) {
    return new Error(
      "Champ « souhaité en échange » non activé sur le serveur (migration Supabase 024 manquante)."
    );
  }

  return new Error(raw || "Erreur publication");
}
