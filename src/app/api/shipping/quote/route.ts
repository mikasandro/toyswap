import { NextResponse } from "next/server";
import { corsOptions, withCors } from "@/lib/cors";
import { getSupabaseAdmin, getSupabaseUserClient } from "@/lib/stripe-server";
import { quoteExchangeShipping } from "@/lib/shipping-server";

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

    const body = (await request.json()) as { exchangeId?: string; weightG?: number };
    if (!body.exchangeId) {
      return withCors(NextResponse.json({ error: "exchangeId requis." }, { status: 400 }));
    }

    const admin = getSupabaseAdmin();
    const { quote, shipment } = await quoteExchangeShipping(
      supabase,
      admin,
      body.exchangeId,
      user.id,
      body.weightG
    );

    if (!shipment) {
      return withCors(
        NextResponse.json({ error: "Expédition introuvable après devis." }, { status: 500 })
      );
    }

    return withCors(
      NextResponse.json({
        quote: {
          quoteId: quote.quoteId,
          costCents: quote.costCents,
          costEur: quote.costCents / 100,
          carrier: shipment.carrier,
          weightG: shipment.weight_g,
          estimatedDays: quote.estimatedDays,
          mock: quote.mock,
          provider: quote.provider,
        },
        shipmentId: shipment.id,
      })
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur devis";
    return withCors(NextResponse.json({ error: message }, { status: 500 }));
  }
}
