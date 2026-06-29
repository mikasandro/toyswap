function collectErrorMessages(error: unknown, depth = 0): string[] {
  if (depth > 4) return [];

  if (typeof error === "string" && error.trim()) {
    return [error.trim()];
  }

  if (error instanceof Error) {
    const parts: string[] = [];
    if (error.message.trim()) parts.push(error.message.trim());
    parts.push(...collectErrorMessages(error.cause, depth + 1));
    if (parts.length === 0) {
      const raw = error.toString();
      if (raw && raw !== "[object Object]") parts.push(raw);
    }
    return parts;
  }

  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message: unknown }).message;
    if (typeof message === "string" && message.trim()) {
      return [message.trim()];
    }
  }

  return [];
}

export function getErrorMessage(error: unknown, fallback = "Une erreur est survenue."): string {
  const parts = collectErrorMessages(error);
  if (parts.length > 0) return parts.join(" — ");
  return fallback;
}

function isNonJsonResponseError(lower: string): boolean {
  return (
    lower.includes("json parse") ||
    lower.includes("unexpected character") ||
    lower.includes("unexpected token") ||
    lower.includes("syntaxerror") ||
    lower.includes("<!doctype") ||
    lower.includes("<html") ||
    lower.includes("réponse serveur invalide")
  );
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
  if (lower.includes("listings_description_check")) {
    return new Error("Description trop longue (maximum 2000 caractères).");
  }

  return new Error(raw || "Erreur publication");
}

const PROFILE_COLUMN_MIGRATIONS: Record<string, string> = {
  premium_grace_until: "032",
  subscription_started_at: "032",
  referral_premium_until: "033",
  referral_intro_eligible: "033",
  retention_offer_used: "034",
  leaderboard_premium_until: "038",
  failed_shipments_streak: "016",
  suspended_until: "016",
  cancellation_count: "042",
};

function extractMissingColumnName(message: string): string | undefined {
  const patterns = [
    /column profiles\.([a-z_]+) does not exist/i,
    /column "([^"]+)" of relation "profiles" does not exist/i,
    /could not find the '([^']+)' column of 'profiles'/i,
  ];
  for (const pattern of patterns) {
    const match = message.match(pattern);
    if (match?.[1]) return match[1];
  }
  return undefined;
}

export function formatProfileSaveError(error: unknown): Error {
  const raw = getErrorMessage(error, "");
  const lower = raw.toLowerCase();

  if (!raw || lower.includes("network") || lower.includes("fetch")) {
    return new Error("Connexion impossible. Vérifiez votre réseau et réessayez.");
  }
  if (lower.includes("row-level security") || lower.includes("permission denied")) {
    return new Error("Vous n'avez pas la permission de modifier ce profil.");
  }
  if (lower.includes("column") && lower.includes("does not exist")) {
    const column = extractMissingColumnName(raw);
    if (column) {
      const migration = PROFILE_COLUMN_MIGRATIONS[column];
      if (migration) {
        return new Error(
          `Champ profil « ${column} » manquant sur le serveur (migration ${migration} requise).`
        );
      }
      return new Error(`Champ profil « ${column} » manquant sur le serveur.`);
    }
    return new Error("Le serveur n'est pas à jour. Contactez le support Loopi.");
  }

  return new Error(raw || "Impossible d'enregistrer le profil.");
}

export function formatShippingAddressError(error: unknown): Error {
  const raw = getErrorMessage(error, "");
  const lower = raw.toLowerCase();

  if (isNonJsonResponseError(lower)) {
    return new Error(
      "Impossible de joindre Supabase. Vérifiez votre connexion, relancez l'app (npx expo start --clear), ou reconnectez-vous."
    );
  }
  if (
    lower.includes("shipping_addresses") &&
    (lower.includes("does not exist") ||
      lower.includes("schema cache") ||
      lower.includes("could not find the table"))
  ) {
    return new Error(
      "Table adresses non activée sur le serveur (migration Supabase 048 requise)."
    );
  }
  if (lower.includes("row-level security") || lower.includes("permission denied")) {
    return new Error("Permission refusée. Reconnectez-vous.");
  }
  if (lower.includes("foreign key") && lower.includes("profiles")) {
    return new Error(
      "Profil utilisateur manquant. Déconnectez-vous puis reconnectez-vous."
    );
  }
  if (lower.includes("violates unique") || lower.includes("one_default")) {
    return new Error("Conflit adresse par défaut. Réessayez.");
  }
  if (!raw || lower.includes("network") || lower.includes("fetch")) {
    return new Error("Connexion impossible. Vérifiez votre réseau et réessayez.");
  }

  return new Error(raw || "Impossible d'enregistrer l'adresse.");
}

const EXCHANGE_COLUMN_MIGRATIONS: Record<string, string> = {
  cancelled_by: "042",
};

function extractExchangeMissingColumnName(message: string): string | undefined {
  const patterns = [
    /column exchanges\.([a-z_]+) does not exist/i,
    /column "([^"]+)" of relation "exchanges" does not exist/i,
    /could not find the '([^']+)' column of 'exchanges'/i,
  ];
  for (const pattern of patterns) {
    const match = message.match(pattern);
    if (match?.[1]) return match[1];
  }
  return undefined;
}

export function formatExchangeCancelError(error: unknown): Error {
  const raw = getErrorMessage(error, "");
  const lower = raw.toLowerCase();

  if (!raw || lower.includes("network") || lower.includes("fetch")) {
    return new Error("Connexion impossible. Vérifiez votre réseau et réessayez.");
  }
  if (lower.includes("row-level security") || lower.includes("permission denied")) {
    return new Error("Vous n'avez pas la permission d'annuler cet échange.");
  }
  if (lower.includes("column") && lower.includes("does not exist")) {
    const column =
      extractExchangeMissingColumnName(raw) ?? extractMissingColumnName(raw);
    if (column) {
      const migration = EXCHANGE_COLUMN_MIGRATIONS[column];
      if (migration) {
        return new Error(
          `Champ échange « ${column} » manquant sur le serveur (migration Supabase ${migration} requise).`
        );
      }
      return new Error(`Champ échange « ${column} » manquant sur le serveur.`);
    }
    return new Error("Le serveur n'est pas à jour. Contactez le support Loopi.");
  }

  return new Error(raw || "Annulation impossible.");
}
