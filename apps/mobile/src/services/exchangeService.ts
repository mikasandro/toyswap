import type { Exchange, ExchangeMessage, ExchangeStatus, DeliveryMethod } from "@loopi/shared";
import {
  FREE_EXCHANGES_PER_MONTH,
  MAX_EXCHANGE_CANCELLATIONS,
  POINTS,
  SHIPMENT_DEADLINE_HOURS,
  SUBSCRIPTION_NAME,
  SUBSCRIPTION_PRICE_EUR,
  SUSPENSION_DAYS,
  formatPriceEur,
  BUNDLE_MAX_ITEMS,
  getServiceFeeEurForExchange,
  getServiceFeeEurForProfile,
  isAccountSuspended,
  isPremiumSubscription,
  canConfirmReceiptForUser,
  canDonShipperProceed,
  hasUserPaidServiceFee,
  deliveryMethodLabel,
  isHandDelivery,
  assertDeliveryMethod,
  DEFAULT_DELIVERY_METHOD,
  donAcceptanceSystemMessage,
  donShipperNotificationBody,
  validateTrackingNumber,
} from "@loopi/shared";
import { isServiceFeeBypassedForTesting } from "./stripeService";
import { canSubmitShipmentTracking } from "../utils/exchangeRoles";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { sendExchangeNotification } from "./notificationService";
import {
  cancelShipmentDeadlineReminders,
  scheduleShipmentDeadlineReminders,
} from "./pushService";

const ACTIVE_STATUSES: ExchangeStatus[] = [
  "requested",
  "accepted",
  "mutually_validated",
  "awaiting_shipment",
  "shipped",
  "received",
];

const LOCKED_STATUSES: ExchangeStatus[] = [
  "accepted",
  "mutually_validated",
  "awaiting_shipment",
  "shipped",
  "received",
];

const PRE_SHIPMENT_STATUSES: ExchangeStatus[] = [
  "requested",
  "accepted",
  "mutually_validated",
  "awaiting_shipment",
];

export type ListingExchangeState = {
  pendingIncomingCount: number;
  pendingOutgoingCount: number;
  isLocked: boolean;
  activeExchangeId?: string;
};

type ExchangeRow = {
  id: string;
  type: "swap" | "don";
  status: ExchangeStatus;
  initiator_id: string;
  recipient_id: string;
  initiator_listing_id: string | null;
  recipient_listing_id: string | null;
  shipment_deadline_at: string | null;
  tracking_number: string | null;
  service_fee_paid_at: string | null;
  initiator_service_fee_paid_at: string | null;
  recipient_service_fee_paid_at: string | null;
  initiator_tracking_number: string | null;
  recipient_tracking_number: string | null;
  initiator_shipped_at: string | null;
  recipient_shipped_at: string | null;
  initiator_received_at: string | null;
  recipient_received_at: string | null;
  created_at: string;
  initiator_confirmed_at: string | null;
  recipient_confirmed_at: string | null;
  bundle_item_count?: number | null;
  bundle_listing_ids?: string[] | null;
  delivery_method?: DeliveryMethod | null;
  initiator_listing?: { title: string } | { title: string }[] | null;
  recipient_listing?: { title: string } | { title: string }[] | null;
};

function firstRelation<T>(value: T | T[] | null | undefined): T | undefined {
  if (!value) return undefined;
  return Array.isArray(value) ? value[0] : value;
}

function mapExchange(row: ExchangeRow, viewerId?: string): Exchange {
  const initiatorListing = firstRelation(row.initiator_listing);
  const recipientListing = firstRelation(row.recipient_listing);
  const otherPartyName =
    viewerId === row.initiator_id
      ? undefined
      : viewerId === row.recipient_id
        ? undefined
        : undefined;

  return {
    id: row.id,
    type: row.type,
    status: row.status,
    initiatorId: row.initiator_id,
    recipientId: row.recipient_id,
    initiatorListingId: row.initiator_listing_id ?? undefined,
    recipientListingId: row.recipient_listing_id ?? undefined,
    shipmentDeadlineAt: row.shipment_deadline_at ?? undefined,
    trackingNumber: row.tracking_number ?? undefined,
    initiatorTrackingNumber: row.initiator_tracking_number ?? undefined,
    recipientTrackingNumber: row.recipient_tracking_number ?? undefined,
    initiatorShippedAt: row.initiator_shipped_at ?? undefined,
    recipientShippedAt: row.recipient_shipped_at ?? undefined,
    initiatorReceivedAt: row.initiator_received_at ?? undefined,
    recipientReceivedAt: row.recipient_received_at ?? undefined,
    createdAt: row.created_at,
    initiatorConfirmedAt: row.initiator_confirmed_at ?? undefined,
    recipientConfirmedAt: row.recipient_confirmed_at ?? undefined,
    initiatorListingTitle: initiatorListing?.title,
    recipientListingTitle: recipientListing?.title,
    bundleItemCount: row.bundle_item_count ?? 1,
    bundleListingIds: row.bundle_listing_ids ?? undefined,
    deliveryMethod: row.delivery_method ?? DEFAULT_DELIVERY_METHOD,
    serviceFeePaidAt: row.service_fee_paid_at ?? undefined,
    initiatorServiceFeePaidAt: row.initiator_service_fee_paid_at ?? undefined,
    recipientServiceFeePaidAt: row.recipient_service_fee_paid_at ?? undefined,
    otherPartyName,
  };
}

