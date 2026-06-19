import { NextResponse } from "next/server";
import { corsOptions, withCors } from "@/lib/cors";
import { sendExpoPushToUser } from "@/lib/expo-push";
import { getSupabaseAdmin, getSupabaseUserClient } from "@/lib/stripe-server";

export function OPTIONS() {
  return corsOptions();
}

interface PushSendBody {
  targetUserId?: string;
  title?: string;
  body?: string;
  data?: Record<string, unknown>;
}

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get("Authorization");
    const supabaseUser = getSupabaseUserClient(authHeader);
    if (!supabaseUser) {
      return withCors(NextResponse.json({ error: "Non authentifié" }, { status: 401 }));
    }

    const {
      data: { user },
    } = await supabaseUser.auth.getUser();
    if (!user) {
      return withCors(NextResponse.json({ error: "Non authentifié" }, { status: 401 }));
    }

    const payload = (await request.json()) as PushSendBody;
    const { targetUserId, title, body, data } = payload;

    if (!targetUserId || !title?.trim() || !body?.trim()) {
      return withCors(NextResponse.json({ error: "Paramètres manquants." }, { status: 400 }));
    }

    const exchangeId = typeof data?.exchangeId === "string" ? data.exchangeId : null;
    if (exchangeId) {
      const { data: exchange } = await supabaseUser
        .from("exchanges")
        .select("initiator_id, recipient_id")
        .eq("id", exchangeId)
        .single();

      if (
        !exchange ||
        (exchange.initiator_id !== user.id && exchange.recipient_id !== user.id) ||
        (exchange.initiator_id !== targetUserId && exchange.recipient_id !== targetUserId)
      ) {
        return withCors(NextResponse.json({ error: "Action non autorisée." }, { status: 403 }));
      }
    } else if (targetUserId !== user.id) {
      return withCors(NextResponse.json({ error: "Action non autorisée." }, { status: 403 }));
    }

    const admin = getSupabaseAdmin();
    const { data: profile } = await admin
      .from("profiles")
      .select("push_token")
      .eq("id", targetUserId)
      .single();

    const sent = await sendExpoPushToUser(profile?.push_token, title.trim(), body.trim(), data);

    if (sent) {
      await admin
        .from("notifications")
        .update({ push_dispatched_at: new Date().toISOString() })
        .eq("user_id", targetUserId)
        .eq("title", title.trim())
        .is("push_dispatched_at", null)
        .gte("created_at", new Date(Date.now() - 10 * 60 * 1000).toISOString());
    }

    return withCors(NextResponse.json({ sent, hasToken: Boolean(profile?.push_token) }));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur serveur.";
    return withCors(NextResponse.json({ error: message }, { status: 500 }));
  }
}
