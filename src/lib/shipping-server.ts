import type { SupabaseClient } from "@supabase/supabase-js";
import {
  assertDeliveryMethod,
  DEFAULT_TOY_WEIGHT_G,
  isHandDelivery,
  type DeliveryMethod,
} from "../../packages/shared/src/delivery";
import {
  hasDonReceiverPaidFees,
  hasUserPaidServiceFee,
} from "../../packages/shared/src/exchange-participants";
import type { CarrierAddress, CreateLabelRequest, ShippingQuoteRequest } from "./carrier";
import { createShippingLabel, fetchShippingQuote } from "./carrier";

export type ShippingAddressRow = {
  id: string;
  user_id: string;
  full_name: string;
  phone: string;
  email: string | null;
  address_line1: string;
  address_line2: string | null;
  postal_code: string;
  city: string;
  country_code: string;
  is_default: boolean;
};

export type ExchangeShipmentRow = {
  id: string;
  exchange_id: string;
  user_id: string;
  role: string;
  carrier: DeliveryMethod;
  status: string;
  tracking_number: string | null;
  label_pdf_path: string | null;
  label_external_id: string | null;
  weight_g: number;
  shipping_cost_cents: number | null;
  shipping_quote_id: string | null;
};

export function mapAddressRow(row: ShippingAddressRow) {
  return {
    id: row.id,
    userId: row.user_id,
    fullName: row.full_name,
    phone: row.phone,
    email: row.email ?? undefined,
    addressLine1: row.address_line1,
    addressLine2: row.address_line2 ?? undefined,
    postalCode: row.postal_code,
    city: row.city,
    countryCode: row.country_code,
    isDefault: row.is_default,
    createdAt: "",
    updatedAt: "",
  };
}

export function rowToCarrierAddress(row: ShippingAddressRow): CarrierAddress {
  return {
    fullName: row.full_name,
    phone: row.phone,
    email: row.email ?? undefined,
    addressLine1: row.address_line1,
    addressLine2: row.address_line2 ?? undefined,
    postalCode: row.postal_code,
    city: row.city,
    countryCode: row.country_code,
  };
}

export type AddressInput = {
  fullName: string;
  phone: string;
  email?: string;
  addressLine1: string;
  addressLine2?: string;
  postalCode: string;
  city: string;
  countryCode?: string;
};

export function validateAddressInput(input: {
  fullName?: string;
  phone?: string;
  addressLine1?: string;
  postalCode?: string;
  city?: string;
}): string | null {
  if (!input.fullName?.trim()) return "Nom complet requis.";
  if (!input.phone?.trim()) return "Téléphone requis.";
  if (!input.addressLine1?.trim()) return "Adresse requise.";
  if (!input.postalCode?.trim()) return "Code postal requis.";
  if (!input.city?.trim()) return "Ville requise.";
  return null;
}

function buildAddressPayload(userId: string, input: AddressInput, isDefault: boolean) {
  return {
    user_id: userId,
    full_name: input.fullName.trim(),
    phone: input.phone.trim(),
    email: input.email?.trim() || null,
    address_line1: input.addressLine1.trim(),
    address_line2: input.addressLine2?.trim() || null,
    postal_code: input.postalCode.trim(),
    city: input.city.trim(),
    country_code: input.countryCode?.trim() || "FR",
    is_default: isDefault,
    updated_at: new Date().toISOString(),
  };
}

type BanSearchFeature = {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    city?: string;
    postcode?: string;
  };
};

export async function geocodeFrenchAddress(input: {
  addressLine1: string;
  postalCode: string;
  city: string;
}): Promise<{ latitude: number; longitude: number; city: string; postalCode: string } | null> {
  const query = `${input.addressLine1} ${input.postalCode} ${input.city}`.trim();
  const url = `https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(query)}&limit=1`;
  const response = await fetch(url);
  if (!response.ok) return null;

  const data = (await response.json()) as { features?: BanSearchFeature[] };
  const feature = data.features?.[0];
  const coords = feature?.geometry?.coordinates;
  if (!coords || coords.length < 2) return null;

  const [longitude, latitude] = coords;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;

  return {
    latitude,
    longitude,
    city: feature?.properties?.city?.trim() || input.city.trim(),
    postalCode: feature?.properties?.postcode?.trim() || input.postalCode.trim(),
  };
}

