import type { ExchangeReview } from "@loopi/shared";
import { isWithinReviewWindow, REVIEW_WINDOW_DAYS } from "@loopi/shared";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { getAvatarPublicUrl } from "./profileService";

type ReviewRow = {
  id: string;
  exchange_id: string;
  reviewer_id: string;
  reviewee_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  reviewer?: {
    display_name: string;
    avatar_url: string | null;
  } | {
    display_name: string;
    avatar_url: string | null;
  }[] | null;
  exchange?: {
    type: "swap" | "don";
  } | {
    type: "swap" | "don";
  }[] | null;
};

function firstRelation<T>(value: T | T[] | null | undefined): T | undefined {
  if (!value) return undefined;
  return Array.isArray(value) ? value[0] : value;
}

function mapReviewRow(row: ReviewRow): ExchangeReview {
  const reviewer = firstRelation(row.reviewer);
  const exchange = firstRelation(row.exchange);
  return {
    id: row.id,
    exchangeId: row.exchange_id,
    reviewerId: row.reviewer_id,
    revieweeId: row.reviewee_id,
    rating: row.rating,
    comment: row.comment ?? undefined,
    createdAt: row.created_at,
    exchangeType: exchange?.type,
    reviewer: reviewer
      ? {
          displayName: reviewer.display_name,
          avatarUrl: reviewer.avatar_url
            ? getAvatarPublicUrl(reviewer.avatar_url)
            : undefined,
        }
      : undefined,
  };
}

const REVIEW_SELECT =
  "id, exchange_id, reviewer_id, reviewee_id, rating, comment, created_at, reviewer:profiles!exchange_reviews_reviewer_id_fkey(display_name, avatar_url), exchange:exchanges(type)";

export type PendingReview = {
  exchangeId: string;
  exchangeType: "swap" | "don";
  otherPartyName?: string;
  completedAt?: string;
};

export async function fetchMyReviewForExchange(
  exchangeId: string,
  reviewerId: string
): Promise<ExchangeReview | null> {
  if (!isSupabaseConfigured || !supabase) return null;

  const { data, error } = await supabase
    .from("exchange_reviews")
    .select(REVIEW_SELECT)
    .eq("exchange_id", exchangeId)
    .eq("reviewer_id", reviewerId)
    .maybeSingle();

  if (error) throw error;
  return data ? mapReviewRow(data as ReviewRow) : null;
}

export async function fetchUserReviews(
  userId: string,
  limit = 20,
  offset = 0
): Promise<ExchangeReview[]> {
  if (!isSupabaseConfigured || !supabase) return [];

  const { data, error } = await supabase
    .from("exchange_reviews")
    .select(REVIEW_SELECT)
    .eq("reviewee_id", userId)
    .eq("is_visible", true)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) throw error;
  return (data ?? []).map((row) => mapReviewRow(row as ReviewRow));
}

export async function fetchPendingReviews(userId: string): Promise<PendingReview[]> {
  if (!isSupabaseConfigured || !supabase) return [];

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - REVIEW_WINDOW_DAYS);

  const { data: exchanges, error: exchangesError } = await supabase
    .from("exchanges")
    .select(
      "id, type, completed_at, initiator_id, recipient_id, initiator:profiles!exchanges_initiator_id_fkey(display_name), recipient:profiles!exchanges_recipient_id_fkey(display_name)"
    )
    .eq("status", "completed")
    .or(`initiator_id.eq.${userId},recipient_id.eq.${userId}`)
    .gte("completed_at", cutoff.toISOString())
    .order("completed_at", { ascending: false });

  if (exchangesError) throw exchangesError;
  if (!exchanges?.length) return [];

  const exchangeIds = exchanges.map((e) => e.id);
  const { data: existingReviews, error: reviewsError } = await supabase
    .from("exchange_reviews")
    .select("exchange_id")
    .eq("reviewer_id", userId)
    .in("exchange_id", exchangeIds);

  if (reviewsError) throw reviewsError;

  const reviewedIds = new Set((existingReviews ?? []).map((r) => r.exchange_id));

  return exchanges
    .filter((e) => !reviewedIds.has(e.id) && isWithinReviewWindow(e.completed_at))
    .map((e) => {
      const isInitiator = e.initiator_id === userId;
      const other = isInitiator ? firstRelation(e.recipient) : firstRelation(e.initiator);
      return {
        exchangeId: e.id,
        exchangeType: e.type as "swap" | "don",
        otherPartyName: other?.display_name,
        completedAt: e.completed_at ?? undefined,
      };
    });
}

export async function submitExchangeReview(input: {
  exchangeId: string;
  rating: number;
  comment?: string;
}): Promise<ExchangeReview> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase non configuré.");
  }

  const { data, error } = await supabase.rpc("submit_exchange_review", {
    p_exchange_id: input.exchangeId,
    p_rating: input.rating,
    p_comment: input.comment?.trim() || null,
  });

  if (error) throw error;

  const review = await fetchMyReviewForExchange(input.exchangeId, data.reviewer_id);
  if (!review) throw new Error("Avis enregistré mais introuvable.");
  return review;
}

export async function reportReview(input: {
  reviewId: string;
  reason: string;
  details?: string;
}): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase non configuré.");
  }

  const { data: session } = await supabase.auth.getSession();
  const reporterId = session.session?.user?.id;
  if (!reporterId) throw new Error("Connectez-vous pour signaler un avis.");

  const { error } = await supabase.from("reports").insert({
    reporter_id: reporterId,
    target_type: "review",
    target_id: input.reviewId,
    reason: input.reason.trim(),
    details: input.details?.trim() || null,
  });

  if (error) throw error;
}

export async function countPendingReviews(userId: string): Promise<number> {
  const pending = await fetchPendingReviews(userId);
  return pending.length;
}