function mapMessage(row: {
  id: string;
  exchange_id: string;
  sender_id: string;
  body: string;
  is_system: boolean;
  created_at: string;
}): ExchangeMessage {
  return {
    id: row.id,
    exchangeId: row.exchange_id,
    senderId: row.sender_id,
    body: row.body,
    isSystem: row.is_system,
    createdAt: row.created_at,
  };
}

const EXCHANGE_SELECT = `
  id, type, status, initiator_id, recipient_id,
  initiator_listing_id, recipient_listing_id,
  shipment_deadline_at, tracking_number, service_fee_paid_at,
  initiator_service_fee_paid_at, recipient_service_fee_paid_at,
  initiator_tracking_number, recipient_tracking_number,
  initiator_shipped_at, recipient_shipped_at,
  initiator_received_at, recipient_received_at,
  created_at, initiator_confirmed_at, recipient_confirmed_at,
  bundle_item_count, bundle_listing_ids, delivery_method,
  initiator_listing:listings!exchanges_initiator_listing_id_fkey ( title ),
  recipient_listing:listings!exchanges_recipient_listing_id_fkey ( title )
`;

async function insertSystemMessage(exchangeId: string, senderId: string, body: string) {
  if (!supabase) return;
  await supabase.from("exchange_messages").insert({
    exchange_id: exchangeId,
    sender_id: senderId,
    body,
    is_system: true,
  });
}

async function setActiveExchange(userId: string, active: boolean) {
  if (!supabase) return;
  await supabase.from("profiles").update({ has_active_exchange: active }).eq("id", userId);
}

async function userHasLockedExchange(userId: string): Promise<boolean> {
  if (!supabase) return false;

  const { count, error } = await supabase
    .from("exchanges")
    .select("id", { count: "exact", head: true })
    .or(`initiator_id.eq.${userId},recipient_id.eq.${userId}`)
    .in("status", LOCKED_STATUSES);

  if (error) return false;
  return (count ?? 0) > 0;
}

async function listingHasLockedExchange(listingId: string): Promise<boolean> {
  if (!supabase) return false;

  const { count, error } = await supabase
    .from("exchanges")
    .select("id", { count: "exact", head: true })
    .or(`initiator_listing_id.eq.${listingId},recipient_listing_id.eq.${listingId}`)
    .in("status", LOCKED_STATUSES);

  if (error) return false;
  return (count ?? 0) > 0;
}

