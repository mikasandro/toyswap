import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import Stripe from "https://esm.sh/stripe@14.25.0?target=deno";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const stripeSecret = Deno.env.get("STRIPE_SECRET_KEY");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");

    if (!stripeSecret || !supabaseUrl || !supabaseAnonKey) {
      throw new Error("Configuration serveur Stripe/Supabase manquante.");
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Non authentifié" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Non authentifié" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const stripe = new Stripe(stripeSecret, { apiVersion: "2023-10-16" });

    const { data: profile } = await supabase
      .from("profiles")
      .select("email, stripe_customer_id, subscription_status")
      .eq("id", user.id)
      .single();

    if (profile?.subscription_status === "active" || profile?.subscription_status === "trialing") {
      return new Response(JSON.stringify({ error: "Vous êtes déjà abonné." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const serviceClient = createClient(
      supabaseUrl,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    let customerId = profile?.stripe_customer_id as string | null;
    let customerValid = false;

    if (customerId) {
      try {
        const existing = await stripe.customers.retrieve(customerId);
        customerValid = !existing.deleted;
      } catch (error) {
        const code =
          error && typeof error === "object" && "code" in error
            ? String((error as { code?: string }).code)
            : "";
        customerValid = code !== "resource_missing";
        if (customerValid) throw error;
      }
    }

    if (!customerId || !customerValid) {
      const customer = await stripe.customers.create({
        email: profile?.email ?? user.email ?? undefined,
        metadata: { supabase_user_id: user.id },
      });
      customerId = customer.id;
      await serviceClient
        .from("profiles")
        .update({ stripe_customer_id: customerId })
        .eq("id", user.id);
    }

    const priceId = Deno.env.get("STRIPE_PRICE_ID");
    const introCouponId =
      Deno.env.get("STRIPE_INTRO_COUPON_ID")?.trim() || "loopi_premier_mois_195";
    const trialDays = 14;

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      branding_settings: {
        display_name: "Loopi",
      },
      discounts: [{ coupon: introCouponId }],
      line_items: priceId
        ? [{ price: priceId, quantity: 1 }]
        : [
            {
              price_data: {
                currency: "eur",
                unit_amount: 299,
                recurring: { interval: "month" },
                product_data: {
                  name: "Loopi Illimité",
                  description: "Échanges illimités · frais de service offerts",
                },
              },
              quantity: 1,
            },
          ],
      success_url: "loopi://subscription/success?session_id={CHECKOUT_SESSION_ID}",
      cancel_url: "loopi://subscription/cancel",
      client_reference_id: user.id,
      metadata: { supabase_user_id: user.id },
      subscription_data: {
        trial_period_days: trialDays,
        metadata: { supabase_user_id: user.id },
      },
    });

    return new Response(JSON.stringify({ url: session.url }), {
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
