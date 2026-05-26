import type { Exchange, ExchangeStatus } from "../../../../packages/shared/src/types";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

const ACTIVE_STATUSES: ExchangeStatus[] = [
  "requested",
  "accepted",
  "mutually_validated",
  "awaiting_shipment",
  "shipped",
  "received",
];

export async function canInitiateExchange(userId: string): Promise<{
  allowed: boolean;
  reason?: string;
}> {
  if (!isSupabaseConfigured || !supabase) {
    return { allowed: true };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("subscription_status, exchanges_this_month, has_active_exchange")
    .eq("id", userId)
    .single();

  if (!profile) return { allowed: false, reason: "Profil introuvable" };
  if (profile.subscription_status !== "active") {
    return { allowed: false, reason: "Abonnement requis (5,90 €/mois)" };
  }
  if (profile.exchanges_this_month >= 10) {
    return { allowed: false, reason: "Limite de 10 échanges/mois atteinte" };
  }
  if (profile.has_active_exchange) {
    return { allowed: false, reason: "Finalisez votre échange en cours d'abord" };
  }
  return { allowed: true };
}

export async function requestExchange(input: {
  initiatorId: string;
  recipientId: string;
  type: "swap" | "don";
  initiatorListingId: string;
  recipientListingId?: string;
}) {
  const check = await canInitiateExchange(input.initiatorId);
  if (!check.allowed) throw new Error(check.reason);

  if (!isSupabaseConfigured || !supabase) {
    return { id: "demo-exchange" } as Exchange;
  }

  const { data, error } = await supabase
    .from("exchanges")
    .insert({
      initiator_id: input.initiatorId,
      recipient_id: input.recipientId,
      type: input.type,
      initiator_listing_id: input.initiatorListingId,
      recipient_listing_id: input.recipientListingId ?? null,
      status: "requested",
    })
    .select("*")
    .single();

  if (error) throw error;

  await supabase
    .from("profiles")
    .update({ has_active_exchange: true })
    .eq("id", input.initiatorId);

  return data as Exchange;
}

export async function validateExchangeMutually(exchangeId: string, userId: string) {
  if (!isSupabaseConfigured || !supabase) return;

  const { data: exchange } = await supabase
    .from("exchanges")
    .select("*")
    .eq("id", exchangeId)
    .single();

  if (!exchange) throw new Error("Échange introuvable");
  if (!["accepted"].includes(exchange.status)) {
    throw new Error("Échange non éligible à la validation");
  }

  const deadline = new Date();
  deadline.setHours(deadline.getHours() + 72);

  const { error } = await supabase
    .from("exchanges")
    .update({
      status: "awaiting_shipment",
      mutually_validated_at: new Date().toISOString(),
      shipment_deadline_at: deadline.toISOString(),
    })
    .eq("id", exchangeId);

  if (error) throw error;

  await supabase.from("exchange_messages").insert({
    exchange_id: exchangeId,
    sender_id: userId,
    body: "✅ Échange validé mutuellement. L'expéditeur a 72h pour envoyer le colis.",
    is_system: true,
  });
}

export async function submitShipment(
  exchangeId: string,
  userId: string,
  input: { trackingNumber?: string; photoUrl?: string }
) {
  if (!isSupabaseConfigured || !supabase) return;

  const { data: exchange } = await supabase
    .from("exchanges")
    .select("*")
    .eq("id", exchangeId)
    .single();

  if (!exchange || exchange.status !== "awaiting_shipment") {
    throw new Error("Envoi non autorisé");
  }
  if (new Date(exchange.shipment_deadline_at) < new Date()) {
    throw new Error("Délai de 72h dépassé — échange annulé");
  }
  if (!input.trackingNumber && !input.photoUrl) {
    throw new Error("Numéro de suivi ou photo requis");
  }

  await supabase
    .from("exchanges")
    .update({
      status: "shipped",
      tracking_number: input.trackingNumber ?? null,
      shipment_photo_url: input.photoUrl ?? null,
      shipped_at: new Date().toISOString(),
    })
    .eq("id", exchangeId);
}

export async function fetchMyExchanges(userId: string): Promise<Exchange[]> {
  if (!isSupabaseConfigured || !supabase) return [];

  const { data, error } = await supabase
    .from("exchanges")
    .select("*")
    .or(`initiator_id.eq.${userId},recipient_id.eq.${userId}`)
    .in("status", ACTIVE_STATUSES)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as Exchange[];
}
