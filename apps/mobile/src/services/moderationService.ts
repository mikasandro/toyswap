import type { ListingReport, ListingReportDetail, ReportStatus } from "@loopi/shared";
import Constants from "expo-constants";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { getPhotoPublicUrl } from "./listingService";

const apiBaseUrl =
  Constants.expoConfig?.extra?.apiUrl ||
  process.env.EXPO_PUBLIC_API_URL ||
  "";

async function getAccessToken(): Promise<string> {
  if (!supabase) throw new Error("Supabase non configuré.");
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.access_token) {
    throw new Error("Connectez-vous pour publier une annonce.");
  }
  return data.session.access_token;
}

export interface ModerationResponse {
  approved: boolean;
  message?: string;
  listingId?: string;
}

async function parseApiResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  if (!text.trim()) {
    throw new Error("Réponse serveur vide. Vérifiez que Next.js tourne (npm run dev).");
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    const preview = text.replace(/\s+/g, " ").slice(0, 120);
    if (text.startsWith("<!DOCTYPE") || text.startsWith("<html")) {
      throw new Error(
        "L'API Next.js a renvoyé une erreur HTML. Relancez le serveur (npm run dev) et vérifiez EXPO_PUBLIC_API_URL."
      );
    }
    throw new Error(`Réponse serveur invalide : ${preview}`);
  }
}

export async function moderateListing(listingId: string): Promise<ModerationResponse> {
  if (!apiBaseUrl) {
    throw new Error("Configurez EXPO_PUBLIC_API_URL pour activer la modération.");
  }

  const token = await getAccessToken();
  const response = await fetch(`${apiBaseUrl.replace(/\/$/, "")}/api/listings/moderate`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ listingId }),
  });

  const data = await parseApiResponse<
    ModerationResponse & { error?: string; flags?: string[] }
  >(response);

  if (!response.ok) {
    throw new Error(data.error || "Modération indisponible.");
  }

  if (!data.approved) {
    return {
      approved: false,
      message:
        data.message ??
        "Publication refusée : photos ou texte non conformes aux règles Loopi (jouets et articles enfant).",
    };
  }

  return { approved: true, listingId: data.listingId ?? listingId };
}

export async function reportListing(input: {
  listingId: string;
  reason: string;
  details?: string;
}): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase non configuré.");
  }

  if (!REPORT_REASONS.includes(input.reason as ReportReason)) {
    throw new Error("Motif de signalement invalide.");
  }

  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  const userId = sessionData.session?.user?.id;
  if (sessionError || !userId) {
    throw new Error("Connectez-vous pour signaler une annonce.");
  }

  const { data: listing, error: listingError } = await supabase
    .from("listings")
    .select("id, owner_id, status")
    .eq("id", input.listingId)
    .single();

  if (listingError || !listing || listing.status !== "published") {
    throw new Error("Annonce introuvable.");
  }

  if (listing.owner_id === userId) {
    throw new Error("Vous ne pouvez pas signaler votre propre annonce.");
  }

  const { error } = await supabase.from("reports").insert({
    reporter_id: userId,
    target_type: "listing",
    target_id: input.listingId,
    reason: input.reason.trim(),
    details: input.details?.trim() || null,
    status: "pending",
  });

  if (error) {
    throw new Error(error.message || "Signalement impossible.");
  }
}

export const REPORT_REASONS = [
  "Contenu illégal",
  "Photo inappropriée",
  "Autre",
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

export async function fetchPendingReports(limit = 50): Promise<ListingReport[]> {
  if (!isSupabaseConfigured || !supabase) return [];

  const { data, error } = await supabase
    .from("reports")
    .select("id, reporter_id, target_id, reason, details, status, created_at")
    .eq("target_type", "listing")
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message || "Impossible de charger les signalements.");

  const rows = data ?? [];
  if (rows.length === 0) return [];

  const listingIds = [...new Set(rows.map((r) => r.target_id))];
  const { data: listings } = await supabase
    .from("listings")
    .select("id, title")
    .in("id", listingIds);

  const titles = new Map((listings ?? []).map((l) => [l.id, l.title as string]));

  return rows.map((row) => ({
    id: row.id,
    reporterId: row.reporter_id,
    listingId: row.target_id,
    listingTitle: titles.get(row.target_id),
    reason: row.reason,
    details: row.details ?? undefined,
    status: row.status as ReportStatus,
    createdAt: row.created_at,
  }));
}

