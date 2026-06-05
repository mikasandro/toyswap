import { NextResponse } from "next/server";
import { AdminAuthError, requireStaffUser } from "@/lib/admin-auth";
import { adminNotifyUser } from "@/lib/admin-notify-user";
import { corsOptions, withCors } from "@/lib/cors";
import { getSupabaseAdmin, getSupabaseUserClient } from "@/lib/stripe-server";

export function OPTIONS() {
  return corsOptions();
}

interface AdminMessageBody {
  targetUserId?: string;
  title?: string;
  body?: string;
  reportId?: string;
}

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get("Authorization");
    const supabaseUser = getSupabaseUserClient(authHeader);
    if (!supabaseUser) {
      return withCors(NextResponse.json({ error: "Non authentifié" }, { status: 401 }));
    }

    await requireStaffUser(supabaseUser);

    const { targetUserId, title, body, reportId } = (await request.json()) as AdminMessageBody;

    if (!targetUserId?.trim() || !title?.trim() || !body?.trim()) {
      return withCors(NextResponse.json({ error: "Paramètres manquants." }, { status: 400 }));
    }

    const admin = getSupabaseAdmin();
    await adminNotifyUser(admin, {
      targetUserId: targetUserId.trim(),
      title: title.trim(),
      body: body.trim(),
      reportId: reportId?.trim(),
    });

    if (reportId?.trim()) {
      const staffUser = await requireStaffUser(supabaseUser);
      await admin
        .from("reports")
        .update({
          status: "reviewed",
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
