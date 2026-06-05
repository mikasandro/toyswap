import { NextResponse } from "next/server";
import { corsOptions, withCors } from "@/lib/cors";
import { notifyAdminsOfListingReport } from "@/lib/notify-admin-report";
import { getSupabaseAdmin, getSupabaseUserClient } from "@/lib/stripe-server";

export function OPTIONS() {
  return corsOptions();
}

const ALLOWED_REASONS = new Set([
  "Contenu illégal",
  "Photo inappropriée",
  "Autre",
]);

interface ReportBody {
  listingId?: string;
  reason?: string;
  details?: string;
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

    const { listingId, reason, details } = (await request.json()) as ReportBody;
    if (!listingId || !reason?.trim()) {
      return withCors(NextResponse.json({ error: "Paramètres manquants." }, { status: 400 }));
    }

    if (!ALLOWED_REASONS.has(reason.trim())) {
      return withCors(NextResponse.json({ error: "Motif de signalement invalide." }, { status: 400 }));
    }

    const { data: listing } = await supabaseUser
      .from("listings")
      .select("id, owner_id, status, title")
      .eq("id", listingId)
      .single();

    if (!listing || listing.status !== "published") {
      return withCors(NextResponse.json({ error: "Annonce introuvable." }, { status: 404 }));
    }

    if (listing.owner_id === user.id) {
      return withCors(
        NextResponse.json({ error: "Vous ne pouvez pas signaler votre propre annonce." }, { status: 400 })
      );
    }

    const admin = getSupabaseAdmin();
    const { data: report, error } = await admin
      .from("reports")
      .insert({
        reporter_id: user.id,
        target_type: "listing",
        target_id: listingId,
        reason: reason.trim(),
        details: details?.trim() || null,
        status: "pending",
      })
      .select("id")
      .single();

    if (error) throw error;

    await notifyAdminsOfListingReport(admin, {
      reportId: report.id,
      listingId,
      listingTitle: listing.title ?? undefined,
      reason: reason.trim(),
    });

    return withCors(NextResponse.json({ ok: true }));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur serveur.";
    return withCors(NextResponse.json({ error: message }, { status: 500 }));
  }
}