export async function fetchReportById(reportId: string): Promise<ListingReportDetail | null> {
  if (!isSupabaseConfigured || !supabase) return null;

  const { data: row, error } = await supabase
    .from("reports")
    .select("id, reporter_id, target_id, reason, details, status, created_at")
    .eq("id", reportId)
    .eq("target_type", "listing")
    .maybeSingle();

  if (error) throw new Error(error.message || "Impossible de charger les signalements.");
  if (!row) return null;

  const [{ data: listing }, { data: reporter }] = await Promise.all([
    supabase
      .from("listings")
      .select(
        `
        id, title, owner_id,
        listing_photos ( storage_path, sort_order )
      `
      )
      .eq("id", row.target_id)
      .maybeSingle(),
    supabase.from("profiles").select("display_name").eq("id", row.reporter_id).maybeSingle(),
  ]);

  const listingPhotos = (listing?.listing_photos ?? [])
    .sort(
      (a: { sort_order: number }, b: { sort_order: number }) => a.sort_order - b.sort_order
    )
    .map((photo: { storage_path: string }) => getPhotoPublicUrl(photo.storage_path));

  let listingOwnerName: string | undefined;
  if (listing?.owner_id) {
    const { data: owner } = await supabase
      .from("profiles")
      .select("display_name")
      .eq("id", listing.owner_id)
      .maybeSingle();
    listingOwnerName = owner?.display_name ?? undefined;
  }

  return {
    id: row.id,
    reporterId: row.reporter_id,
    listingId: row.target_id,
    listingTitle: listing?.title ?? undefined,
    listingOwnerId: listing?.owner_id ?? "",
    listingOwnerName,
    listingPhotos: listingPhotos.length > 0 ? listingPhotos : undefined,
    reporterName: reporter?.display_name ?? undefined,
    reason: row.reason,
    details: row.details ?? undefined,
    status: row.status as ReportStatus,
    createdAt: row.created_at,
  };
}

async function adminPost<T>(path: string, body: Record<string, string>): Promise<T> {
  if (!apiBaseUrl) {
    throw new Error("Configurez EXPO_PUBLIC_API_URL pour les actions admin.");
  }

  const token = await getAccessToken();
  const response = await fetch(`${apiBaseUrl.replace(/\/$/, "")}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const data = await parseApiResponse<T & { error?: string }>(response);
  if (!response.ok) {
    throw new Error(data.error || "Action admin impossible.");
  }
  return data;
}

export async function adminSendUserMessage(input: {
  targetUserId: string;
  title: string;
  body: string;
  reportId?: string;
}): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase non configuré.");
  }

  const { error } = await supabase.rpc("staff_send_user_message", {
    p_target_user_id: input.targetUserId,
    p_title: input.title,
    p_body: input.body,
    p_report_id: input.reportId ?? null,
  });

  if (error) {
    throw new Error(error.message || "Envoi impossible.");
  }
}

export async function adminDeleteListing(input: {
  listingId: string;
  reportId?: string;
}): Promise<"deleted" | "archived"> {
  const data = await adminPost<{ outcome: "deleted" | "archived" }>("/api/admin/delete-listing", {
    listingId: input.listingId,
    ...(input.reportId ? { reportId: input.reportId } : {}),
  });
  return data.outcome;
}

export async function adminDeleteUserAccount(input: {
  userId: string;
  reportId?: string;
}): Promise<void> {
  await adminPost("/api/admin/delete-account", {
    userId: input.userId,
    ...(input.reportId ? { reportId: input.reportId } : {}),
  });
}

export async function markReportReviewed(reportId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase non configuré.");
  }

  const { data: session } = await supabase.auth.getSession();
  const reviewerId = session.session?.user?.id;
  if (!reviewerId) {
    throw new Error("Connectez-vous pour traiter un signalement.");
  }

  const { error } = await supabase
    .from("reports")
    .update({
      status: "reviewed",
      reviewed_by: reviewerId,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", reportId);

  if (error) throw new Error(error.message || "Impossible de charger les signalements.");
}
