import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";
import { SUBSCRIPTION_PRICE_EUR } from "./pricing";
import {
  computePremiumGraceUntil,
  shouldGrantCancelBonus,
} from "./stripe-subscription-offer";
let stripeClient: Stripe | null = null;

export function getStripe() {
  if (!stripeClient) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) throw new Error("STRIPE_SECRET_KEY manquante.");
    stripeClient = new Stripe(key, { apiVersion: "2026-05-27.dahlia" });
  }
  return stripeClient;
}

export function getSupabaseAdmin() {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  if (!url || !key) {
    throw new Error("SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY requis.");
  }
  return createClient(url, key);
}

export function getSupabaseUserClient(authHeader: string | null) {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const anon = process.env.SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  if (!url || !anon || !authHeader) return null;
  return createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
}

function isStripeMissingCustomerError(error: unknown): boolean {
  if (!(error instanceof Stripe.errors.StripeError)) return false;
  return error.code === "resource_missing";
}

async function createAndPersistStripeCustomer(
  userId: string,
  email: string | undefined
): Promise<string> {
  const customer = await getStripe().customers.create({
    email,
    metadata: { supabase_user_id: userId },
  });
  await getSupabaseAdmin()
    .from("profiles")
    .update({ stripe_customer_id: customer.id, updated_at: new Date().toISOString() })
    .eq("id", userId);
  return customer.id;
}

/** Résout ou recrée un customer Stripe valide (ex. après migration test → live). */
export async function resolveStripeCustomerId(
  userId: string,
  email: string | undefined,
  storedCustomerId: string | null
): Promise<string> {
  if (storedCustomerId) {
    try {
      const existing = await getStripe().customers.retrieve(storedCustomerId);
      if (!existing.deleted) {
        return existing.id;
      }
    } catch (error) {
      if (!isStripeMissingCustomerError(error)) {
        throw error;
      }
    }
  }

  return createAndPersistStripeCustomer(userId, email);
}

export function mapStripeStatus(status: string) {
  switch (status) {
    case "active":
      return "active";
    case "trialing":
      return "trialing";
    case "past_due":
      return "past_due";
    case "canceled":
    case "unpaid":
      return "canceled";
    default:
      return "none";
  }
}

export function getSubscriptionPeriod(subscription: Stripe.Subscription) {
  const item = subscription.items?.data?.[0];
  if (!item?.current_period_start || !item?.current_period_end) {
    throw new Error("Période d'abonnement introuvable.");
  }
  return {
    start: item.current_period_start,
    end: item.current_period_end,
  };
}

export async function applySubscriptionCanceled(userId: string) {
  const admin = getSupabaseAdmin();
  const { data: profile } = await admin
    .from("profiles")
    .select("subscription_started_at")
    .eq("id", userId)
    .single();

  const updates: Record<string, string | null> = {
    subscription_status: "canceled",
    updated_at: new Date().toISOString(),
  };

  if (shouldGrantCancelBonus(profile?.subscription_started_at as string | null)) {
    updates.premium_grace_until = computePremiumGraceUntil();
  } else {
    updates.premium_grace_until = null;
  }

  await admin.from("profiles").update(updates).eq("id", userId);
}

export async function upsertSubscription(userId: string, subscription: Stripe.Subscription) {
  const admin = getSupabaseAdmin();
  const status = mapStripeStatus(subscription.status);
  const period = getSubscriptionPeriod(subscription);
  const isLive = status === "active" || status === "trialing";

  const { data: existing } = await admin
    .from("profiles")
    .select("subscription_started_at, referred_by")
    .eq("id", userId)
    .single();

  const profilePatch: Record<string, string | null> = {
    subscription_status: status,
    subscription_current_period_end: new Date(period.end * 1000).toISOString(),
    updated_at: new Date().toISOString(),
  };

  if (isLive) {
    profilePatch.premium_grace_until = null;
    if (!existing?.subscription_started_at) {
      const trialStart = subscription.trial_start
        ? new Date(subscription.trial_start * 1000).toISOString()
        : new Date(period.start * 1000).toISOString();
      profilePatch.subscription_started_at = trialStart;
    }
  }

  await admin.from("subscriptions").upsert(
    {
      user_id: userId,
      stripe_subscription_id: subscription.id,
      status,
      price_eur: SUBSCRIPTION_PRICE_EUR,
      current_period_start: new Date(period.start * 1000).toISOString(),
      current_period_end: new Date(period.end * 1000).toISOString(),
      cancel_at_period_end: subscription.cancel_at_period_end,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "stripe_subscription_id" }
  );

  await admin.from("profiles").update(profilePatch).eq("id", userId);

  const isFirstActivation = isLive && !existing?.subscription_started_at;
  if (isFirstActivation) {
    await grantReferrerPremiumForRefereeSubscription(userId);
  }
}

export async function grantReferrerPremiumForRefereeSubscription(
  refereeId: string
): Promise<boolean> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin.rpc("grant_referrer_premium_for_referee_subscription", {
    p_referee_id: refereeId,
  });

  if (error) {
    console.error("grant_referrer_premium_for_referee_subscription:", error.message);
    return false;
  }

  return data === true;
}

export async function markReferralIntroRedeemed(userId: string) {
  const admin = getSupabaseAdmin();
  await admin
    .from("profiles")
    .update({
      referral_intro_redeemed: true,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId)
    .eq("referral_intro_eligible", true);
}

export async function getActiveStripeSubscription(userId: string) {
  const admin = getSupabaseAdmin();
  const { data } = await admin
    .from("subscriptions")
    .select("stripe_subscription_id, cancel_at_period_end")
    .eq("user_id", userId)
    .in("status", ["active", "trialing"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data;
}

export async function saveCancellationSurvey(
  userId: string,
  reason: string,
  outcome: "retained" | "cancelled"
) {
  const admin = getSupabaseAdmin();
  await admin.from("subscription_cancellation_surveys").insert({
    user_id: userId,
    reason,
    outcome,
  });
}
