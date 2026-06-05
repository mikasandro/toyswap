import { NextResponse } from "next/server";
import { corsOptions, withCors } from "@/lib/cors";
import { getStripe, getSupabaseUserClient, upsertSubscription } from "@/lib/stripe-server";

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

    const { sessionId } = await request.json();
    if (!sessionId) {
      return withCors(NextResponse.json({ error: "sessionId requis" }, { status: 400 }));
    }

    const session = await getStripe().checkout.sessions.retrieve(sessionId);
    if (session.client_reference_id !== user.id && session.metadata?.supabase_user_id !== user.id) {
      return withCors(NextResponse.json({ error: "Session invalide" }, { status: 403 }));
    }

    if (session.payment_status !== "paid" && session.status !== "complete") {
      return withCors(NextResponse.json({ status: "pending" }));
    }

    if (!session.subscription) {
      return withCors(NextResponse.json({ error: "Abonnement introuvable" }, { status: 400 }));
    }

    const subscription = await getStripe().subscriptions.retrieve(session.subscription as string, {
      expand: ["items.data"],
    });
    await upsertSubscription(user.id, subscription);

    return withCors(NextResponse.json({ status: subscription.status }));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur sync";
    return withCors(NextResponse.json({ error: message }, { status: 500 }));
  }
}
