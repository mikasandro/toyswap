import { isSupabaseConfigured, supabase } from "../lib/supabase";

export type LeaderboardPeriod = "weekly" | "monthly" | "all_time";

export interface PointEvent {
  id: string;
  type: string;
  points: number;
  referenceId?: string;
  createdAt: string;
}

type LeaderboardListener = () => void;

const leaderboardSubscriptions = new Map<
  LeaderboardPeriod,
  {
    channel: ReturnType<NonNullable<typeof supabase>["channel"]>;
    listeners: Set<LeaderboardListener>;
  }
>();

function notifyLeaderboardListeners(period: LeaderboardPeriod) {
  leaderboardSubscriptions.get(period)?.listeners.forEach((listener) => {
    listener();
  });
}

export async function fetchMyPointEvents(userId: string, limit = 20): Promise<PointEvent[]> {
  if (!isSupabaseConfigured || !supabase) return [];

  const { data, error } = await supabase
    .from("point_events")
    .select("id, type, points, reference_id, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw error;

  return (data ?? []).map((row) => ({
    id: row.id,
    type: row.type,
    points: row.points,
    referenceId: row.reference_id ?? undefined,
    createdAt: row.created_at,
  }));
}

export function subscribeToLeaderboardUpdates(
  period: LeaderboardPeriod,
  onUpdate: () => void
): () => void {
  if (!supabase) return () => {};

  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  const scheduleUpdate: LeaderboardListener = () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(onUpdate, 400);
  };

  let subscription = leaderboardSubscriptions.get(period);
  if (!subscription) {
    const channel = supabase
      .channel(`leaderboard:${period}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "point_events" },
        () => notifyLeaderboardListeners(period)
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "profiles" },
        () => notifyLeaderboardListeners(period)
      )
      .subscribe();

    subscription = { channel, listeners: new Set() };
    leaderboardSubscriptions.set(period, subscription);
  }

  subscription.listeners.add(scheduleUpdate);

  return () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    subscription!.listeners.delete(scheduleUpdate);
    if (subscription!.listeners.size === 0) {
      void supabase.removeChannel(subscription!.channel);
      leaderboardSubscriptions.delete(period);
    }
  };
}
