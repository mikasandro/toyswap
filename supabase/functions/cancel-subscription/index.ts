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
      .select("subscription_status")
      .eq("id", user.id)
      .single();

    if (profile?.subscription_status !== "active" && profile?.subscription_status !== "trialing") {
      return new Response(JSON.stringify({ error: "Aucun abonnement actif." }), { status: 400 });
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
    const subscription = await stripe.subscriptions.update(subRow.stripe_subscription_id, {
      cancel_at_period_end: true,
    });

    const status =
      subscription.status === "active" || subscription.status === "trialing"
        ? subscription.status
        : "canceled";

    await admin.from("subscriptions").upsert(
      {
        user_id: user.id,
        stripe_subscription_id: subscription.id,
        status,
        price_eur: 2.99,
        current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
        current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
        cancel_at_period_end: subscription.cancel_at_period_end,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "stripe_subscription_id" }
    );

    await admin.from("subscription_cancellation_surveys").insert({
      user_id: user.id,
      reason,
      outcome: "cancelled",
    });

    return new Response(
      JSON.stringify({
        ok: true,
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
        currentPeriodEnd: subscription.current_period_end,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur Stripe";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