export async function fetchListingExchangeState(
  listingId: string
): Promise<ListingExchangeState> {
  if (!isSupabaseConfigured || !supabase) {
    return { pendingIncomingCount: 0, pendingOutgoingCount: 0, isLocked: false };
  }

  const [{ count: pendingIncoming }, { count: pendingOutgoing }, { data: lockedExchange }] =
    await Promise.all([
      supabase
        .from("exchanges")
        .select("id", { count: "exact", head: true })
        .eq("recipient_listing_id", listingId)
        .eq("status", "requested"),
      supabase
        .from("exchanges")
        .select("id", { count: "exact", head: true })
        .eq("initiator_listing_id", listingId)
        .eq("status", "requested"),
      supabase
        .from("exchanges")
        .select("id")
        .or(`initiator_listing_id.eq.${listingId},recipient_listing_id.eq.${listingId}`)
        .in("status", LOCKED_STATUSES)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

  const { data: listing } = await supabase
    .from("listings")
    .select("status")
    .eq("id", listingId)
    .maybeSingle();

  const isLocked = listing?.status === "exchanged" || !!lockedExchange;

  return {
    pendingIncomingCount: pendingIncoming ?? 0,
    pendingOutgoingCount: pendingOutgoing ?? 0,
    isLocked,
    activeExchangeId: lockedExchange?.id,
  };
}

export async function countCompletedExchanges(userId: string): Promise<number> {
  if (!isSupabaseConfigured || !supabase) return 0;

  const { count, error } = await supabase
    .from("exchanges")
    .select("id", { count: "exact", head: true })
    .or(`initiator_id.eq.${userId},recipient_id.eq.${userId}`)
    .eq("status", "completed");

  if (error) return 0;
  return count ?? 0;
}

export async function canInitiateExchange(
  userId: string,
  initiatorListingId?: string,
  options?: { type?: "swap" | "don" }
): Promise<{
  allowed: boolean;
  reason?: string;
}> {
  if (!isSupabaseConfigured || !supabase) {
    return { allowed: false, reason: "Supabase non configuré." };
  }

  await supabase.rpc("ensure_my_monthly_quota_reset");

  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "subscription_status, premium_grace_until, referral_premium_until, leaderboard_premium_until, exchanges_this_month, suspended_until, failed_shipments_streak"
    )
    .eq("id", userId)
    .single();

  if (!profile) return { allowed: false, reason: "Profil introuvable" };

  if (isAccountSuspended(profile.suspended_until ?? undefined)) {
    const until = new Date(profile.suspended_until as string).toLocaleDateString("fr-FR");
    return {
      allowed: false,
      reason: `Compte suspendu jusqu'au ${until} (${SUSPENSION_DAYS} jours après 3 envois manqués).`,
    };
  }

  const isPremium = isPremiumSubscription(
    profile.subscription_status,
    profile.premium_grace_until,
    profile.referral_premium_until,
    profile.leaderboard_premium_until
  );
  if (
    options?.type !== "don" &&
    !isPremium &&
    profile.exchanges_this_month >= FREE_EXCHANGES_PER_MONTH
  ) {
    return {
      allowed: false,
      reason: `Limite de ${FREE_EXCHANGES_PER_MONTH} échanges gratuits ce mois atteinte. Passez à ${SUBSCRIPTION_NAME} (${formatPriceEur(SUBSCRIPTION_PRICE_EUR)}/mois) pour des échanges illimités.`,
    };
  }

  if (initiatorListingId) {
    const { data: listing } = await supabase
      .from("listings")
      .select("status, owner_id")
      .eq("id", initiatorListingId)
      .maybeSingle();

    if (!listing || listing.owner_id !== userId) {
      return { allowed: false, reason: "Annonce introuvable." };
    }
    if (listing.status !== "published") {
      return { allowed: false, reason: "Ce jouet n'est plus disponible pour un échange." };
    }
    if (await listingHasLockedExchange(initiatorListingId)) {
      return {
        allowed: false,
        reason: "Une demande a déjà été acceptée pour ce jouet.",
      };
    }
  }

  return { allowed: true };
}

export async function requestExchange(input: {
  initiatorId: string;
  recipientId: string;
  type: "swap" | "don";
  initiatorListingId?: string;
  recipientListingId: string;
  bundleListingIds?: string[];
  initialMessage?: string;
  deliveryMethod?: DeliveryMethod;
}) {
  if (input.type === "swap" && !input.initiatorListingId) {
    throw new Error("Sélectionnez l'annonce que vous proposez en échange.");
  }

  const check = await canInitiateExchange(
    input.initiatorId,
    input.type === "swap" ? input.initiatorListingId : undefined,
    { type: input.type }
  );
  if (!check.allowed) throw new Error(check.reason);

  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase non configuré.");
  }

  if (input.initiatorId === input.recipientId) {
    throw new Error("Vous ne pouvez pas échanger avec vous-même.");
  }

  if (input.type === "swap" && input.initiatorListingId) {
    const { data: initiatorListing } = await supabase
      .from("listings")
      .select("status, owner_id")
      .eq("id", input.initiatorListingId)
      .single();

    if (!initiatorListing || initiatorListing.owner_id !== input.initiatorId) {
      throw new Error("Votre annonce est introuvable.");
    }
    if (initiatorListing.status !== "published") {
      throw new Error("Ce jouet n'est plus disponible pour un échange.");
    }
  }

  const { data: recipientListing } = await supabase
    .from("listings")
    .select("status, owner_id")
    .eq("id", input.recipientListingId)
    .single();

  if (!recipientListing || recipientListing.owner_id !== input.recipientId) {
    throw new Error("Annonce cible introuvable.");
  }
  if (recipientListing.status !== "published") {
    throw new Error("Cette annonce n'est plus disponible.");
  }
  let duplicateQuery = supabase
    .from("exchanges")
    .select("id", { count: "exact", head: true })
    .eq("initiator_id", input.initiatorId)
    .eq("recipient_id", input.recipientId)
    .eq("recipient_listing_id", input.recipientListingId)
    .eq("type", input.type)
    .eq("status", "requested");

  if (input.type === "swap" && input.initiatorListingId) {
    duplicateQuery = duplicateQuery.eq("initiator_listing_id", input.initiatorListingId);
  }

  const { count: duplicateCount } = await duplicateQuery;

  if ((duplicateCount ?? 0) > 0) {
    throw new Error("Vous avez déjà une demande en cours pour cette annonce.");
  }

  const bundleIds = [
    input.recipientListingId,
    ...(input.bundleListingIds ?? []).filter((id) => id !== input.recipientListingId),
  ];
  const uniqueBundleIds = [...new Set(bundleIds)];
  if (uniqueBundleIds.length > BUNDLE_MAX_ITEMS) {
    throw new Error(`Maximum ${BUNDLE_MAX_ITEMS} jouets par lot (même vendeur).`);
  }

  if (uniqueBundleIds.length > 1) {
    const { data: bundleListings, error: bundleError } = await supabase
      .from("listings")
      .select("id, owner_id, status")
      .in("id", uniqueBundleIds);

    if (bundleError) throw bundleError;
    if ((bundleListings ?? []).length !== uniqueBundleIds.length) {
      throw new Error("Certaines annonces du lot sont introuvables.");
    }
    const sameOwner = bundleListings?.every((row) => row.owner_id === input.recipientId);
    if (!sameOwner) {
      throw new Error("Un lot ne peut contenir que des jouets du même vendeur.");
    }
    const allPublished = bundleListings?.every((row) => row.status === "published");
    if (!allPublished) {
      throw new Error("Toutes les annonces du lot doivent être publiées.");
    }
  }

  const deliveryMethod = input.deliveryMethod ?? DEFAULT_DELIVERY_METHOD;

  const insertRow: Record<string, unknown> = {
    initiator_id: input.initiatorId,
    recipient_id: input.recipientId,
    type: input.type,
    recipient_listing_id: input.recipientListingId,
    bundle_item_count: uniqueBundleIds.length,
    bundle_listing_ids: uniqueBundleIds,
    delivery_method: deliveryMethod,
    status: "requested",
  };
  if (input.initiatorListingId) {
    insertRow.initiator_listing_id = input.initiatorListingId;
  }

  const { data, error } = await supabase
    .from("exchanges")
    .insert(insertRow)
    .select(EXCHANGE_SELECT)
    .single();

  if (error) {
    throw new Error(error.message || "Erreur lors de la création de la demande.");
  }

  await insertSystemMessage(
    data.id,
    input.initiatorId,
    input.type === "don"
      ? `🎁 Nouvelle demande de don envoyée · ${deliveryMethodLabel(deliveryMethod)}`
      : `🔄 Nouvelle proposition d'échange · ${deliveryMethodLabel(deliveryMethod)}`
  );

  if (input.initialMessage?.trim()) {
    await supabase.from("exchange_messages").insert({
      exchange_id: data.id,
      sender_id: input.initiatorId,
      body: input.initialMessage.trim(),
    });
  }

  const { data: initiatorProfile } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", input.initiatorId)
    .single();

  await sendExchangeNotification({
    targetUserId: input.recipientId,
    exchangeId: data.id,
    title: input.type === "don" ? "Nouvelle demande de don" : "Nouvelle demande d'échange",
    body:
      input.type === "don"
        ? `${initiatorProfile?.display_name ?? "Un parent"} souhaite recevoir votre don.`
        : `${initiatorProfile?.display_name ?? "Un parent"} souhaite échanger avec vous.`,
    type: "exchange_requested",
  });

  return mapExchange(data as ExchangeRow, input.initiatorId);
}

