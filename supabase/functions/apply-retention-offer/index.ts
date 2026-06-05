import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import Stripe from "https://esm.sh/stripe@14.25.0?target=deno";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const VALID_REASONS = new Set([
  "too_expensive",
  "not_enough_exchanges",
  "found_alternative",
  "temporary_break",
  "other",
]);

const RETENTION_COUPON_ID = "loopi_retention_290";
const RETENTION_DISCOUNT_CENTS = 100;

async function resolveRetentionCouponId(stripe: Stripe): Promise<string> {
  const fromEnv = Deno.env.get("STRIPE_RETENTION_COUPON_ID")?.trim();
  if (fromEnv) return fromEnv;
  try {
    const existing = await stripe.coupons.retrieve(RETENTION_COUPON_ID);
    if (!existing.deleted) return existing.id;
  } catch {
    // création ci-dessous
  }
  const created = await stripe.coupons.create({
    id: RETENTION_COUPON_ID,
    amount_off: RETENTION_DISCOUNT_CENTS,
    currency: "eur",
    duration: "once",
    name: "Offre rétention — 1 mois à 2,90 €",
  });
  return created.id;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const stripeSecret = Deno.env.get("STRIPE_SECRET_KEY");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!stripeSecret || !supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      throw new Error("Configuration serveur manquante.");
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Non authentifié" }), { status: 401 });
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: "Non authentifié" }), { status: 401 });
    }

    const { reason } = await req.json();
    if (!reason || !VALID_REASONS.has(reason)) {
      return new Response(JSON.stringify({ error: "Motif de résiliation invalide." }), { status: 400 });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);
    const { data: profile } = await admin
      .from("profiles")
      .select("subscription_status, retention_offer_used")
      .eq("id", user.id)
      .single();

    if (profile?.subscription_status !== "active" && profile?.subscription_status !== "trialing") {
      return new Response(JSON.stringify({ error: "Aucun abonnement actif." }), { status: 400 });
    }
    if (profile?.retention_offer_used) {
      return new Response(JSON.stringify({ error: "Offre de rétention déjà utilisée." }), { status: 400 });
    }

    const { data: subRow } = await admin
      .from("subscriptions")
      .select("stripe_subscription_id")
      .eq("user_id", user.id)
      .in("status", ["active", "trialing"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!subRow?.stripe_subscription_id) {
      return new Response(JSON.stringify({ error: "Abonnement Stripe introuvable." }), { status: 404 });
    }

    const stripe = new Stripe(stripeSecret, { apiVersion: "2023-10-16" });
    const couponId = await resolveRetentionCouponId(stripe);
    await stripe.subscriptions.update(subRow.stripe_subscription_id, {
      discounts: [{ coupon: couponId }],
      cancel_at_period_end: false,
    });

    await admin
      .from("profiles")
      .update({ retention_offer_used: true, updated_at: new Date().toISOString() })
      .eq("id", user.id);

    await admin.from("subscription_cancellation_surveys").insert({
      user_id: user.id,
      reason,
      outcome: "retained",
    });

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur Stripe";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
