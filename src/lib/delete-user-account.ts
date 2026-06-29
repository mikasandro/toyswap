import type { SupabaseClient } from "@supabase/supabase-js";
import { getActiveStripeSubscription, getStripe } from "./stripe-server";

const ACTIVE_EXCHANGE_STATUSES = [
  "requested",
  "accepted",
  "mutually_validated",
  "awaiting_shipment",
  "shipped",
  "received",
  "disputed",
] as const;

const STAFF_ROLES = new Set(["admin", "moderator"]);

export async function deleteUserAccount(admin: SupabaseClient, userId: string): Promise<void> {
  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .single();

  if (profileError) {
    throw new Error(profileError.message || "Profil introuvable.");
  }

  if (profile?.role && STAFF_ROLES.has(profile.role)) {
    throw new Error("Impossible de supprimer un compte administrateur.");
  }

  const subRow = await getActiveStripeSubscription(userId);
  if (subRow?.stripe_subscription_id) {
    await getStripe().subscriptions.cancel(subRow.stripe_subscription_id);
  }

  const now = new Date().toISOString();

  await admin
    .from("exchanges")
    .update({
      status: "cancelled",
      cancelled_at: now,
      cancellation_reason: "Compte supprimé",
      updated_at: now,
    })
    .or(`initiator_id.eq.${userId},recipient_id.eq.${userId}`)
    .in("status", [...ACTIVE_EXCHANGE_STATUSES]);

  const { data: listings } = await admin.from("listings").select("id").eq("owner_id", userId);

  for (const listing of listings ?? []) {
    const { count } = await admin
      .from("exchanges")
      .select("id", { count: "exact", head: true })
      .or(`initiator_listing_id.eq.${listing.id},recipient_listing_id.eq.${listing.id}`);

    if ((count ?? 0) > 0) {
      await admin
        .from("listings")
        .update({
          status: "archived",
          title: "Annonce supprimée",
          description: "",
          updated_at: now,
        })
        .eq("id", listing.id);
    } else {
      await admin.from("listings").delete().eq("id", listing.id);
    }
  }

  await admin.from("exchange_messages").delete().eq("sender_id", userId);

  const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
  if (deleteError) {
    throw new Error(
      deleteError.message ||
        "Suppression impossible. Si vous avez des échanges terminés, contactez contact.loopi13@gmail.com."
    );
  }
}