export async function acceptExchange(exchangeId: string, userId: string) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase non configuré.");
  }

  const { data: exchange, error: fetchError } = await supabase
    .from("exchanges")
    .select("*")
    .eq("id", exchangeId)
    .single();

  if (fetchError || !exchange) throw new Error("Échange introuvable");
  if (exchange.recipient_id !== userId) throw new Error("Seul le destinataire peut accepter");
  if (exchange.status !== "requested") throw new Error("Cette demande n'est plus en attente");

  const { data: recipientProfile } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", userId)
    .single();

  if (exchange.type === "don") {
    const now = new Date().toISOString();
    const deadline = new Date();
    deadline.setHours(deadline.getHours() + SHIPMENT_DEADLINE_HOURS);

    const { data, error } = await supabase
      .from("exchanges")
      .update({
        status: "awaiting_shipment",
        initiator_confirmed_at: now,
        recipient_confirmed_at: now,
        mutually_validated_at: now,
        shipment_deadline_at: deadline.toISOString(),
      })
      .eq("id", exchangeId)
      .select(EXCHANGE_SELECT)
      .single();

    if (error) throw error;

    await insertSystemMessage(
      exchangeId,
      userId,
      donAcceptanceSystemMessage(
        assertDeliveryMethod(exchange.delivery_method),
        SHIPMENT_DEADLINE_HOURS
      )
    );
    await scheduleShipmentDeadlineReminders(exchangeId, deadline);
    await sendExchangeNotification({
      targetUserId: exchange.initiator_id,
      exchangeId,
      title: "Don accepté",
      body: `${recipientProfile?.display_name ?? "Le donateur"} a accepté — réglez les frais d'envoi.`,
      type: "exchange_awaiting_shipment",
    });
    await sendExchangeNotification({
      targetUserId: exchange.recipient_id,
      exchangeId,
      title: exchange.delivery_method === "hand_delivery" ? "Remise du don" : "Expédition du don",
      body: donShipperNotificationBody(exchange.delivery_method),
      type: "exchange_awaiting_shipment",
    });

    return mapExchange(data as ExchangeRow, userId);
  }

  const { data, error } = await supabase
    .from("exchanges")
    .update({ status: "accepted" })
    .eq("id", exchangeId)
    .select(EXCHANGE_SELECT)
    .single();

  if (error) throw error;

  await insertSystemMessage(exchangeId, userId, "✅ Demande acceptée. Validez mutuellement pour continuer.");

  await sendExchangeNotification({
    targetUserId: exchange.initiator_id,
    exchangeId,
    title: "Demande acceptée",
    body: `${recipientProfile?.display_name ?? "Le destinataire"} a accepté votre demande.`,
    type: "exchange_accepted",
  });

  return mapExchange(data as ExchangeRow, userId);
}

