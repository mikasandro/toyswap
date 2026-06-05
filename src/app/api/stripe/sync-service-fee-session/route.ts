import { NextResponse } from "next/server";
import { corsOptions, withCors } from "@/lib/cors";
import { getStripe, getSupabaseAdmin, getSupabaseUserClient } from "@/lib/stripe-server";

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

    const body = (await request.json()) as { sessionId?: string };
    if (!body.sessionId) {
      return withCors(NextResponse.json({ error: "sessionId requis." }, { status: 400 }));
    }

    const session = await getStripe().checkout.sessions.retrieve(body.sessionId);
    if (session.payment_status !== "paid") {
      return withCors(NextResponse.json({ error: "Paiement non confirmé." }, { status: 400 }));
    }

    const exchangeId = session.metadata?.exchange_id;
    if (!exchangeId || session.metadata?.payment_type !== "service_fee") {
      return withCors(NextResponse.json({ error: "Session invalide." }, { status: 400 }));
    }

    const payerId = session.metadata?.supabase_user_id ?? user.id;

    const admin = getSupabaseAdmin();
    const { data: exchange } = await admin
      .from("exchanges")
      .select("id, type, initiator_id, recipient_id")
      .eq("id", exchangeId)
      .single();

    if (!exchange) {
      return withCors(NextResponse.json({ error: "Échange introuvable." }, { status: 404 }));
    }
    if (exchange.initiator_id !== user.id && exchange.recipient_id !== user.id) {
      return withCors(NextResponse.json({ error: "Action non autorisée." }, { status: 403 }));
    }
    if (payerId !== user.id) {
      return withCors(NextResponse.json({ error: "Paiement non associé à votre compte." }, { status: 403 }));
    }

    const serviceFeeEur = Number(session.metadata?.service_fee_eur ?? 0.99);
    const now = new Date().toISOString();
    const updates: Record<string, string | number> = {
      updated_at: now,
    };

    if (payerId === exchange.initiator_id) {
      updates.initiator_service_fee_paid_at = now;
      updates.initiator_service_fee_eur = serviceFeeEur;
      if (exchange.type === "don") {
        updates.service_fee_paid_at = now;
        updates.service_fee_eur = serviceFeeEur;
      }
    } else if (payerId === exchange.recipient_id) {
      updates.recipient_service_fee_paid_at = now;
      updates.recipient_service_fee_eur = serviceFeeEur;
    } else {
      return withCors(NextResponse.json({ error: "Payeur invalide." }, { status: 400 }));
    }

    await admin.from("exchanges").update(updates).eq("id", exchangeId);

    return withCors(NextResponse.json({ exchangeId, paid: true }));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur Stripe";
    return withCors(NextResponse.json({ error: message }, { status: 500 }));
  }
}
