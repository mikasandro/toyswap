import type { AppNotification, NotificationType } from "@loopi/shared";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

function mapRow(row: {
  id: string;
  title: string;
  body: string;
  data: {
    type?: NotificationType;
    exchangeId?: string;
    listingId?: string;
    reportId?: string;
  } | null;
  read_at: string | null;
  created_at: string;
}): AppNotification {
  const data = row.data ?? {};
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    type: data.type,
    exchangeId: data.exchangeId,
    listingId: data.listingId,
    reportId: data.reportId,
    readAt: row.read_at ?? undefined,
    createdAt: row.created_at,
  };
}

export async function fetchNotifications(userId: string, limit = 50): Promise<AppNotification[]> {
  if (!isSupabaseConfigured || !supabase) return [];

  const { data, error } = await supabase
    .from("notifications")
    .select("id, title, body, data, read_at, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data ?? []).map(mapRow);
}

export async function fetchUnreadCount(userId: string): Promise<number> {
  if (!isSupabaseConfigured || !supabase) return 0;

  const { count, error } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .is("read_at", null);

  if (error) throw error;
  return count ?? 0;
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", notificationId);

  if (error) throw error;
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", userId)
    .is("read_at", null);

  if (error) throw error;
}

export async function deleteNotification(notificationId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;

  const { error } = await supabase.from("notifications").delete().eq("id", notificationId);

  if (error) throw error;
}

type NotificationRow = {
  id: string;
  title: string;
  body: string;
  data: {
    type?: NotificationType;
    exchangeId?: string;
    listingId?: string;
    reportId?: string;
  } | null;
  read_at: string | null;
  created_at: string;
};

export function subscribeToNotifications(userId: string, onChange: () => void): () => void {
  if (!supabase) return () => {};

  const client = supabase;
  const channel = client
    .channel(`notifications:${userId}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "notifications",
        filter: `user_id=eq.${userId}`,
      },
      () => onChange()
    )
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "notifications",
        filter: `user_id=eq.${userId}`,
      },
      () => onChange()
    )
    .on(
      "postgres_changes",
      {
        event: "DELETE",
        schema: "public",
        table: "notifications",
        filter: `user_id=eq.${userId}`,
      },
      () => onChange()
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}

export function subscribeToNotificationInserts(
  userId: string,
  onInsert: (notification: AppNotification) => void
): () => void {
  if (!supabase) return () => {};

  const client = supabase;
  const channel = client
    .channel(`notifications-insert:${userId}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "notifications",
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        const row = payload.new as NotificationRow;
        onInsert(mapRow(row));
      }
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}

export function getNotificationRoute(notification: AppNotification): string | null {
  if (notification.type === "free_limit_reached") return "/subscription";
  if (notification.type === "badge_earned") return "/(tabs)/profile";
  if (notification.type === "account_suspended" || notification.type === "shipment_warning") {
    return "/(tabs)/profile";
  }
  if (notification.type === "listing_alert_match" || notification.type === "match_found") {
    if (notification.listingId) return `/listing/${notification.listingId}`;
    return "/(tabs)/match";
  }
  if (notification.type === "listing_report") {
    if (notification.reportId) return `/admin/reports/${notification.reportId}`;
    return "/admin/reports";
  }
  if (notification.type === "admin_message") {
    return "/notifications";
  }
  if (notification.exchangeId) return `/exchange/${notification.exchangeId}`;
  return null;
}

export async function sendExchangeNotification(input: {
  targetUserId: string;
  exchangeId: string;
  title: string;
  body: string;
  type: NotificationType;
}): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;

  const { error } = await supabase.rpc("notify_exchange_user", {
    p_target_user_id: input.targetUserId,
    p_title: input.title,
    p_body: input.body,
    p_data: { type: input.type, exchangeId: input.exchangeId },
  });

  if (error) {
    console.warn("Notification non envoyée:", error.message);
  }
}