export async function rejectExchange(exchangeId: string, userId: string, reason?: string) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase non configuré.");
  }

  const { data: exchange } = await supabase
    .from("exchanges")
    .select("*")
    .eq("id", exchangeId)
    .single();

  if (!exchange) throw new Error("Échange introuvable");
  if (exchange.recipient_id !== userId) {
    throw new Error("Seul le destinataire peut refuser une demande en attente.");
  }
  if (exchange.status !== "requested") {
    throw new Error("Utilisez « Annuler l'échange » pour les demandes déjà acceptées.");
  }

  const { error } = await supabase
    .from("exchanges")
    .update({
      status: "cancelled",
      cancelled_at: new Date().toISOString(),
      cancellation_reason: reason ?? "Demande refusée",
    })
    .eq("id", exchangeId);

  if (error) throw error;

  await cancelShipmentDeadlineReminders(exchangeId);

  const stillLockedInitiator = await userHasLockedExchange(exchange.initiator_id);
  const stillLockedRecipient = await userHasLockedExchange(exchange.recipient_id);
  if (!stillLockedInitiator) {
    await setActiveExchange(exchange.initiator_id, false);
  }
  if (!stillLockedRecipient) {
    await setActiveExchange(exchange.recipient_id, false);
  }

  await insertSystemMessage(
    exchangeId,
    userId,
    reason ? `❌ Demande refusée : ${reason}` : "❌ Demande refusée."
  );
}

export async function cancelExchange(exchangeId: string, userId: string, reason?: string) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase non configuré.");
  }

  const { data: exchange } = await supabase
    .from("exchanges")
    .select("*")
    .eq("id", exchangeId)
    .single();

  if (!exchange) throw new Error("Échange introuvable");
  if (exchange.initiator_id !== userId && exchange.recipient_id !== userId) {
    throw new Error("Action non autorisée");
  }
  if (["completed", "cancelled"].includes(exchange.status)) {
    throw new Error("Échange déjà terminé");
  }
  if (!PRE_SHIPMENT_STATUSES.includes(exchange.status)) {
    throw new Error("Annulation impossible : le colis a déjà été expédié.");
  }
  if (exchange.status === "requested" && exchange.initiator_id !== userId) {
    throw new Error("Seul l'initiateur peut annuler une demande en attente.");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("cancellation_count")
    .eq("id", userId)
    .single();

  if (profileError) throw profileError;

  const cancellationCount = profile?.cancellation_count ?? 0;
  if (cancellationCount >= MAX_EXCHANGE_CANCELLATIONS) {
    throw new Error(
      `Limite atteinte : vous avez déjà utilisé vos ${MAX_EXCHANGE_CANCELLATIONS} annulations.`
    );
  }

  const { error } = await supabase
    .from("exchanges")
    .update({
      status: "cancelled",
      cancelled_at: new Date().toISOString(),
      cancelled_by: userId,
      cancellation_reason: reason ?? "Annulé par un participant",
    })
    .eq("id", exchangeId);

  if (error) throw error;

  const { error: countError } = await supabase
    .from("profiles")
    .update({ cancellation_count: cancellationCount + 1 })
    .eq("id", userId);

  if (countError) throw countError;

  await cancelShipmentDeadlineReminders(exchangeId);

  const stillLockedInitiator = await userHasLockedExchange(exchange.initiator_id);
  const stillLockedRecipient = await userHasLockedExchange(exchange.recipient_id);
  if (!stillLockedInitiator) {
    await setActiveExchange(exchange.initiator_id, false);
  }
  if (!stillLockedRecipient) {
    await setActiveExchange(exchange.recipient_id, false);
  }

  const otherUserId =
    userId === exchange.initiator_id ? exchange.recipient_id : exchange.initiator_id;

  await insertSystemMessage(
    exchangeId,
    userId,
    reason ? `❌ Échange annulé : ${reason}` : "❌ Échange annulé par un participant."
  );

  await sendExchangeNotification({
    targetUserId: otherUserId,
    exchangeId,
    title: "Échange annulé",
    body: "L'autre participant a annulé l'échange avant l'expédition.",
    type: "exchange_cancelled",
  });
}

