import type { SupabaseClient } from "@supabase/supabase-js";
import { sendExpoPushToUser } from "@/lib/expo-push";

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

  const { error: rpcError } = await admin.rpc("insert_notification", {
    p_user_id: input.targetUserId,
    p_title: input.title.trim(),
    p_body: input.body.trim(),
    p_data: data,
  });

  if (rpcError) {
    throw new Error(rpcError.message || "Notification impossible.");
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("push_token")
    .eq("id", input.targetUserId)
    .single();

  try {
    await sendExpoPushToUser(
      profile?.push_token,
      input.title.trim(),
      input.body.trim(),
      data
    );
  } catch {
    // Push optionnel
  }
}
