import { FREE_LISTING_ALERTS_LIMIT, isPremiumSubscription } from "@loopi/shared";
import type { PostgrestError } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { normalizeForMatch, normalizeSearchQuery } from "../utils/listingSearch";
import { dispatchRemotePush } from "./pushService";

export interface ListingAlert {
  id: string;
  queryText: string;
  normalizedQuery: string;
  isActive: boolean;
  createdAt: string;
}

const ALERTS_UNAVAILABLE_MESSAGE =
  "Fonctionnalité non disponible pour le moment. Réessayez plus tard ou contactez le support.";

function mapAlert(row: {
  id: string;
  query_text: string;
  normalized_query: string;
  is_active: boolean;
  created_at: string;
}): ListingAlert {
  return {
    id: row.id,
    queryText: row.query_text,
    normalizedQuery: row.normalized_query,
    isActive: row.is_active,
    createdAt: row.created_at,
  };
}

function isListingAlertsSchemaError(error: PostgrestError | null): boolean {
  if (!error) return false;
  if (error.code === "42P01" || error.code === "PGRST205" || error.code === "PGRST204") {
    return true;
  }
  const message = error.message.toLowerCase();
  return message.includes("listing_alerts") && message.includes("could not find");
}

function toListingAlertError(error: PostgrestError | null, fallback: string): Error {
  if (isListingAlertsSchemaError(error)) {
    return new Error(ALERTS_UNAVAILABLE_MESSAGE);
  }
  return new Error(error?.message || fallback);
}

async function resolveAuthenticatedUserId(expectedUserId?: string): Promise<string> {
  if (!supabase) {
    throw new Error("Supabase non configuré.");
  }

  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    throw new Error("Connexion requise pour gérer vos alertes.");
  }

  if (expectedUserId && expectedUserId !== data.user.id) {
    throw new Error("Session expirée. Reconnectez-vous puis réessayez.");
  }

  return data.user.id;
}

export async function fetchMyListingAlerts(userId: string): Promise<ListingAlert[]> {
  if (!isSupabaseConfigured || !supabase) return [];

  const authenticatedUserId = await resolveAuthenticatedUserId(userId);

  const { data, error } = await supabase
    .from("listing_alerts")
    .select("id, query_text, normalized_query, is_active, created_at")
    .eq("user_id", authenticatedUserId)
    .order("created_at", { ascending: false });

  if (error) throw toListingAlertError(error, "Impossible de charger les alertes.");
  return (data ?? []).map(mapAlert);
}

export async function createListingAlert(userId: string, queryText: string): Promise<ListingAlert> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase non configuré.");
  }

  const trimmedQuery = queryText.trim();
  const normalized = normalizeForMatch(normalizeSearchQuery(trimmedQuery));
  if (normalized.length < 2) {
    throw new Error("L'alerte doit contenir au moins 2 caractères.");
  }

  const authenticatedUserId = await resolveAuthenticatedUserId(userId);

  const { data: profile } = await supabase
    .from("profiles")
    .select("subscription_status, premium_grace_until, referral_premium_until, leaderboard_premium_until")
    .eq("id", authenticatedUserId)
    .single();

  const isPremium = isPremiumSubscription(
    profile?.subscription_status,
    profile?.premium_grace_until,
    profile?.referral_premium_until,
    profile?.leaderboard_premium_until
  );

  if (!isPremium) {
    const existing = await fetchMyListingAlerts(authenticatedUserId);
    if (existing.length >= FREE_LISTING_ALERTS_LIMIT) {
      throw new Error("ALERT_LIMIT_REACHED");
    }
  }

  const { data, error } = await supabase
    .from("listing_alerts")
    .insert({
      user_id: authenticatedUserId,
      query_text: trimmedQuery,
      normalized_query: normalized,
    })
    .select("id, query_text, normalized_query, is_active, created_at")
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new Error("Vous avez déjà une alerte pour cette recherche.");
    }
    if (error.code === "42501" || error.message.toLowerCase().includes("row-level security")) {
      throw new Error("Connexion requise pour créer une alerte.");
    }
    throw toListingAlertError(error, "Impossible de créer l'alerte.");
  }

  return mapAlert(data);
}

export async function deleteListingAlert(alertId: string, userId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;

  const authenticatedUserId = await resolveAuthenticatedUserId(userId);

  const { error } = await supabase
    .from("listing_alerts")
    .delete()
    .eq("id", alertId)
    .eq("user_id", authenticatedUserId);

  if (error) throw error;
}

export async function toggleListingAlert(
  alertId: string,
  userId: string,
  isActive: boolean
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;

  const authenticatedUserId = await resolveAuthenticatedUserId(userId);

  const { error } = await supabase
    .from("listing_alerts")
    .update({ is_active: isActive })
    .eq("id", alertId)
    .eq("user_id", authenticatedUserId);

  if (error) throw error;
}

/** Vérifie les annonces récentes côté client (complément au trigger serveur). */
export async function checkAlertsAgainstListings(
  userId: string,
  listingTitles: { id: string; title: string; description: string }[]
): Promise<void> {
  if (!isSupabaseConfigured || !supabase || listingTitles.length === 0) return;

  const alerts = await fetchMyListingAlerts(userId);
  const active = alerts.filter((a) => a.isActive);
  if (active.length === 0) return;

  for (const listing of listingTitles) {
    const haystack = normalizeForMatch(`${listing.title} ${listing.description}`);
    for (const alert of active) {
      if (!haystack.includes(alert.normalizedQuery)) continue;
      void dispatchRemotePush({
        targetUserId: userId,
        title: "Alerte jouet 🔔",
        body: `Nouveau jouet pour « ${alert.queryText} » : ${listing.title}`,
        data: { type: "listing_alert_match", listingId: listing.id },
      });
      break;
    }
  }
}
