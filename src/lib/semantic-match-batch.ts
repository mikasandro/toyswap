import type { SupabaseClient } from "@supabase/supabase-js";
import { generateAndStoreListingEmbeddings } from "@/lib/embeddings";

const DEFAULT_EMBED_BATCH_LIMIT = 25;
const DEFAULT_MATCH_TOP_K = 30;

function getEmbedBatchLimit(): number {
  const raw = process.env.SEMANTIC_EMBED_BATCH_LIMIT;
  const parsed = raw ? Number.parseInt(raw, 10) : DEFAULT_EMBED_BATCH_LIMIT;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_EMBED_BATCH_LIMIT;
}

function getMatchTopK(): number {
  const raw = process.env.SEMANTIC_MATCH_TOP_K;
  const parsed = raw ? Number.parseInt(raw, 10) : DEFAULT_MATCH_TOP_K;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_MATCH_TOP_K;
}

export interface SemanticMatchBatchResult {
  embeddingsProcessed: number;
  embeddingsFailed: number;
  matchesStored: number;
  topK: number;
}

/** Génère les embeddings manquants pour les annonces publiées. */
export async function backfillListingEmbeddings(
  admin: SupabaseClient,
  limit = getEmbedBatchLimit()
): Promise<{ processed: number; failed: number }> {
  const { data: listings, error } = await admin
    .from("listings")
    .select("id")
    .eq("status", "published")
    .is("embedding_propose", null)
    .order("published_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(error.message);
  }

  let processed = 0;
  let failed = 0;

  for (const listing of listings ?? []) {
    try {
      await generateAndStoreListingEmbeddings(admin, listing.id);
      processed += 1;
    } catch (cause) {
      failed += 1;
      console.error(`[semantic-match-batch] embedding ${listing.id} failed`, cause);
    }
  }

  return { processed, failed };
}

/** Recalcule les meilleurs matchs sémantiques via pgvector (RPC Postgres). */
export async function refreshSemanticMatches(
  admin: SupabaseClient,
  topK = getMatchTopK()
): Promise<number> {
  const { data, error } = await admin.rpc("refresh_listing_semantic_matches", {
    p_top_k: topK,
  });

  if (error) {
    throw new Error(error.message);
  }

  return typeof data === "number" ? data : 0;
}

/** Pipeline batch : embeddings manquants puis recalcul des matchs. */
export async function runSemanticMatchBatch(
  admin: SupabaseClient
): Promise<SemanticMatchBatchResult> {
  const topK = getMatchTopK();
  const { processed, failed } = await backfillListingEmbeddings(admin);
  const matchesStored = await refreshSemanticMatches(admin, topK);

  return {
    embeddingsProcessed: processed,
    embeddingsFailed: failed,
    matchesStored,
    topK,
  };
}
