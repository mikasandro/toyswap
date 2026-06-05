import type { SupabaseClient } from "@supabase/supabase-js";

const ACTIVE_EXCHANGE_STATUSES = [
  "requested",
  "accepted",
  "mutually_validated",
  "awaiting_shipment",
  "shipped",
  "received",
  "disputed",
] as const;

export async function adminDeleteListing(
  admin: SupabaseClient,
  listingId: string
): Promise<"deleted" | "archived"> {
  const { data: listing, error: fetchError } = await admin
    .from("listings")
    .select(
      `
      id,
      listing_photos ( storage_path )
    `
    )
    .eq("id", listingId)
    .single();

  if (fetchError || !listing) {
    throw new Error("Annonce introuvable.");
  }

  const { count: activeExchanges, error: exchangeError } = await admin
    .from("exchanges")
    .select("id", { count: "exact", head: true })
    .or(`initiator_listing_id.eq.${listingId},recipient_listing_id.eq.${listingId}`)
    .in("status", [...ACTIVE_EXCHANGE_STATUSES]);

  if (exchangeError) {
    throw new Error(exchangeError.message || "Impossible de vérifier les échanges.");
  }

  if ((activeExchanges ?? 0) > 0) {
    throw new Error("Impossible de supprimer : un échange est en cours sur cette annonce.");
  }

  const { count: pastExchanges } = await admin
    .from("exchanges")
    .select("id", { count: "exact", head: true })
    .or(`initiator_listing_id.eq.${listingId},recipient_listing_id.eq.${listingId}`);

  if ((pastExchanges ?? 0) > 0) {
    const { error: archiveError } = await admin
      .from("listings")
      .update({ status: "archived", updated_at: new Date().toISOString() })
      .eq("id", listingId);

    if (archiveError) throw archiveError;
    return "archived";
  }

  const storagePaths = (listing.listing_photos ?? []).map(
    (photo: { storage_path: string }) => photo.storage_path
  );

  if (storagePaths.length > 0) {
    await admin.storage.from("listing-photos").remove(storagePaths);
  }

  await admin.from("listing_photos").delete().eq("listing_id", listingId);
  await admin.from("listings").delete().eq("id", listingId);

  return "deleted";
}
