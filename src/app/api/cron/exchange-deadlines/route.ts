import { NextResponse } from "next/server";
import { isAuthorizedCron } from "@/lib/cron-auth";
import { sendExpoPushToUser } from "@/lib/expo-push";
import { getSupabaseAdmin } from "@/lib/stripe-server";

interface DeadlineRow {
  user_id: string;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
}

async function runExchangeDeadlinesCron() {
  const admin = getSupabaseAdmin();
  const { data: rows, error } = await admin.rpc("process_exchange_shipment_deadlines");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const notifications = (rows ?? []) as DeadlineRow[];
  let pushSent = 0;

  for (const row of notifications) {
    const { data: profile } = await admin
      .from("profiles")
      .select("push_token")
      .eq("id", row.user_id)
      .single();

    const ok = await sendExpoPushToUser(
      profile?.push_token,
      row.title,
      row.body,
      row.data ?? undefined
    );
    if (ok) pushSent += 1;
  }

  return NextResponse.json({
    processed: notifications.length,
    pushSent,
  });
}

async function handleCron(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  try {
    return await runExchangeDeadlinesCron();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur serveur.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET(request: Request) {
  return handleCron(request);
}

export async function POST(request: Request) {
  return handleCron(request);
}
