import { assertDeliveryMethod, type DeliveryMethod } from "../../../../../packages/shared/src/delivery";
import { NextResponse } from "next/server";
import { corsOptions, withCors } from "@/lib/cors";
import { quoteExchangeShippingOptions } from "@/lib/shipping-server";
import { getSupabaseAdmin, getSupabaseUserClient } from "@/lib/stripe-server";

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

    const body = (await request.json()) as {
      exchangeId?: string;
      weightG?: number;
      selectedCarrier?: DeliveryMethod;
    };

    if (!body.exchangeId) {
      return withCors(NextResponse.json({ error: "exchangeId requis." }, { status: 400 }));
    }

    const selectedCarrier = body.selectedCarrier
      ? assertDeliveryMethod(body.selectedCarrier)
      : undefined;

    const admin = getSupabaseAdmin();
    const result = await quoteExchangeShippingOptions(
      supabase,
      admin,
      body.exchangeId,
      user.id,
      undefined,
      body.weightG,
      selectedCarrier
    );

    return withCors(NextResponse.json(result));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur devis";
    return withCors(NextResponse.json({ error: message }, { status: 500 }));
  }
}