export async function syncProfileFromDefaultAddress(
  supabase: SupabaseClient,
  userId: string
): Promise<void> {
  const { data: defaultAddress } = await supabase
    .from("shipping_addresses")
    .select("*")
    .eq("user_id", userId)
    .eq("is_default", true)
    .maybeSingle();

  if (!defaultAddress) {
    await supabase
      .from("profiles")
      .update({
        geolocation_enabled: false,
        updated_at: new Date().toISOString(),
      })
      .eq("id", userId);
    return;
  }

  const row = defaultAddress as ShippingAddressRow;
  const geocoded = await geocodeFrenchAddress({
    addressLine1: row.address_line1,
    postalCode: row.postal_code,
    city: row.city,
  });

  if (!geocoded) {
    await supabase
      .from("profiles")
      .update({
        city: row.city,
        postal_code: row.postal_code,
        geolocation_enabled: false,
        updated_at: new Date().toISOString(),
      })
      .eq("id", userId);
    return;
  }

  await supabase
    .from("profiles")
    .update({
      city: geocoded.city,
      postal_code: geocoded.postalCode,
      latitude: geocoded.latitude,
      longitude: geocoded.longitude,
      geolocation_enabled: true,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId);
}

export async function listShippingAddresses(
  supabase: SupabaseClient,
  userId: string
): Promise<ShippingAddressRow[]> {
  const { data, error } = await supabase
    .from("shipping_addresses")
    .select("*")
    .eq("user_id", userId)
    .order("is_default", { ascending: false })
    .order("updated_at", { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as ShippingAddressRow[];
}

export async function getDefaultShippingAddressRow(
  supabase: SupabaseClient,
  userId: string
): Promise<ShippingAddressRow | null> {
  const { data, error } = await supabase
    .from("shipping_addresses")
    .select("*")
    .eq("user_id", userId)
    .eq("is_default", true)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as ShippingAddressRow | null) ?? null;
}

async function clearDefaultFlags(supabase: SupabaseClient, userId: string) {
  const { error } = await supabase
    .from("shipping_addresses")
    .update({ is_default: false, updated_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("is_default", true);

  if (error) throw new Error(error.message);
}

export async function createShippingAddress(
  supabase: SupabaseClient,
  userId: string,
  input: AddressInput,
  options?: { isDefault?: boolean }
) {
  const { count, error: countError } = await supabase
    .from("shipping_addresses")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);

  if (countError) throw new Error(countError.message);

  const isFirst = (count ?? 0) === 0;
  const makeDefault = options?.isDefault ?? isFirst;

  if (makeDefault) {
    await clearDefaultFlags(supabase, userId);
  }

  const { data, error } = await supabase
    .from("shipping_addresses")
    .insert(buildAddressPayload(userId, input, makeDefault))
    .select("*")
    .single();

  if (error) throw new Error(error.message);

  if (makeDefault) {
    await syncProfileFromDefaultAddress(supabase, userId);
  }

  return data as ShippingAddressRow;
}

export async function updateShippingAddress(
  supabase: SupabaseClient,
  userId: string,
  addressId: string,
  input: AddressInput
) {
  const { data: existing, error: existingError } = await supabase
    .from("shipping_addresses")
    .select("*")
    .eq("id", addressId)
    .eq("user_id", userId)
    .maybeSingle();

  if (existingError) throw new Error(existingError.message);
  if (!existing) throw new Error("Adresse introuvable.");

  const row = existing as ShippingAddressRow;
  const { data, error } = await supabase
    .from("shipping_addresses")
    .update(buildAddressPayload(userId, input, row.is_default))
    .eq("id", addressId)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error) throw new Error(error.message);

  if (row.is_default) {
    await syncProfileFromDefaultAddress(supabase, userId);
  }

  return data as ShippingAddressRow;
}

export async function deleteShippingAddress(
  supabase: SupabaseClient,
  userId: string,
  addressId: string
) {
  const { data: existing, error: existingError } = await supabase
    .from("shipping_addresses")
    .select("*")
    .eq("id", addressId)
    .eq("user_id", userId)
    .maybeSingle();

  if (existingError) throw new Error(existingError.message);
  if (!existing) throw new Error("Adresse introuvable.");

  const row = existing as ShippingAddressRow;

  const { error } = await supabase
    .from("shipping_addresses")
    .delete()
    .eq("id", addressId)
    .eq("user_id", userId);

  if (error) throw new Error(error.message);

  if (row.is_default) {
    const { data: nextDefault } = await supabase
      .from("shipping_addresses")
      .select("id")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (nextDefault?.id) {
      await setDefaultShippingAddress(supabase, userId, nextDefault.id as string);
    } else {
      await syncProfileFromDefaultAddress(supabase, userId);
    }
  }
}

export async function setDefaultShippingAddress(
  supabase: SupabaseClient,
  userId: string,
  addressId: string
) {
  const { data: existing, error: existingError } = await supabase
    .from("shipping_addresses")
    .select("*")
    .eq("id", addressId)
    .eq("user_id", userId)
    .maybeSingle();

  if (existingError) throw new Error(existingError.message);
  if (!existing) throw new Error("Adresse introuvable.");

  await clearDefaultFlags(supabase, userId);

  const { data, error } = await supabase
    .from("shipping_addresses")
    .update({ is_default: true, updated_at: new Date().toISOString() })
    .eq("id", addressId)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error) throw new Error(error.message);

  await syncProfileFromDefaultAddress(supabase, userId);
  return data as ShippingAddressRow;
}

export async function upsertDefaultShippingAddress(
  supabase: SupabaseClient,
  userId: string,
  input: {
    fullName: string;
    phone: string;
    email?: string;
    addressLine1: string;
    addressLine2?: string;
    postalCode: string;
    city: string;
    countryCode?: string;
  }
) {
  const { data: existing } = await supabase
    .from("shipping_addresses")
    .select("id")
    .eq("user_id", userId)
    .eq("is_default", true)
    .maybeSingle();

  const payload = {
    user_id: userId,
    full_name: input.fullName.trim(),
    phone: input.phone.trim(),
    email: input.email?.trim() || null,
    address_line1: input.addressLine1.trim(),
    address_line2: input.addressLine2?.trim() || null,
    postal_code: input.postalCode.trim(),
    city: input.city.trim(),
    country_code: input.countryCode?.trim() || "FR",
    is_default: true,
    updated_at: new Date().toISOString(),
  };

  let row: ShippingAddressRow;
  if (existing?.id) {
    const { data, error } = await supabase
      .from("shipping_addresses")
      .update(payload)
      .eq("id", existing.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    row = data as ShippingAddressRow;
  } else {
    const { data, error } = await supabase
      .from("shipping_addresses")
      .insert(payload)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    row = data as ShippingAddressRow;
  }

  await syncProfileFromDefaultAddress(supabase, userId);
  return row;
}

export function getParticipantRole(
  exchange: { initiator_id: string; recipient_id: string },
  userId: string
): "initiator" | "recipient" | null {
  if (exchange.initiator_id === userId) return "initiator";
  if (exchange.recipient_id === userId) return "recipient";
  return null;
}

export async function resolveCounterpartyAddress(
  admin: SupabaseClient,
  exchange: { initiator_id: string; recipient_id: string },
  userId: string
): Promise<CarrierAddress> {
  const otherUserId =
    exchange.initiator_id === userId ? exchange.recipient_id : exchange.initiator_id;

  const { data: address } = await admin
    .from("shipping_addresses")
    .select("*")
    .eq("user_id", otherUserId)
    .eq("is_default", true)
    .maybeSingle();

  if (address) return rowToCarrierAddress(address as ShippingAddressRow);

  const { data: profile } = await admin
    .from("profiles")
    .select("display_name, city, postal_code, email")
    .eq("id", otherUserId)
    .single();

  if (!profile?.city || !profile?.postal_code) {
    throw new Error(
      "Votre correspondant doit compléter son adresse d'expédition avant de générer un bordereau."
    );
  }

  return {
    fullName: profile.display_name ?? "Destinataire Loopi",
    phone: "0000000000",
    email: profile.email ?? undefined,
    addressLine1: "Adresse à confirmer via chat",
    postalCode: profile.postal_code,
    city: profile.city,
    countryCode: "FR",
  };
}

type ExchangeRow = {
  id: string;
  status: string;
  type: string;
  initiator_id: string;
  recipient_id: string;
  delivery_method: string | null;
};

async function loadUserDefaultAddress(
  supabase: SupabaseClient,
  userId: string
): Promise<ShippingAddressRow> {
  const { data: fromRow } = await supabase
    .from("shipping_addresses")
    .select("*")
    .eq("user_id", userId)
    .eq("is_default", true)
    .maybeSingle();

  if (!fromRow) {
    throw new Error("Enregistrez votre adresse d'expédition avant le devis.");
  }
  return fromRow as ShippingAddressRow;
}

/** Détermine expéditeur / destinataire / propriétaire du devis selon type d'échange. */
function resolveShippingParties(
  exchange: ExchangeRow,
  actingUserId: string
): {
  fromUserId: string;
  toUserId: string;
  shipmentOwnerUserId: string;
  role: "initiator" | "recipient";
} {
  const role = getParticipantRole(exchange, actingUserId);
  if (!role) throw new Error("Action non autorisée.");

  if (exchange.type === "don") {
    const payerId = exchange.initiator_id;
    const shipperId = exchange.recipient_id;
    return {
      fromUserId: shipperId,
      toUserId: payerId,
      shipmentOwnerUserId: payerId,
      role: "initiator",
    };
  }

  const otherUserId =
    exchange.initiator_id === actingUserId
      ? exchange.recipient_id
      : exchange.initiator_id;

  return {
    fromUserId: actingUserId,
    toUserId: otherUserId,
    shipmentOwnerUserId: actingUserId,
    role,
  };
}

export async function quoteExchangeShippingForCarrier(
  supabase: SupabaseClient,
  admin: SupabaseClient,
  exchange: ExchangeRow,
  actingUserId: string,
  carrier: DeliveryMethod,
  weightG = DEFAULT_TOY_WEIGHT_G,
  persist = true
) {
  if (exchange.status !== "awaiting_shipment") {
    throw new Error("Devis disponible uniquement en attente d'envoi.");
  }
  if (isHandDelivery(carrier)) {
    throw new Error("Pas de bordereau pour la remise en main propre.");
  }

  const parties = resolveShippingParties(exchange, actingUserId);
  const fromRow = await loadUserDefaultAddress(supabase, parties.fromUserId);

  const to = await resolveCounterpartyAddress(admin, exchange, parties.fromUserId);

  const quoteInput: ShippingQuoteRequest = {
    carrier,
    weightG,
    from: rowToCarrierAddress(fromRow),
    to,
  };

  const quote = await fetchShippingQuote(quoteInput);
  if (!persist) {
    return { quote, carrier };
  }

  const now = new Date().toISOString();
  const { data: shipment, error } = await supabase
    .from("exchange_shipments")
    .upsert(
      {
        exchange_id: exchange.id,
        user_id: parties.shipmentOwnerUserId,
        role: parties.role,
        carrier,
        status: "pending",
        weight_g: weightG,
        shipping_cost_cents: quote.costCents,
        shipping_quote_id: quote.quoteId,
        updated_at: now,
      },
      { onConflict: "exchange_id,user_id" }
    )
    .select("*")
    .single();

  if (error) throw new Error(error.message);

  await supabase
    .from("exchanges")
    .update({ delivery_method: carrier, updated_at: now })
    .eq("id", exchange.id);

  return { quote, shipment: shipment as ExchangeShipmentRow, carrier };
}

export const PAYMENT_SHIPPING_OPTIONS: DeliveryMethod[] = ["mondial_relay", "colissimo"];

export async function quoteExchangeShippingOptions(
  supabase: SupabaseClient,
  admin: SupabaseClient,
  exchangeId: string,
  userId: string,
  carriers: DeliveryMethod[] = PAYMENT_SHIPPING_OPTIONS,
  weightG = DEFAULT_TOY_WEIGHT_G,
  selectedCarrier?: DeliveryMethod
) {
  const { data: exchange } = await supabase
    .from("exchanges")
    .select("id, status, type, initiator_id, recipient_id, delivery_method")
    .eq("id", exchangeId)
    .single();

  if (!exchange) throw new Error("Échange introuvable.");

  if (exchange.type === "don" && exchange.initiator_id !== userId) {
    throw new Error("En mode don, seul le receveur peut choisir la livraison.");
  }

  const options = [];
  for (const carrier of carriers) {
    if (isHandDelivery(carrier)) continue;
    const { quote } = await quoteExchangeShippingForCarrier(
      supabase,
      admin,
      exchange as ExchangeRow,
      userId,
      carrier,
      weightG,
      false
    );
    options.push({
      carrier,
      costCents: quote.costCents,
      costEur: quote.costCents / 100,
      estimatedDays: quote.estimatedDays,
      mock: quote.mock,
      provider: quote.provider,
      quoteId: quote.quoteId,
    });
  }

  if (selectedCarrier) {
    const selected = assertDeliveryMethod(selectedCarrier);
    const persisted = await quoteExchangeShippingForCarrier(
      supabase,
      admin,
      exchange as ExchangeRow,
      userId,
      selected,
      weightG,
      true
    );
    if (!persisted.shipment) {
      throw new Error("Expédition introuvable après persistance du devis.");
    }
    return {
      options,
      selected: {
        carrier: selected,
        costCents: persisted.quote.costCents,
        costEur: persisted.quote.costCents / 100,
        estimatedDays: persisted.quote.estimatedDays,
        shipmentId: persisted.shipment.id,
      },
    };
  }

  return { options, selected: null };
}

export async function quoteExchangeShipping(
  supabase: SupabaseClient,
  admin: SupabaseClient,
  exchangeId: string,
  userId: string,
  weightG = DEFAULT_TOY_WEIGHT_G
) {
  const { data: exchange } = await supabase
    .from("exchanges")
    .select("id, status, type, initiator_id, recipient_id, delivery_method")
    .eq("id", exchangeId)
    .single();

  if (!exchange) throw new Error("Échange introuvable.");

  const carrier = assertDeliveryMethod(exchange.delivery_method);
  const result = await quoteExchangeShippingForCarrier(
    supabase,
    admin,
    exchange as ExchangeRow,
    userId,
    carrier,
    weightG,
    true
  );
  return { quote: result.quote, shipment: result.shipment };
}

export async function createExchangeShippingLabel(
  supabase: SupabaseClient,
  admin: SupabaseClient,
  exchangeId: string,
  userId: string
) {
  const { data: exchange } = await supabase
    .from("exchanges")
    .select("id, status, type, initiator_id, recipient_id, delivery_method")
    .eq("id", exchangeId)
    .single();

  if (!exchange) throw new Error("Échange introuvable.");
  if (exchange.status !== "awaiting_shipment") {
    throw new Error("Bordereau disponible uniquement en attente d'envoi.");
  }

  const { data: exchangeFees } = await supabase
    .from("exchanges")
    .select(
      "initiator_service_fee_paid_at, recipient_service_fee_paid_at, service_fee_paid_at, type, initiator_id, recipient_id"
    )
    .eq("id", exchangeId)
    .single();

  if (exchangeFees) {
    const mapped = {
      type: exchange.type as "swap" | "don",
      initiatorId: exchange.initiator_id,
      recipientId: exchange.recipient_id,
      serviceFeePaidAt: exchangeFees.service_fee_paid_at ?? undefined,
      initiatorServiceFeePaidAt: exchangeFees.initiator_service_fee_paid_at ?? undefined,
      recipientServiceFeePaidAt: exchangeFees.recipient_service_fee_paid_at ?? undefined,
      initiatorShippedAt: undefined,
      recipientShippedAt: undefined,
      initiatorReceivedAt: undefined,
      recipientReceivedAt: undefined,
    };

    const feesPaid =
      exchange.type === "don"
        ? hasDonReceiverPaidFees(mapped)
        : hasUserPaidServiceFee(mapped, userId);

    if (!feesPaid) {
      throw new Error(
        exchange.type === "don"
          ? "Le receveur doit régler les frais avant de générer un bordereau."
          : "Réglez vos frais de service avant de générer un bordereau."
      );
    }
  }

  const role = getParticipantRole(exchange, userId);
  if (!role) throw new Error("Action non autorisée.");

  const carrier = assertDeliveryMethod(exchange.delivery_method);
  if (isHandDelivery(carrier)) {
    throw new Error("Pas de bordereau pour la remise en main propre.");
  }

  const shipmentOwnerUserId =
    exchange.type === "don" ? exchange.initiator_id : userId;

  const { data: shipmentRow } = await supabase
    .from("exchange_shipments")
    .select("*")
    .eq("exchange_id", exchangeId)
    .eq("user_id", shipmentOwnerUserId)
    .maybeSingle();

  if (!shipmentRow?.shipping_quote_id) {
    throw new Error("Demandez d'abord un devis port.");
  }

  const shipperUserId =
    exchange.type === "don" ? exchange.recipient_id : userId;

  const { data: fromRow } = await supabase
    .from("shipping_addresses")
    .select("*")
    .eq("user_id", shipperUserId)
    .eq("is_default", true)
    .single();

  if (!fromRow) throw new Error("Adresse d'expédition manquante.");

  const to =
    exchange.type === "don"
      ? await resolveCounterpartyAddress(
          admin,
          { initiator_id: exchange.initiator_id, recipient_id: exchange.recipient_id },
          shipperUserId
        )
      : await resolveCounterpartyAddress(admin, exchange, userId);
  const labelInput: CreateLabelRequest = {
    carrier,
    weightG: shipmentRow.weight_g ?? DEFAULT_TOY_WEIGHT_G,
    from: rowToCarrierAddress(fromRow as ShippingAddressRow),
    to,
    quoteId: shipmentRow.shipping_quote_id,
    exchangeId,
    userId,
  };

  const label = await createShippingLabel(labelInput);
  const pdfPath = `${exchangeId}/${userId}/${label.externalId}.pdf`;
  const pdfBuffer = Buffer.from(label.labelPdfBase64, "base64");

  const { error: uploadError } = await admin.storage
    .from("shipping-labels")
    .upload(pdfPath, pdfBuffer, {
      contentType: "application/pdf",
      upsert: true,
    });

  if (uploadError) throw new Error(uploadError.message);

  const now = new Date().toISOString();
  await supabase
    .from("exchange_shipments")
    .update({
      status: "label_created",
      tracking_number: label.trackingNumber,
      label_pdf_path: pdfPath,
      label_external_id: label.externalId,
      updated_at: now,
    })
    .eq("id", shipmentRow.id);

  const trackingField =
    role === "initiator" ? "initiator_tracking_number" : "recipient_tracking_number";
  const shippedField =
    role === "initiator" ? "initiator_shipped_at" : "recipient_shipped_at";

  const exchangeUpdates: Record<string, string | null> = {
    updated_at: now,
    [trackingField]: label.trackingNumber,
    [shippedField]: now,
  };

  if (exchange.type === "don") {
    exchangeUpdates.tracking_number = label.trackingNumber;
    exchangeUpdates.shipped_at = now;
    exchangeUpdates.status = "shipped";
  } else {
    const { data: current } = await admin
      .from("exchanges")
      .select("initiator_shipped_at, recipient_shipped_at")
      .eq("id", exchangeId)
      .single();
    const initiatorShipped =
      role === "initiator" || !!current?.initiator_shipped_at;
    const recipientShipped =
      role === "recipient" || !!current?.recipient_shipped_at;
    if (initiatorShipped && recipientShipped) {
      exchangeUpdates.status = "shipped";
      exchangeUpdates.shipped_at = now;
    }
  }

  await admin.from("exchanges").update(exchangeUpdates).eq("id", exchangeId);

  const { data: signed } = await admin.storage
    .from("shipping-labels")
    .createSignedUrl(pdfPath, 60 * 60 * 24);

  return {
    shipmentId: shipmentRow.id,
    trackingNumber: label.trackingNumber,
    labelUrl: signed?.signedUrl ?? "",
    mock: label.mock,
    provider: label.provider,
  };
}

export async function getSignedLabelUrl(
  admin: SupabaseClient,
  exchangeId: string,
  userId: string
) {
  const { data: shipment } = await admin
    .from("exchange_shipments")
    .select("label_pdf_path, user_id, exchange_id")
    .eq("exchange_id", exchangeId)
    .eq("user_id", userId)
    .maybeSingle();

  if (!shipment?.label_pdf_path) return null;

  const { data: signed } = await admin.storage
    .from("shipping-labels")
    .createSignedUrl(shipment.label_pdf_path, 60 * 60);

  return signed?.signedUrl ?? null;
}
