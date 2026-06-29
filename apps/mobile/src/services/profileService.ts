import type { Profile } from "@loopi/shared";
import * as FileSystem from "expo-file-system/legacy";
import { supabase } from "../lib/supabase";
import { getErrorMessage } from "../utils/errors";

export interface UpdateProfileInput {
  displayName?: string;
  city?: string;
  postalCode?: string;
  latitude?: number;
  longitude?: number;
  geolocationEnabled?: boolean;
  bio?: string;
  marketingConsent?: boolean;
  avatarUrl?: string | null;
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function guessContentType(uri: string): string {
  const lower = uri.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".heic") || lower.endsWith(".heif")) return "image/heic";
  return "image/jpeg";
}

async function uriToUploadBody(uri: string): Promise<{ body: ArrayBuffer; contentType: string }> {
  const contentType = guessContentType(uri);

  if (uri.startsWith("http://") || uri.startsWith("https://") || uri.startsWith("blob:")) {
    const response = await fetch(uri);
    const blob = await response.blob();
    return { body: await blob.arrayBuffer(), contentType: blob.type || contentType };
  }

  const base64 = await FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return { body: base64ToArrayBuffer(base64), contentType };
}

export function getAvatarPublicUrl(storagePath: string): string {
  if (storagePath.startsWith("http") || storagePath.startsWith("file:")) {
    return storagePath;
  }
  if (!supabase) return storagePath;
  const { data } = supabase.storage.from("avatars").getPublicUrl(storagePath);
  return data.publicUrl;
}

export function mapProfileRow(data: {
  id: string;
  role?: Profile["role"];
  display_name: string;
  avatar_url: string | null;
  city: string | null;
  postal_code?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  geolocation_enabled?: boolean | null;
  bio?: string | null;
  points_total: number;
  subscription_status: Profile["subscriptionStatus"];
  premium_grace_until?: string | null;
  referral_premium_until?: string | null;
  leaderboard_premium_until?: string | null;
  referral_intro_eligible?: boolean | null;
  retention_offer_used?: boolean | null;
  subscription_started_at?: string | null;
  exchanges_this_month: number;
  donations_received_count?: number;
  referral_bonus_received_slots?: number | null;
  has_active_exchange: boolean;
  failed_shipments_streak?: number | null;
  suspended_until?: string | null;
  cancellation_count?: number | null;
  rating_average?: number | null;
  rating_count?: number | null;
}): Profile {
  return {
    id: data.id,
    role: data.role ?? "user",
    displayName: data.display_name,
    avatarUrl: data.avatar_url ?? undefined,
    city: data.city ?? undefined,
    postalCode: data.postal_code ?? undefined,
    latitude: data.latitude ?? undefined,
    longitude: data.longitude ?? undefined,
    geolocationEnabled: data.geolocation_enabled ?? undefined,
    bio: data.bio ?? undefined,
    pointsTotal: data.points_total,
    subscriptionStatus: data.subscription_status,
    premiumGraceUntil: data.premium_grace_until ?? undefined,
    referralPremiumUntil: data.referral_premium_until ?? undefined,
    leaderboardPremiumUntil: data.leaderboard_premium_until ?? undefined,
    referralIntroEligible: data.referral_intro_eligible ?? false,
    retentionOfferUsed: data.retention_offer_used ?? false,
    subscriptionStartedAt: data.subscription_started_at ?? undefined,
    exchangesThisMonth: data.exchanges_this_month,
    donationsReceivedCount: data.donations_received_count ?? 0,
    referralBonusReceivedSlots: data.referral_bonus_received_slots ?? 0,
    hasActiveExchange: data.has_active_exchange,
    failedShipmentsStreak: data.failed_shipments_streak ?? 0,
    suspendedUntil: data.suspended_until ?? undefined,
    cancellationCount: data.cancellation_count ?? 0,
    ratingAverage: data.rating_average != null ? Number(data.rating_average) : undefined,
    ratingCount: data.rating_count ?? 0,
  };
}

export const PROFILE_CORE_SELECT =
  "id, role, display_name, avatar_url, city, postal_code, latitude, longitude, geolocation_enabled, bio, points_total, subscription_status, exchanges_this_month, donations_received_count, has_active_exchange, rating_average, rating_count";

export const PROFILE_SELECT =
  `${PROFILE_CORE_SELECT}, premium_grace_until, referral_premium_until, leaderboard_premium_until, referral_intro_eligible, referral_bonus_received_slots, retention_offer_used, subscription_started_at, failed_shipments_streak, suspended_until, cancellation_count`;

function isMissingColumnError(error: unknown): boolean {
  const lower = getErrorMessage(error, "").toLowerCase();
  return lower.includes("column") && lower.includes("does not exist");
}

async function fetchProfileRow(
  userId: string,
  select: string
): Promise<Profile | null> {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select(select)
    .eq("id", userId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  return mapProfileRow(data);
}

export async function fetchProfileWithFallback(userId: string): Promise<Profile | null> {
  try {
    return await fetchProfileRow(userId, PROFILE_SELECT);
  } catch (error) {
    if (isMissingColumnError(error)) {
      return fetchProfileRow(userId, PROFILE_CORE_SELECT);
    }
    throw error;
  }
}

export async function fetchPublicProfile(userId: string): Promise<Profile | null> {
  return fetchProfileWithFallback(userId);
}

export async function syncProfileQuota(): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.rpc("ensure_my_monthly_quota_reset");
  if (error) {
    console.warn("Sync quota:", error.message);
  }
}

export async function updateProfile(userId: string, input: UpdateProfileInput): Promise<Profile | null> {
  if (!supabase) return null;

  const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.displayName != null) payload.display_name = input.displayName.trim();
  if (input.city != null) payload.city = input.city.trim();
  if (input.postalCode != null) payload.postal_code = input.postalCode.trim();
  if (input.latitude != null) payload.latitude = input.latitude;
  if (input.longitude != null) payload.longitude = input.longitude;
  if (input.geolocationEnabled != null) payload.geolocation_enabled = input.geolocationEnabled;
  if (input.bio != null) payload.bio = input.bio.trim();
  if (input.marketingConsent != null) payload.marketing_consent = input.marketingConsent;
  if (input.avatarUrl !== undefined) payload.avatar_url = input.avatarUrl;

  const { data, error } = await supabase
    .from("profiles")
    .update(payload)
    .eq("id", userId)
    .select(PROFILE_CORE_SELECT)
    .single();

  if (error || !data) throw error;

  return mapProfileRow(data);
}

export async function uploadProfileAvatar(userId: string, imageUri: string): Promise<Profile> {
  if (!supabase) {
    throw new Error("Supabase non configuré.");
  }

  const ext = guessContentType(imageUri) === "image/png" ? "png" : "jpg";
  const storagePath = `${userId}/avatar-${Date.now()}.${ext}`;
  const { body, contentType } = await uriToUploadBody(imageUri);

  const { error: uploadError } = await supabase.storage
    .from("avatars")
    .upload(storagePath, body, { contentType });

  if (uploadError) throw uploadError;

  const avatarUrl = getAvatarPublicUrl(storagePath);
  const profile = await updateProfile(userId, { avatarUrl });
  if (!profile) throw new Error("Impossible de mettre à jour la photo de profil.");
  return profile;
}

export async function removeProfileAvatar(userId: string): Promise<Profile> {
  if (!supabase) {
    throw new Error("Supabase non configuré.");
  }

  const profile = await updateProfile(userId, { avatarUrl: null });
  if (!profile) throw new Error("Impossible de supprimer la photo de profil.");
  return profile;
}
