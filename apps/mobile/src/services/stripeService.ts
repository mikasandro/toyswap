import Constants from "expo-constants";
import * as WebBrowser from "expo-web-browser";
import { getStorageItem, removeStorageItem, setStorageItem } from "../lib/storage";
import { supabase } from "../lib/supabase";

WebBrowser.maybeCompleteAuthSession();

const PENDING_SHIPMENT_PREFIX = "pending_shipment_";

const stripePublishableKey =
  Constants.expoConfig?.extra?.stripePublishableKey ||
  process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ||
  "";

const apiBaseUrl =
  Constants.expoConfig?.extra?.apiUrl ||
  process.env.EXPO_PUBLIC_API_URL ||
  "";

export const isStripeConfigured =
  stripePublishableKey.startsWith("pk_") && stripePublishableKey.length > 20;

/** Sans Stripe : frais simulés pour tester le flux d'expédition en local. */
export const isServiceFeeBypassedForTesting = !isStripeConfigured;

async function getAccessToken(): Promise<string> {
  if (!supabase) throw new Error("Supabase non configuré.");
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.access_token) {
    throw new Error("Connectez-vous pour vous abonner.");
  }
  return data.session.access_token;
}

async function postStripeApi(path: string, body?: Record<string, unknown>) {
  const token = await getAccessToken();

  if (apiBaseUrl) {
    const response = await fetch(`${apiBaseUrl.replace(/\/$/, "")}${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Erreur serveur Stripe.");
    }
    return data;
  }

  if (!supabase) throw new Error("Supabase non configuré.");
  const fnName = path.includes("apply-retention-offer")
    ? "apply-retention-offer"
    : path.includes("cancel-subscription")
      ? "cancel-subscription"
      : path.includes("sync-service-fee")
        ? "sync-service-fee-session"
        : path.includes("sync")
          ? "sync-checkout-session"
          : path.includes("service-fee")
            ? "create-service-fee-session"
            : "create-checkout-session";
  const { data, error } = await supabase.functions.invoke(fnName, { body });
  if (error) throw new Error(error.message || "Erreur Stripe.");
  if (data?.error) throw new Error(String(data.error));
  return data;
}

export async function startSubscriptionCheckout(): Promise<void> {
  if (!isStripeConfigured) {
    throw new Error("Clé Stripe manquante dans .env (EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY).");
  }
  if (!apiBaseUrl && !supabase) {
    throw new Error("Configurez EXPO_PUBLIC_API_URL ou Supabase.");
  }

  const data = await postStripeApi("/api/stripe/create-checkout-session");
  if (!data?.url) {
    throw new Error("URL de paiement Stripe introuvable.");
  }

  const result = await WebBrowser.openAuthSessionAsync(
    data.url as string,
    "loopi://subscription/success"
  );

  if (result.type === "cancel") {
    throw new Error("Paiement annulé.");
  }
}

export async function syncCheckoutSession(sessionId: string): Promise<string> {
  const data = await postStripeApi("/api/stripe/sync-checkout-session", { sessionId });
  return (data?.status as string) ?? "active";
}

export async function savePendingShipment(
  exchangeId: string,
  payload: { trackingNumber?: string }
): Promise<void> {
  await setStorageItem(`${PENDING_SHIPMENT_PREFIX}${exchangeId}`, JSON.stringify(payload));
}

export async function consumePendingShipment(
  exchangeId: string
): Promise<{ trackingNumber: string } | null> {
  const raw = await getStorageItem(`${PENDING_SHIPMENT_PREFIX}${exchangeId}`);
  if (!raw) return null;
  await removeStorageItem(`${PENDING_SHIPMENT_PREFIX}${exchangeId}`);
  try {
    return JSON.parse(raw) as { trackingNumber: string };
  } catch {
    return null;
  }
}

export async function startServiceFeeCheckout(
  exchangeId: string
): Promise<{ waived: boolean }> {
  if (!isStripeConfigured) {
    throw new Error("Clé Stripe manquante dans .env (EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY).");
  }
  if (!apiBaseUrl && !supabase) {
    throw new Error("Configurez EXPO_PUBLIC_API_URL ou Supabase.");
  }

  const data = await postStripeApi("/api/stripe/create-service-fee-session", { exchangeId });
  if (data?.waived) {
    return { waived: true };
  }
  if (!data?.url) {
    throw new Error("URL de paiement Stripe introuvable.");
  }

  const result = await WebBrowser.openAuthSessionAsync(
    data.url as string,
    "loopi://exchange/shipment-fee-success"
  );

  if (result.type === "cancel") {
    throw new Error("Paiement annulé.");
  }

  return { waived: false };
}

export async function syncServiceFeeSession(sessionId: string): Promise<string> {
  const data = await postStripeApi("/api/stripe/sync-service-fee-session", { sessionId });
  return (data?.exchangeId as string) ?? "";
}

export async function applyRetentionOffer(reason: string): Promise<void> {
  await postStripeApi("/api/stripe/apply-retention-offer", { reason });
}

export async function cancelSubscription(reason: string): Promise<void> {
  await postStripeApi("/api/stripe/cancel-subscription", { reason });
}
