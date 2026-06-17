import Constants from "expo-constants";
import type {
  ExchangeShipment,
  ShippingAddress,
  ShippingAddressInput,
  ShippingLabelResult,
  ShippingQuote,
} from "@loopi/shared";
import { getSupabaseRestConfig, supabase } from "../lib/supabase";
import { formatShippingAddressError } from "../utils/errors";

const apiBaseUrl =
  Constants.expoConfig?.extra?.apiUrl ||
  process.env.EXPO_PUBLIC_API_URL ||
  "";

async function getAccessToken(): Promise<string> {
  if (!supabase) throw new Error("Supabase non configuré.");
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.access_token) {
    throw new Error("Connectez-vous pour continuer.");
  }
  return data.session.access_token;
}

async function getAuthenticatedUserId(): Promise<string> {
  if (!supabase) throw new Error("Supabase non configuré.");
  const { data, error } = await supabase.auth.getSession();
  if (error) throw formatShippingAddressError(error);
  const userId = data.session?.user?.id;
  if (!userId) throw new Error("Connectez-vous pour continuer.");
  return userId;
}

async function runShippingAddressQuery<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    throw formatShippingAddressError(error);
  }
}

type AddressRow = {
  id: string;
  user_id: string;
  full_name: string;
  phone: string;
  email?: string | null;
  address_line1: string;
  address_line2?: string | null;
  postal_code: string;
  city: string;
  country_code: string;
  is_default: boolean;
  created_at?: string;
  updated_at?: string;
};

type RestRequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  query?: Record<string, string>;
  body?: unknown;
  prefer?: string;
  expectSingle?: boolean;
};

async function getRestAccessToken(): Promise<string> {
  if (!supabase) throw new Error("Supabase non configuré.");
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  const token = data.session?.access_token;
  if (!token) throw new Error("Connectez-vous pour continuer.");
  return token;
}

