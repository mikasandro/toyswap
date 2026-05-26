import type { LeaderboardEntry } from "../../../../packages/shared/src/types";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

export type LeaderboardPeriod = "weekly" | "monthly" | "all_time";

const DEMO_LEADERBOARD: LeaderboardEntry[] = [
  { userId: "1", displayName: "Émilie", points: 4200, rank: 1 },
  { userId: "2", displayName: "Sophie", points: 3100, rank: 2 },
  { userId: "3", displayName: "Karim", points: 2800, rank: 3 },
  { userId: "4", displayName: "Thomas", points: 1500, rank: 4 },
  { userId: "5", displayName: "Amina", points: 900, rank: 5 },
];

export async function fetchLeaderboard(
  period: LeaderboardPeriod,
  limit = 50
): Promise<LeaderboardEntry[]> {
  if (!isSupabaseConfigured || !supabase) {
    return DEMO_LEADERBOARD.slice(0, limit);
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
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, display_name, avatar_url")
      .in("id", userIds);

    const profileMap = new Map(profiles?.map((p) => [p.id, p]) ?? []);

    return (data ?? []).map((row) => ({
      userId: row.user_id,
      displayName: profileMap.get(row.user_id)?.display_name ?? "ToySwappeur",
      avatarUrl: profileMap.get(row.user_id)?.avatar_url,
      points: row.points,
      rank: row.rank,
    }));
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_url, points_total")
    .order("points_total", { ascending: false })
    .limit(limit);

  if (error) throw error;

  return (data ?? []).map((row, i) => ({
    userId: row.id,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    points: row.points_total,
    rank: i + 1,
  }));
}
