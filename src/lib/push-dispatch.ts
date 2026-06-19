import {
  notifyUserPush,
  shouldDispatchPushForNotification,
} from "@/lib/notify-user-push";
import { getSupabaseAdmin } from "@/lib/stripe-server";

export { shouldDispatchPushForNotification };

export async function dispatchPushToUser(input: {
  userId: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}): Promise<boolean> {
  return notifyUserPush(getSupabaseAdmin(), {
    userId: input.userId,
    title: input.title,
    body: input.body,
    data: input.data,
  });
}

export async function dispatchPushForNotificationId(notificationId: string): Promise<boolean> {
  const admin = getSupabaseAdmin();

  const { data: notification, error } = await admin
    .from("notifications")
    .select("id, user_id, title, body, data, push_dispatched_at, created_at")
    .eq("id", notificationId)
    .maybeSingle();

  if (error || !notification) return false;
  if (notification.push_dispatched_at) return false;

  const createdAt = new Date(notification.created_at).getTime();
  if (Date.now() - createdAt > 10 * 60 * 1000) return false;

  const data = (notification.data ?? {}) as Record<string, unknown>;
  if (!shouldDispatchPushForNotification(data)) {
    await admin
      .from("notifications")
      .update({ push_dispatched_at: new Date().toISOString() })
      .eq("id", notificationId)
      .is("push_dispatched_at", null);
    return false;
  }

  return notifyUserPush(admin, {
    userId: notification.user_id,
    title: notification.title,
    body: notification.body,
    data,
    notificationId,
  });
}

export async function dispatchPendingPushNotifications(limit = 50): Promise<{
  processed: number;
  sent: number;
}> {
  const admin = getSupabaseAdmin();
  const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();

  const { data: rows, error } = await admin
    .from("notifications")
    .select("id, data")
    .is("push_dispatched_at", null)
    .gte("created_at", since)
    .order("created_at", { ascending: true })
    .limit(limit);

  if (error) {
    throw new Error(error.message);
  }

  let sent = 0;
  for (const row of rows ?? []) {
    const ok = await dispatchPushForNotificationId(row.id);
    if (ok) sent += 1;
  }

  return { processed: rows?.length ?? 0, sent };
}
