import { FREE_LISTING_ALERTS_LIMIT, isPremiumSubscription } from "@loopi/shared";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { normalizeSearchQuery } from "../utils/listingSearch";
import { dispatchRemotePush } from "./pushService";

export interface ListingAlert {
  id: string;
  queryText: string;
  normalizedQuery: string;
  isActive: boolean;
  createdAt: string;
}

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

export async function fetchMyListingAlerts(userId: string): Promise<ListingAlert[]> {
  if (!isSupabaseConfigured || !supabase) return [];

  const { data, error } = await supabase
    .from("listing_alerts")
    .select("id, query_text, normalized_query, is_active, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message || "Impossible de charger les alertes.");
  return (data ?? []).map(mapAlert);
}

export async function createListingAlert(userId: string, queryText: string): Promise<ListingAlert> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase non configuré.");
  }

  const normalized = normalizeSearchQuery(queryText).toLowerCase();
  if (normalized.length < 2) {
    throw new Error("L'alerte doit contenir au moins 2 caractères.");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("subscription_status, premium_grace_until, referral_premium_until, leaderboard_premium_until")
    .eq("id", userId)
    .single();

  const isPremium = isPremiumSubscription(
    profile?.subscription_status,
    profile?.premium_grace_until,
    profile?.referral_premium_until,
    profile?.leaderboard_premium_until
  );

  if (!isPremium) {
    const existing = await fetchMyListingAlerts(userId);
    if (existing.length >= FREE_LISTING_ALERTS_LIMIT) {
      throw new Error("ALERT_LIMIT_REACHED");
    }
  }

  const { data, error } = await supabase
    .from("listing_alerts")
    .insert({
      user_id: userId,
      query_text: queryText.trim(),
      normalized_query: normalized,
    })
    .select("id, query_text, normalized_query, is_active, created_at")
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new Error("Vous avez déjà une alerte pour cette recherche.");
    }
    throw new Error(error.message || "Impossible de créer l'alerte.");
  }

  return mapAlert(data);
}

export async function deleteListingAlert(alertId: string, userId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;

  const { error } = await supabase
    .from("listing_alerts")
    .delete()
    .eq("id", alertId)
    .eq("user_id", userId);

  if (error) throw error;
}

export async function toggleListingAlert(
  alertId: string,
  userId: string,
  isActive: boolean
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;

  const { error } = await supabase
    .from("listing_alerts")
    .update({ is_active: isActive })
    .eq("id", alertId)
    .eq("user_id", userId);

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
    const haystack = `${listing.title} ${listing.description}`.toLowerCase();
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