export async function confirmExchangeValidation(exchangeId: string, userId: string) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase non configuré.");
  }

  const { data: exchange } = await supabase
    .from("exchanges")
    .select("*")
    .eq("id", exchangeId)
    .single();

  if (!exchange) throw new Error("Échange introuvable");
  if (exchange.status !== "accepted") {
    throw new Error("L'échange doit être accepté avant validation");
  }
  if (userId !== exchange.initiator_id && userId !== exchange.recipient_id) {
    throw new Error("Action non autorisée");
  }

  const updates: Record<string, string> = {};
  if (userId === exchange.initiator_id && !exchange.initiator_confirmed_at) {
    updates.initiator_confirmed_at = new Date().toISOString();
  }
  if (userId === exchange.recipient_id && !exchange.recipient_confirmed_at) {
    updates.recipient_confirmed_at = new Date().toISOString();
  }

  if (Object.keys(updates).length === 0) {
    throw new Error("Vous avez déjà validé cet échange");
  }

  const initiatorConfirmed =
    updates.initiator_confirmed_at ?? exchange.initiator_confirmed_at;
  const recipientConfirmed =
    updates.recipient_confirmed_at ?? exchange.recipient_confirmed_at;

  if (initiatorConfirmed && recipientConfirmed) {
    const deadline = new Date();
    deadline.setHours(deadline.getHours() + SHIPMENT_DEADLINE_HOURS);
    updates.status = "awaiting_shipment";
    updates.mutually_validated_at = new Date().toISOString();
    updates.shipment_deadline_at = deadline.toISOString();
  }

  const { data, error } = await supabase
    .from("exchanges")
    .update(updates)
    .eq("id", exchangeId)
    .select(EXCHANGE_SELECT)
    .single();

  if (error) throw error;

  const { data: actorProfile } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", userId)
    .single();
  const actorName = actorProfile?.display_name ?? "Votre correspondant";

  if (updates.status === "awaiting_shipment") {
    await insertSystemMessage(
      exchangeId,
      userId,
      `✅ Échange validé mutuellement. Expédition sous ${SHIPMENT_DEADLINE_HOURS}h.`
    );
    const deadline = new Date(updates.shipment_deadline_at as string);
    await scheduleShipmentDeadlineReminders(exchangeId, deadline);
    if (exchange.type === "don") {
      await sendExchangeNotification({
        targetUserId: exchange.initiator_id,
        exchangeId,
        title: "Régler les frais d'envoi",
        body: "En tant que receveur du don, réglez les frais de port et de service.",
        type: "exchange_awaiting_shipment",
      });
      await sendExchangeNotification({
        targetUserId: exchange.recipient_id,
        exchangeId,
        title: "Expédition du don",
        body: "Après paiement du receveur, expédiez le colis sous 72h.",
        type: "exchange_awaiting_shipment",
      });
    } else {
      await sendExchangeNotification({
        targetUserId: exchange.initiator_id,
        exchangeId,
        title: "Expédition sous 72h",
        body: "Validez l'envoi de votre colis avant la deadline.",
        type: "exchange_awaiting_shipment",
      });
      await sendExchangeNotification({
        targetUserId: exchange.recipient_id,
        exchangeId,
        title: "Expédition sous 72h",
        body: "Validez l'envoi de votre colis avant la deadline.",
        type: "exchange_awaiting_shipment",
      });
    }
  } else {
    await insertSystemMessage(exchangeId, userId, "👍 Votre validation a été enregistrée.");
    const otherUserId =
      userId === exchange.initiator_id ? exchange.recipient_id : exchange.initiator_id;
    await sendExchangeNotification({
      targetUserId: otherUserId,
      exchangeId,
      title: "Validation en attente",
      body: `${actorName} a validé — à votre tour !`,
      type: "exchange_validation_pending",
    });
  }

  return mapExchange(data as ExchangeRow, userId);
}

