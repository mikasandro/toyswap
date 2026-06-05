import type { LeaderboardEntry } from "@loopi/shared";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { subscribeToLeaderboardUpdates, type LeaderboardPeriod } from "./pointsService";

export type { LeaderboardPeriod };
export { subscribeToLeaderboardUpdates };

export async function fetchLeaderboard(
  period: LeaderboardPeriod,
  limit = 50
): Promise<LeaderboardEntry[]> {
  if (!isSupabaseConfigured || !supabase) {
    return [];
  }

  const view =
    period === "weekly"
      ? "leaderboard_weekly"
      : period === "monthly"
        ? "leaderboard_monthly"
        : null;

  if (view) {
    const { data, error } = await supabase
      .from(view)
      .select("user_id, points, rank")
      .order("rank")
      .limit(limit);
    if (error) throw error;

    const userIds = (data ?? []).map((r) => r.user_id);
    if (userIds.length === 0) return [];

    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, display_name, avatar_url")
      .in("id", userIds);

    const profileMap = new Map(profiles?.map((p) => [p.id, p]) ?? []);

    return (data ?? []).map((row, index) => ({
      userId: row.user_id,
      displayName: profileMap.get(row.user_id)?.display_name ?? "Loopieur",
      avatarUrl: profileMap.get(row.user_id)?.avatar_url,
      points: row.points ?? 0,
      rank: row.rank ?? index + 1,
    }));
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_url, points_total")
    .gt("points_total", 0)
    .order("points_total", { ascending: false })
    .limit(limit);

  if (error) throw error;

  return (data ?? []).map((row, i) => ({
    userId: row.id,
    displayName: row.display_name ?? "Loopieur",
    avatarUrl: row.avatar_url,
    points: row.points_total ?? 0,
    rank: i + 1,
  }));
}

/** Utilise le classement global si la période demandée n'a pas encore d'activité. */
export async function fetchLeaderboardForDisplay(
  period: LeaderboardPeriod,
  limit = 50
): Promise<{ entries: LeaderboardEntry[]; effectivePeriod: LeaderboardPeriod }> {
  const entries = await fetchLeaderboard(period, limit);
  if (entries.length > 0 || period === "all_time") {
    return { entries, effectivePeriod: period };
  }

  const fallback = await fetchLeaderboard("all_time", limit);
  return { entries: fallback, effectivePeriod: "all_time" };
}
