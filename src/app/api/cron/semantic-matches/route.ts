import { NextResponse } from "next/server";
import { isAuthorizedCron } from "@/lib/cron-auth";
import { runSemanticMatchBatch } from "@/lib/semantic-match-batch";
import { getSupabaseAdmin } from "@/lib/stripe-server";

export const runtime = "nodejs";
export const maxDuration = 300;

async function runSemanticMatchesCron() {
  const result = await runSemanticMatchBatch(getSupabaseAdmin());
  return NextResponse.json(result);
}

async function handleCron(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  try {
    return await runSemanticMatchesCron();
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