export async function validateExchangeMutually(exchangeId: string, userId: string) {
  return confirmExchangeValidation(exchangeId, userId);
}

export async function submitShipment(
  exchangeId: string,
  userId: string,
  input: { trackingNumber?: string; photoUrl?: string }
) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase non configuré.");
  }

  const { data: exchange } = await supabase
    .from("exchanges")
    .select("*")
    .eq("id", exchangeId)
    .single();

  if (!exchange || exchange.status !== "awaiting_shipment") {
    throw new Error("Envoi non autorisé");
  }
  if (exchange.shipment_deadline_at && new Date(exchange.shipment_deadline_at) < new Date()) {
    throw new Error("Délai de 72h dépassé — échange annulé");
  }
  if (!canSubmitShipmentTracking(
    {
      type: exchange.type,
      initiatorId: exchange.initiator_id,
      recipientId: exchange.recipient_id,
    },
    userId
  )) {
    throw new Error("Vous n'êtes pas autorisé à confirmer cet envoi.");
  }

  const mapped = mapExchange(exchange as ExchangeRow, userId);
  const isDonShipper =
    exchange.type === "don" && userId === exchange.recipient_id;
  const userPaidFee = isDonShipper
    ? canDonShipperProceed(mapped) || isServiceFeeBypassedForTesting
    : hasUserPaidServiceFee(mapped, userId) || isServiceFeeBypassedForTesting;

  if (!userPaidFee) {
    const { data: payerProfile } = await supabase
      .from("profiles")
      .select(
        "subscription_status, premium_grace_until, referral_premium_until, leaderboard_premium_until"
      )
      .eq("id", isDonShipper ? exchange.initiator_id : userId)
      .single();
    const bundleCount = exchange.bundle_item_count ?? 1;
    const serviceFee = getServiceFeeEurForProfile(bundleCount, payerProfile);
    const feeHint =
      exchange.type === "don"
        ? "Le receveur doit régler les frais avant l'expédition."
        : "Réglez vos frais de service avant d'expédier votre colis.";
    throw new Error(`Frais non réglés (${formatPriceEur(serviceFee)}). ${feeHint}`);
  }

  const deliveryMethod = assertDeliveryMethod(exchange.delivery_method);
  const handDelivery = isHandDelivery(deliveryMethod);
  const tracking = input.trackingNumber?.trim() ?? null;

  if (!handDelivery && tracking) {
    const validation = validateTrackingNumber(deliveryMethod, tracking);
    if (!validation.valid) {
      throw new Error(validation.error ?? "Numéro de suivi invalide.");
    }
  }

  if (!handDelivery && !tracking && !input.photoUrl) {
    throw new Error("Numéro de suivi ou photo requis");
  }

  const now = new Date().toISOString();
  const isInitiator = userId === exchange.initiator_id;
  const updates: Record<string, string | null> = { updated_at: now };

  if (exchange.type === "don") {
    updates.recipient_tracking_number = tracking;
    updates.recipient_shipped_at = now;
    updates.tracking_number = tracking;
    updates.shipped_at = now;
    updates.status = "shipped";
  } else if (isInitiator) {
    updates.initiator_tracking_number = tracking;
    updates.initiator_shipped_at = now;
  } else {
    updates.recipient_tracking_number = tracking;
    updates.recipient_shipped_at = now;
  }

  if (exchange.type === "swap") {
    const initiatorShipped = isInitiator || !!exchange.initiator_shipped_at;
    const recipientShipped = !isInitiator || !!exchange.recipient_shipped_at;
    if (initiatorShipped && recipientShipped) {
      updates.status = "shipped";
      updates.shipped_at = now;
    }
  }

  const { error } = await supabase.from("exchanges").update(updates).eq("id", exchangeId);
  if (error) throw error;

  const bothShipped =
    exchange.type === "don" ||
    (isInitiator
      ? !!exchange.recipient_shipped_at
      : !!exchange.initiator_shipped_at);

  if (bothShipped) {
    await cancelShipmentDeadlineReminders(exchangeId);
  }

  await insertSystemMessage(
    exchangeId,
    userId,
    handDelivery
      ? "🤝 Remise en main propre confirmée."
      : tracking
        ? `📦 Colis expédié (${deliveryMethodLabel(deliveryMethod)}) — suivi : ${tracking}`
        : "📦 Colis expédié (photo de preuve ajoutée)."
  );

  const otherUserId =
    userId === exchange.initiator_id ? exchange.recipient_id : exchange.initiator_id;

  await sendExchangeNotification({
    targetUserId: otherUserId,
    exchangeId,
    title: bothShipped && exchange.type === "swap" ? "Les deux colis sont expédiés" : "Colis expédié",
    body:
      exchange.type === "swap" && !bothShipped
        ? "Votre correspondant attend encore votre envoi."
        : `Confirmez la réception dès réception du colis (+${POINTS.EXCHANGE_RECEIVED} pts).`,
    type: "exchange_shipped",
  });
}

