import { NextResponse } from "next/server";
import { AdminAuthError, requireStaffUser } from "@/lib/admin-auth";
import { corsOptions, withCors } from "@/lib/cors";
import { getSupabaseAdmin, getSupabaseUserClient } from "@/lib/stripe-server";

export function OPTIONS() {
  return corsOptions();
}

interface DeleteAccountBody {
  userId?: string;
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
    const { userId, reportId } = (await request.json()) as DeleteAccountBody;

    if (!userId?.trim()) {
      return withCors(NextResponse.json({ error: "userId requis." }, { status: 400 }));
    }

    if (userId.trim() === staffUser.id) {
      return withCors(
        NextResponse.json({ error: "Vous ne pouvez pas supprimer votre propre compte ici." }, { status: 400 })
      );
    }

    const admin = getSupabaseAdmin();

    const { data: targetProfile } = await admin
      .from("profiles")
      .select("role")
      .eq("id", userId.trim())
      .single();

    if (targetProfile?.role === "admin" || targetProfile?.role === "moderator") {
      return withCors(
        NextResponse.json({ error: "Impossible de supprimer un compte administrateur." }, { status: 400 })
      );
    }

    const { error: deleteError } = await admin.auth.admin.deleteUser(userId.trim());
    if (deleteError) throw deleteError;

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

    return withCors(NextResponse.json({ ok: true }));
  } catch (error) {
    if (error instanceof AdminAuthError) {
      return withCors(NextResponse.json({ error: error.message }, { status: error.status }));
    }
    const message = error instanceof Error ? error.message : "Erreur serveur.";
    return withCors(NextResponse.json({ error: message }, { status: 500 }));
  }
}
