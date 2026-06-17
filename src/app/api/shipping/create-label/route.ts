import { NextResponse } from "next/server";
import { corsOptions, withCors } from "@/lib/cors";
import { getSupabaseAdmin, getSupabaseUserClient } from "@/lib/stripe-server";
import { createExchangeShippingLabel } from "@/lib/shipping-server";

export function OPTIONS() {
  return corsOptions();
}

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get("Authorization");
    const supabase = getSupabaseUserClient(authHeader);
    if (!supabase) {
      return withCors(NextResponse.json({ error: "Non authentifié" }, { status: 401 }));
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return withCors(NextResponse.json({ error: "Non authentifié" }, { status: 401 }));
    }

    const body = (await request.json()) as { exchangeId?: string };
    if (!body.exchangeId) {
      return withCors(NextResponse.json({ error: "exchangeId requis." }, { status: 400 }));
    }

    const admin = getSupabaseAdmin();
    const result = await createExchangeShippingLabel(
      supabase,
      admin,
      body.exchangeId,
      user.id
    );

    return withCors(NextResponse.json(result));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur bordereau";
    return withCors(NextResponse.json({ error: message }, { status: 500 }));
  }
}