export async function confirmReceipt(exchangeId: string, userId: string) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase non configuré.");
  }

  const { data: exchange } = await supabase
    .from("exchanges")
    .select("*")
    .eq("id", exchangeId)
    .single();

  if (!exchange) throw new Error("Échange introuvable");

  const mapped = mapExchange(exchange as ExchangeRow, userId);
  if (!canConfirmReceiptForUser(mapped, userId)) {
    throw new Error("Vous ne pouvez pas encore confirmer la réception");
  }
  if (
    mapped.status !== "shipped" &&
    mapped.status !== "received" &&
    mapped.status !== "awaiting_shipment"
  ) {
    throw new Error("L'échange doit être expédié avant confirmation");
  }

  const now = new Date().toISOString();
  const isInitiator = userId === exchange.initiator_id;
  const updates: Record<string, string> = { updated_at: now };

  if (exchange.type === "don" || isInitiator) {
    updates.initiator_received_at = now;
  } else {
    updates.recipient_received_at = now;
  }

  const initiatorReceived = exchange.type === "don" || isInitiator
    ? now
    : exchange.initiator_received_at;
  const recipientReceived = exchange.type === "don"
    ? exchange.recipient_received_at
    : isInitiator
      ? exchange.recipient_received_at
      : now;

  if (exchange.type === "don") {
    updates.status = "completed";
    updates.received_at = exchange.received_at ?? now;
    updates.completed_at = now;
  } else if (initiatorReceived && recipientReceived) {
    updates.status = "completed";
    updates.received_at = exchange.received_at ?? now;
    updates.completed_at = now;
  } else {
    updates.status = "received";
    updates.received_at = exchange.received_at ?? now;
  }

  const { data, error } = await supabase
    .from("exchanges")
    .update(updates)
    .eq("id", exchangeId)
    .select(EXCHANGE_SELECT)
    .single();

  if (error) throw error;

  await cancelShipmentDeadlineReminders(exchangeId);

  await insertSystemMessage(
    exchangeId,
    userId,
    `🎉 Réception confirmée — +${POINTS.EXCHANGE_RECEIVED} pts crédités !`
  );

  return mapExchange(data as ExchangeRow, userId);
}

export async function fetchExchangeById(
  exchangeId: string,
  viewerId: string
): Promise<Exchange | null> {
  if (!isSupabaseConfigured || !supabase) return null;

  const { data, error } = await supabase
    .from("exchanges")
    .select(EXCHANGE_SELECT)
    .eq("id", exchangeId)
    .single();

  if (error || !data) return null;
  return mapExchange(data as ExchangeRow, viewerId);
}

export async function fetchMyExchanges(userId: string): Promise<Exchange[]> {
  if (!isSupabaseConfigured || !supabase) return [];

  const { data, error } = await supabase
    .from("exchanges")
    .select(EXCHANGE_SELECT)
    .or(`initiator_id.eq.${userId},recipient_id.eq.${userId}`)
    .in("status", ACTIVE_STATUSES)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []).map((row) => mapExchange(row as ExchangeRow, userId));
}

export async function fetchExchangeMessages(exchangeId: string): Promise<ExchangeMessage[]> {
  if (!isSupabaseConfigured || !supabase) return [];

  const { data, error } = await supabase
    .from("exchange_messages")
    .select("id, exchange_id, sender_id, body, is_system, created_at")
    .eq("exchange_id", exchangeId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  return (data ?? []).map(mapMessage);
}

export async function sendExchangeMessage(
  exchangeId: string,
  senderId: string,
  body: string
) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase non configuré.");
  }

  const trimmed = body.trim();
  if (trimmed.length < 1 || trimmed.length > 2000) {
    throw new Error("Message invalide (1–2000 caractères).");
  }

  const { data, error } = await supabase
    .from("exchange_messages")
    .insert({
      exchange_id: exchangeId,
      sender_id: senderId,
      body: trimmed,
    })
    .select("id, exchange_id, sender_id, body, is_system, created_at")
    .single();

  if (error) throw error;
  return mapMessage(data);
}

export function subscribeToExchangeMessages(
  exchangeId: string,
  onMessage: (message: ExchangeMessage) => void
) {
  if (!supabase) return () => {};

  const client = supabase;
  const channel = client
    .channel(`exchange-messages:${exchangeId}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "exchange_messages",
        filter: `exchange_id=eq.${exchangeId}`,
      },
      (payload) => {
        onMessage(mapMessage(payload.new as Parameters<typeof mapMessage>[0]));
      }
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}
