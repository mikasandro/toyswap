import type { SupabaseClient } from "@supabase/supabase-js";
import { notifyUserPush } from "@/lib/notify-user-push";

export async function adminNotifyUser(
  admin: SupabaseClient,
  input: {
    targetUserId: string;
    title: string;
    body: string;
    reportId?: string;
  }
): Promise<void> {
  const data: Record<string, string> = { type: "admin_message" };
  if (input.reportId) {
    data.reportId = input.reportId;
  }

  await notifyUserPush(admin, {
    userId: input.targetUserId,
    title: input.title,
    body: input.body,
    data,
    insertInApp: true,
  });
}
