import type { SupabaseClient } from "@supabase/supabase-js";
import { sendExpoPushToUser } from "@/lib/expo-push";

export const EXCHANGE_PUSH_TYPES = new Set([
  "exchange_requested",
  "exchange_accepted",
  "exchange_validation_pending",
  "exchange_awaiting_shipment",
  "exchange_shipped",
  "exchange_completed",
  "review_pending",
  "exchange_cancelled",
]);

export function shouldDispatchPushForNotification(data: Record<string, unknown> | null): boolean {
  const type = typeof data?.type === "string" ? data.type : "";
  return EXCHANGE_PUSH_TYPES.has(type);
}

export async function notifyUserPush(
  admin: SupabaseClient,
  input: {
    userId: string;
    title: string;
    body: string;
    data?: Record<string, unknown>;
    insertInApp?: boolean;
    notificationId?: string;
  }
): Promise<boolean> {
  const title = input.title.trim();
  const body = input.body.trim();
  const data = input.data ?? {};

  if (input.insertInApp) {
    const { error: rpcError } = await admin.rpc("insert_notification", {
      p_user_id: input.userId,
      p_title: title,
      p_body: body,
      p_data: data,
    });
    if (rpcError) {
      throw new Error(rpcError.message || "Notification impossible.");
    }
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("push_token")
    .eq("id", input.userId)
    .single();

  let sent = false;
  try {
    sent = await sendExpoPushToUser(profile?.push_token, title, body, data);
  } catch {
    sent = false;
  }

  if (sent && input.notificationId) {
    await admin
      .from("notifications")
      .update({ push_dispatched_at: new Date().toISOString() })
      .eq("id", input.notificationId)
      .is("push_dispatched_at", null);
  }

  return sent;
}