async function supabaseRest<T>(table: string, options: RestRequestOptions = {}): Promise<T> {
  const { url, anonKey } = getSupabaseRestConfig();
  const token = await getRestAccessToken();
  const params = new URLSearchParams(options.query ?? {});
  const queryString = params.toString();
  const endpoint = `${url}/rest/v1/${table}${queryString ? `?${queryString}` : ""}`;

  const headers: Record<string, string> = {
    apikey: anonKey,
    Authorization: `Bearer ${token}`,
    Accept: options.expectSingle
      ? "application/vnd.pgrst.object+json"
      : "application/json",
    "Content-Type": "application/json",
  };
  if (options.prefer) headers.Prefer = options.prefer;

  const response = await fetch(endpoint, {
    method: options.method ?? "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await response.text();

  if (!response.ok) {
    if (response.status === 406 && options.expectSingle) {
      return null as T;
    }

    let message = `Erreur serveur (${response.status})`;
    if (text.trim()) {
      try {
        const parsed = JSON.parse(text) as {
          message?: string;
          msg?: string;
          error?: string;
        };
        message = parsed.message ?? parsed.msg ?? parsed.error ?? message;
      } catch {
        if (text.startsWith("<!DOCTYPE") || text.startsWith("<html")) {
          message =
            "Mauvaise URL Supabase ou réponse HTML. Vérifiez EXPO_PUBLIC_SUPABASE_URL puis relancez l'app.";
        } else {
          message = text.replace(/\s+/g, " ").slice(0, 160);
        }
      }
    }
    throw new Error(message);
  }

  if (!text.trim()) {
    return (options.expectSingle ? null : []) as T;
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error("Réponse Supabase illisible. Reconnectez-vous.");
  }
}

async function listMyAddressRows(userId: string): Promise<AddressRow[]> {
  return supabaseRest<AddressRow[]>("shipping_addresses", {
    query: {
      select: "*",
      user_id: `eq.${userId}`,
      order: "is_default.desc,updated_at.desc",
    },
  });
}

async function getMyAddressRow(userId: string, id: string): Promise<AddressRow | null> {
  const rows = await supabaseRest<AddressRow[]>("shipping_addresses", {
    query: {
      select: "*",
      id: `eq.${id}`,
      user_id: `eq.${userId}`,
      limit: "1",
    },
  });
  return rows[0] ?? null;
}

async function getMyDefaultAddressRow(userId: string): Promise<AddressRow | null> {
  const rows = await supabaseRest<AddressRow[]>("shipping_addresses", {
    query: {
      select: "*",
      user_id: `eq.${userId}`,
      is_default: "eq.true",
      limit: "1",
    },
  });
  return rows[0] ?? null;
}

async function parseApiResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  if (!text.trim()) {
    throw new Error("Réponse serveur vide. Vérifiez que Next.js tourne (npm run dev).");
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    const preview = text.replace(/\s+/g, " ").slice(0, 120);
    if (text.startsWith("<!DOCTYPE") || text.startsWith("<html")) {
      throw new Error(
        "L'API Next.js a renvoyé une erreur HTML. Relancez le serveur (npm run dev) et vérifiez EXPO_PUBLIC_API_URL."
      );
    }
    throw new Error(`Réponse serveur invalide : ${preview}`);
  }
}

async function apiRequest<T>(
  path: string,
  options?: {
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    body?: Record<string, unknown>;
  }
): Promise<T> {
  const token = await getAccessToken();
  const method = options?.method ?? (options?.body ? "POST" : "GET");

  if (apiBaseUrl) {
    const response = await fetch(`${apiBaseUrl.replace(/\/$/, "")}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: options?.body ? JSON.stringify(options.body) : undefined,
    });
    const data = await parseApiResponse<T & { error?: string }>(response);
    if (!response.ok) {
      throw new Error(data.error || "Erreur serveur expédition.");
    }
    return data as T;
  }

  if (!supabase) throw new Error("Supabase non configuré.");

  const fnName = path.includes("create-label")
    ? "create-shipping-label"
    : path.includes("quote-options")
      ? "shipping-quote"
      : path.includes("quote")
        ? "shipping-quote"
        : "shipping-address";

  const { data, error } = await supabase.functions.invoke(fnName, {
    body: options?.body,
    headers: { Authorization: `Bearer ${token}` },
  });
  if (error) throw new Error(error.message || "Erreur expédition.");
  if (data?.error) throw new Error(String(data.error));
  return data as T;
}

async function shippingRequest<T>(
  path: string,
  body?: Record<string, unknown>
): Promise<T> {
  return apiRequest<T>(path, { method: body ? "POST" : "GET", body });
}

function mapAddressRow(row: AddressRow): ShippingAddress {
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
    createdAt: row.created_at ?? "",
    updatedAt: row.updated_at ?? "",
  };
}

function validateAddressInput(input: ShippingAddressInput): string | null {
  if (!input.fullName?.trim()) return "Nom complet requis.";
  if (!input.phone?.trim()) return "Téléphone requis.";
  if (!input.addressLine1?.trim()) return "Adresse requise.";
  if (!input.postalCode?.trim()) return "Code postal requis.";
  if (!input.city?.trim()) return "Ville requise.";
  return null;
}

function buildAddressPayload(userId: string, input: ShippingAddressInput, isDefault: boolean) {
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

async function clearDefaultFlags(userId: string): Promise<void> {
  await supabaseRest<null>("shipping_addresses", {
    method: "PATCH",
    query: {
      user_id: `eq.${userId}`,
      is_default: "eq.true",
    },
    body: {
      is_default: false,
      updated_at: new Date().toISOString(),
    },
    prefer: "return=minimal",
  });
}

async function syncProfileFromDefaultAddress(userId: string): Promise<void> {
  const defaultAddress = await getMyDefaultAddressRow(userId);

  if (!defaultAddress) {
    await supabaseRest<null>("profiles", {
      method: "PATCH",
      query: { id: `eq.${userId}` },
      body: {
        geolocation_enabled: false,
        updated_at: new Date().toISOString(),
      },
      prefer: "return=minimal",
    });
    return;
  }

  await supabaseRest<null>("profiles", {
    method: "PATCH",
    query: { id: `eq.${userId}` },
    body: {
      city: defaultAddress.city,
      postal_code: defaultAddress.postal_code,
      geolocation_enabled: false,
      updated_at: new Date().toISOString(),
    },
    prefer: "return=minimal",
  });
}

export async function fetchMyDefaultShippingAddress(): Promise<ShippingAddress | null> {
  if (!supabase) return null;

  return runShippingAddressQuery(async () => {
    const userId = await getAuthenticatedUserId().catch(() => null);
    if (!userId) return null;
    const row = await getMyDefaultAddressRow(userId);
    return row ? mapAddressRow(row) : null;
  });
}

export async function fetchMyShippingAddresses(): Promise<ShippingAddress[]> {
  if (!supabase) return [];

  return runShippingAddressQuery(async () => {
    const userId = await getAuthenticatedUserId();
    const rows = await listMyAddressRows(userId);
    return rows.map(mapAddressRow);
  });
}

export async function createShippingAddress(
  input: ShippingAddressInput,
  options?: { isDefault?: boolean }
): Promise<ShippingAddress> {
  if (!supabase) throw new Error("Supabase non configuré.");

  const validationError = validateAddressInput(input);
  if (validationError) throw new Error(validationError);

  return runShippingAddressQuery(async () => {
    const userId = await getAuthenticatedUserId();
    const existingRows = await listMyAddressRows(userId);
    const isFirst = existingRows.length === 0;
    const makeDefault = options?.isDefault ?? isFirst;

    if (makeDefault) {
      await clearDefaultFlags(userId);
    }

    const inserted = await supabaseRest<AddressRow[]>("shipping_addresses", {
      method: "POST",
      body: buildAddressPayload(userId, input, makeDefault),
      prefer: "return=representation",
    });
    const row = inserted[0];
    if (!row) throw new Error("Adresse non créée.");

    if (makeDefault) {
      await syncProfileFromDefaultAddress(userId);
    }

    return mapAddressRow(row);
  });
}

export async function updateShippingAddress(
  id: string,
  input: ShippingAddressInput
): Promise<ShippingAddress> {
  if (!supabase) throw new Error("Supabase non configuré.");

  const validationError = validateAddressInput(input);
  if (validationError) throw new Error(validationError);

  return runShippingAddressQuery(async () => {
    const userId = await getAuthenticatedUserId();
    const existing = await getMyAddressRow(userId, id);
    if (!existing) throw new Error("Adresse introuvable.");

    const updated = await supabaseRest<AddressRow[]>("shipping_addresses", {
      method: "PATCH",
      query: {
        id: `eq.${id}`,
        user_id: `eq.${userId}`,
      },
      body: buildAddressPayload(userId, input, existing.is_default),
      prefer: "return=representation",
    });
    const row = updated[0];
    if (!row) throw new Error("Adresse introuvable.");

    if (existing.is_default) {
      await syncProfileFromDefaultAddress(userId);
    }

    return mapAddressRow(row);
  });
}

export async function deleteShippingAddress(id: string): Promise<void> {
  if (!supabase) throw new Error("Supabase non configuré.");

  return runShippingAddressQuery(async () => {
    const userId = await getAuthenticatedUserId();
    const existing = await getMyAddressRow(userId, id);
    if (!existing) throw new Error("Adresse introuvable.");

    await supabaseRest<null>("shipping_addresses", {
      method: "DELETE",
      query: {
        id: `eq.${id}`,
        user_id: `eq.${userId}`,
      },
      prefer: "return=minimal",
    });

    if (existing.is_default) {
      const rows = await listMyAddressRows(userId);
      if (rows[0]?.id) {
        await setDefaultShippingAddress(rows[0].id);
      } else {
        await syncProfileFromDefaultAddress(userId);
      }
    }
  });
}

export async function setDefaultShippingAddress(id: string): Promise<ShippingAddress> {
  if (!supabase) throw new Error("Supabase non configuré.");

  return runShippingAddressQuery(async () => {
    const userId = await getAuthenticatedUserId();
    const existing = await getMyAddressRow(userId, id);
    if (!existing) throw new Error("Adresse introuvable.");

    await clearDefaultFlags(userId);

    const updated = await supabaseRest<AddressRow[]>("shipping_addresses", {
      method: "PATCH",
      query: {
        id: `eq.${id}`,
        user_id: `eq.${userId}`,
      },
      body: {
        is_default: true,
        updated_at: new Date().toISOString(),
      },
      prefer: "return=representation",
    });
    const row = updated[0];
    if (!row) throw new Error("Adresse introuvable.");

    await syncProfileFromDefaultAddress(userId);
    return mapAddressRow(row);
  });
}

export async function saveDefaultShippingAddress(
  input: ShippingAddressInput
): Promise<ShippingAddress> {
  if (!supabase) throw new Error("Supabase non configuré.");

  const validationError = validateAddressInput(input);
  if (validationError) throw new Error(validationError);

  return runShippingAddressQuery(async () => {
    const userId = await getAuthenticatedUserId();
    const existing = await getMyDefaultAddressRow(userId);
    const payload = buildAddressPayload(userId, input, true);

    let row: AddressRow;
    if (existing?.id) {
      const updated = await supabaseRest<AddressRow[]>("shipping_addresses", {
        method: "PATCH",
        query: { id: `eq.${existing.id}` },
        body: payload,
        prefer: "return=representation",
      });
      row = updated[0];
    } else {
      const inserted = await supabaseRest<AddressRow[]>("shipping_addresses", {
        method: "POST",
        body: payload,
        prefer: "return=representation",
      });
      row = inserted[0];
    }

    if (!row) throw new Error("Adresse non enregistrée.");

    await syncProfileFromDefaultAddress(userId);
    return mapAddressRow(row);
  });
}

export async function fetchShippingQuote(
  exchangeId: string,
  weightG?: number
): Promise<ShippingQuote> {
  const data = await shippingRequest<{ quote: ShippingQuote }>("/api/shipping/quote", {
    exchangeId,
    weightG,
  });
  return data.quote;
}

export async function createShippingLabel(exchangeId: string): Promise<ShippingLabelResult> {
  return shippingRequest<ShippingLabelResult>("/api/shipping/create-label", { exchangeId });
}

export async function fetchShippingQuoteOptions(
  exchangeId: string,
  selectedCarrier?: string
): Promise<{
  options: Array<{
    carrier: string;
    costCents: number;
    costEur: number;
    estimatedDays?: number;
  }>;
  selected: {
    carrier: string;
    costCents: number;
    costEur: number;
    shipmentId: string;
  } | null;
}> {
  return shippingRequest("/api/shipping/quote-options", {
    exchangeId,
    selectedCarrier,
  });
}

export async function fetchMyExchangeShipment(
  exchangeId: string,
  userId: string
): Promise<ExchangeShipment | null> {
  if (!supabase) return null;

  const { data } = await supabase
    .from("exchange_shipments")
    .select("*")
    .eq("exchange_id", exchangeId)
    .eq("user_id", userId)
    .maybeSingle();

  if (!data) return null;

  return {
    id: data.id,
    exchangeId: data.exchange_id,
    userId: data.user_id,
    role: data.role,
    carrier: data.carrier,
    status: data.status,
    trackingNumber: data.tracking_number ?? undefined,
    labelPdfPath: data.label_pdf_path ?? undefined,
    labelExternalId: data.label_external_id ?? undefined,
    weightG: data.weight_g,
    relayPointId: data.relay_point_id ?? undefined,
    relayPointName: data.relay_point_name ?? undefined,
    shippingCostCents: data.shipping_cost_cents ?? undefined,
    shippingQuoteId: data.shipping_quote_id ?? undefined,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}
