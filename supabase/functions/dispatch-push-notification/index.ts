import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const EXCHANGE_PUSH_TYPES = new Set([
  "exchange_requested",
  "exchange_accepted",
  "exchange_validation_pending",
  "exchange_awaiting_shipment",
  "exchange_shipped",
  "exchange_completed",
  "review_pending",
  "exchange_cancelled",
]);

async function sendExpoPush(
  pushToken: string,
  title: string,
  body: string,
  data?: Record<string, unknown>
): Promise<boolean> {
  if (!pushToken.startsWith("ExponentPushToken[")) return false;

  const response = await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Accept-Encoding": "gzip, deflate",
      "Content-Type": "application/json",
    },
    body: JSON.stringify([
      {
        to: pushToken,
        title,
        body,
        data,
        sound: "default",
      },
    ]),
  });

  if (!response.ok) return false;
  const payload = await response.json();
  const ticket = payload?.data?.[0];
  return ticket?.status === "ok";
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) {
      throw new Error("Configuration Supabase manquante.");
    }

    const payload = (await req.json()) as {
      userId?: string;
      title?: string;
      body?: string;
      data?: Record<string, unknown>;
      notificationId?: string;
      record?: {
        id?: string;
        user_id?: string;
        title?: string;
        body?: string;
        data?: Record<string, unknown>;
      };
    };

    const record = payload.record;
    const userId = payload.userId ?? record?.user_id;
    const title = payload.title ?? record?.title;
    const body = payload.body ?? record?.body;
    const data = payload.data ?? record?.data ?? {};
    const notificationId = payload.notificationId ?? record?.id;

    if (!userId || !title?.trim() || !body?.trim()) {
      return new Response(JSON.stringify({ error: "userId, title et body requis." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const type = typeof data.type === "string" ? data.type : "";
    if (!EXCHANGE_PUSH_TYPES.has(type)) {
      return new Response(JSON.stringify({ sent: false, reason: "skipped_type" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);

    if (notificationId) {
      const { data: existing } = await admin
        .from("notifications")
        .select("push_dispatched_at")
        .eq("id", notificationId)
        .maybeSingle();

      if (existing?.push_dispatched_at) {
        return new Response(JSON.stringify({ sent: false, reason: "already_sent" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const { data: profile } = await admin
      .from("profiles")
      .select("push_token")
      .eq("id", userId)
      .single();

    const sent = await sendExpoPush(
      profile?.push_token ?? "",
      title.trim(),
      body.trim(),
      data
    );

    if (sent && notificationId) {
      await admin
        .from("notifications")
        .update({ push_dispatched_at: new Date().toISOString() })
        .eq("id", notificationId)
        .is("push_dispatched_at", null);
    }

    return new Response(JSON.stringify({ sent, hasToken: Boolean(profile?.push_token) }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur push";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
