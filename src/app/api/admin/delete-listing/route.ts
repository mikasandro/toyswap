import { NextResponse } from "next/server";
import { AdminAuthError, requireStaffUser } from "@/lib/admin-auth";
import { adminDeleteListing } from "@/lib/admin-delete-listing";
import { corsOptions, withCors } from "@/lib/cors";
import { getSupabaseAdmin, getSupabaseUserClient } from "@/lib/stripe-server";

export function OPTIONS() {
  return corsOptions();
}

interface DeleteListingBody {
  listingId?: string;
  reportId?: string;
}

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get("Authorization");
    const supabaseUser = getSupabaseUserClient(authHeader);
    if (!supabaseUser) {
      return withCors(NextResponse.json({ error: "Non authentifié" }, { status: 401 }));
    }

    const staffUser = await requireStaffUser(supabaseUser);
    const { listingId, reportId } = (await request.json()) as DeleteListingBody;

    if (!listingId?.trim()) {
      return withCors(NextResponse.json({ error: "listingId requis." }, { status: 400 }));
    }

    const admin = getSupabaseAdmin();
    const outcome = await adminDeleteListing(admin, listingId.trim());

    if (reportId?.trim()) {
      await admin
        .from("reports")
        .update({
          status: "action_taken",
          reviewed_by: staffUser.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", reportId.trim());
    }

    return withCors(NextResponse.json({ ok: true, outcome }));
  } catch (error) {
    if (error instanceof AdminAuthError) {
      return withCors(NextResponse.json({ error: error.message }, { status: error.status }));
    }
    const message = error instanceof Error ? error.message : "Erreur serveur.";
    return withCors(NextResponse.json({ error: message }, { status: 500 }));
  }
}
