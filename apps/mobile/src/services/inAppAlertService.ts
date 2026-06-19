import type { AppNotification } from "@loopi/shared";
import { fetchListingById, getPhotoPublicUrl } from "./listingService";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import type { InAppAlertPayload } from "../stores/inAppAlertStore";

type ExchangePopupRow = {
  id: string;
  type: "swap" | "don";
  initiator: { display_name: string } | { display_name: string }[] | null;
  initiator_listing: {
    listing_photos: { storage_path: string; sort_order: number }[] | null;
  } | null;
  recipient_listing: {
    listing_photos: { storage_path: string; sort_order: number }[] | null;
  } | null;
};

function firstRelation<T>(value: T | T[] | null | undefined): T | undefined {
  if (!value) return undefined;
  return Array.isArray(value) ? value[0] : value;
}

function listingPhotoUrl(
  listing: ExchangePopupRow["initiator_listing"] | ExchangePopupRow["recipient_listing"]
): string | undefined {
  const photos = listing?.listing_photos ?? [];
  const sorted = [...photos].sort((a, b) => a.sort_order - b.sort_order);
  const path = sorted[0]?.storage_path;
  return path ? getPhotoPublicUrl(path) : undefined;
}

async function fetchExchangePopupPhoto(exchangeId: string): Promise<{
  displayName: string;
  imageUrl?: string;
  listingId?: string;
}> {
  if (!isSupabaseConfigured || !supabase) {
    return { displayName: "Un Loopieur" };
  }

  const { data, error } = await supabase
    .from("exchanges")
    .select(
      `
      id, type,
      initiator:profiles!exchanges_initiator_id_fkey ( display_name ),
      initiator_listing:listings!exchanges_initiator_listing_id_fkey (
        listing_photos ( storage_path, sort_order )
      ),
      recipient_listing:listings!exchanges_recipient_listing_id_fkey (
        id,
        listing_photos ( storage_path, sort_order )
      )
    `
    )
    .eq("id", exchangeId)
    .maybeSingle();

  if (error || !data) {
    return { displayName: "Un Loopieur" };
  }

  const row = data as ExchangePopupRow & {
    recipient_listing: { id: string; listing_photos: { storage_path: string; sort_order: number }[] | null } | null;
  };
  const initiator = firstRelation(row.initiator);
  const listingForPhoto =
    row.type === "don" ? row.recipient_listing : row.initiator_listing ?? row.recipient_listing;

  return {
    displayName: initiator?.display_name ?? "Un Loopieur",
    imageUrl: listingPhotoUrl(listingForPhoto),
    listingId: row.recipient_listing ? (firstRelation(row.recipient_listing) as { id?: string } | undefined)?.id : undefined,
  };
}

export async function buildExchangeRequestAlert(
  notification: AppNotification
): Promise<InAppAlertPayload | null> {
  if (notification.type !== "exchange_requested" || !notification.exchangeId) {
    return null;
  }

  const details = await fetchExchangePopupPhoto(notification.exchangeId);

  return {
    id: `exchange-${notification.id}`,
    kind: "exchange_request",
    emoji: notification.title.includes("don") ? "🎁" : "🔄",
    title: notification.title.includes("don")
      ? "Nouvelle demande de don !"
      : "Nouvelle demande d'échange !",
    body: notification.title.includes("don")
      ? `${details.displayName} souhaite recevoir votre don !`
      : `${details.displayName} veut échanger avec toi !`,
    imageUrl: details.imageUrl,
    primaryLabel: "Voir la demande",
    secondaryLabel: "Plus tard",
    route: `/exchange/${notification.exchangeId}`,
    notificationId: notification.id,
  };
}

export async function buildMatchFoundAlert(
  notification: AppNotification
): Promise<InAppAlertPayload | null> {
  if (notification.type !== "match_found" || !notification.listingId) {
    return null;
  }

  const listing = await fetchListingById(notification.listingId);

  return buildMatchAlert({
    notificationId: notification.id,
    listingId: notification.listingId,
    listingTitle: listing?.title ?? "ce jouet",
    imageUrl: listing?.photos[0],
  });
}

export async function buildMatchAlert(input: {
  notificationId?: string;
  listingId: string;
  listingTitle: string;
  imageUrl?: string;
  otherName?: string;
}): Promise<InAppAlertPayload> {
  return {
    id: input.notificationId ? `match-${input.notificationId}` : `match-${input.listingId}-${Date.now()}`,
    kind: "match",
    emoji: "🎉",
    title: "Nouveau Match trouvé !",
    body: input.otherName
      ? `${input.otherName} aime aussi ton jouet !`
      : `Coup de cœur mutuel sur « ${input.listingTitle} »`,
    imageUrl: input.imageUrl,
    primaryLabel: "Voir le match",
    route: `/listing/${input.listingId}`,
    notificationId: input.notificationId,
  };
}
