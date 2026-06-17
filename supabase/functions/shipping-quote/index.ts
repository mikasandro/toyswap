import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

/** Proxy vers l'API Next.js si configurée, sinon erreur explicite. */
serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const apiUrl = Deno.env.get("NEXTJS_API_URL")?.replace(/\/$/, "");
  if (!apiUrl) {
    return new Response(
      JSON.stringify({
        error:
          "Configurez NEXTJS_API_URL ou EXPO_PUBLIC_API_URL pour les devis port (voir docs/SHIPPING_SETUP.md).",
      }),
      { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  const authHeader = req.headers.get("Authorization");
  const body = await req.text();
  const response = await fetch(`${apiUrl}/api/shipping/quote`, {
    method: "POST",
    headers: {
      Authorization: authHeader ?? "",
      "Content-Type": "application/json",
    },
    body,
  });
  const data = await response.text();
  return new Response(data, {
    status: response.status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
