import type { SupabaseClient } from "@supabase/supabase-js";
import { sendExpoPushToUser } from "@/lib/expo-push";

interface NotifyAdminsInput {
  reportId: string;
  listingId: string;
  listingTitle?: string;
  reason: string;
}

export async function notifyAdminsOfListingReport(
  admin: SupabaseClient,
  input: NotifyAdminsInput
): Promise<number> {
  const { data: staff, error } = await admin
    .from("profiles")
    .select("id, push_token")
    .in("role", ["admin", "moderator"]);

  if (error || !staff?.length) {
    return 0;
  }

  const title = "Nouveau signalement";
  const body = input.listingTitle
    ? `${input.reason} — ${input.listingTitle}`
    : `${input.reason} — annonce signalée`;

  const data = {
    type: "listing_report",
    reportId: input.reportId,
    listingId: input.listingId,
  };

  let notified = 0;
  for (const member of staff) {
    const { error: rpcError } = await admin.rpc("insert_notification", {
      p_user_id: member.id,
      p_title: title,
      p_body: body,
      p_data: data,
    });
    if (!rpcError) {
      notified += 1;
    }
    try {
      await sendExpoPushToUser(member.push_token, title, body, data);
    } catch {
      // Push optionnel — la notification in-app reste en base
    }
  }

  return notified;
}
