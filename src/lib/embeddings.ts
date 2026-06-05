import { loadEnvConfig } from "@next/env";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isPremiumSubscription } from "@/lib/pricing";
import { embedWithFreeModel } from "@/lib/embeddings-free";

loadEnvConfig(process.cwd());

export const EMBEDDING_DIMENSIONS = 384;
export const OPENAI_EMBEDDING_MODEL = "text-embedding-3-small";

export type EmbeddingProvider = "openai" | "free";

export interface ListingEmbeddingSource {
  title: string;
  description: string;
  category: string;
  condition?: string;
  ageMin?: number;
  ageMax?: number;
  wantedDescription?: string | null;
}

export interface ListingEmbeddings {
  propose: number[];
  souhaite: number[] | null;
  model: EmbeddingProvider;
}

function getOpenAiApiKey(): string {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "OPENAI_API_KEY manquante — requise pour les embeddings OpenAI (abonnés Loopi Illimité)."
    );
  }
  return apiKey;
}

/** Choisit le modèle selon l'abonnement Loopi Illimité. */
export function resolveEmbeddingProvider(
  subscriptionStatus: string | null | undefined,
  premiumGraceUntil?: string | null
): EmbeddingProvider {
  return isPremiumSubscription(subscriptionStatus ?? undefined, premiumGraceUntil)
    ? "openai"
    : "free";
}

export function buildProposeEmbeddingText(listing: ListingEmbeddingSource): string {
  const parts = [
    listing.title.trim(),
    listing.description.trim(),
    `Catégorie : ${listing.category.replace(/_/g, " ")}`,
  ];

  if (listing.condition) {
    parts.push(`État : ${listing.condition.replace(/_/g, " ")}`);
  }

  if (listing.ageMin != null && listing.ageMax != null) {
    parts.push(`Âge : ${listing.ageMin}–${listing.ageMax} ans`);
  }

  return parts.filter(Boolean).join("\n");
}

export function buildSouhaiteEmbeddingText(wantedDescription?: string | null): string | null {
  const normalized = wantedDescription?.trim();
  return normalized && normalized.length >= 3 ? normalized : null;
}

export function formatPgVector(values: number[]): string {
  return `[${values.map((value) => Number(value.toFixed(8))).join(",")}]`;
}

interface OpenAiEmbeddingsResponse {
  data?: Array<{ embedding?: number[] }>;
  error?: { message?: string };
}

/** OpenAI text-embedding-3-small — qualité premium (abonnés). */
export async function embedWithOpenAI(text: string): Promise<number[]> {
  const normalized = text.trim();
  if (!normalized) {
    throw new Error("Texte vide — impossible de calculer un embedding OpenAI.");
  }

  const response = await fetch("https://api.openai.com/v1/embeddings", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${getOpenAiApiKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: OPENAI_EMBEDDING_MODEL,
      input: normalized,
      dimensions: EMBEDDING_DIMENSIONS,
    }),
  });

  const payload = (await response.json()) as OpenAiEmbeddingsResponse;
  if (!response.ok) {
    throw new Error(payload.error?.message ?? `OpenAI embeddings HTTP ${response.status}`);
  }

  const vector = payload.data?.[0]?.embedding;
  if (!vector || vector.length !== EMBEDDING_DIMENSIONS) {
    throw new Error("Réponse OpenAI embeddings invalide.");
  }

  return vector;
}

/** Point d'entrée unique — route vers OpenAI ou le modèle local gratuit. */
export async function embedText(text: string, provider: EmbeddingProvider): Promise<number[]> {
  switch (provider) {
    case "openai":
      return embedWithOpenAI(text);
    case "free":
      return embedWithFreeModel(text);
    default: {
      const _exhaustive: never = provider;
      return _exhaustive;
    }
  }
}

export async function generateListingEmbeddings(
  listing: ListingEmbeddingSource,
  provider: EmbeddingProvider
): Promise<ListingEmbeddings> {
  const proposeText = buildProposeEmbeddingText(listing);
  const souhaiteText = buildSouhaiteEmbeddingText(listing.wantedDescription);

  const propose = await embedText(proposeText, provider);
  const souhaite = souhaiteText ? await embedText(souhaiteText, provider) : null;

  return { propose, souhaite, model: provider };
}

export async function storeListingEmbeddings(
  admin: SupabaseClient,
  listingId: string,
  embeddings: ListingEmbeddings
): Promise<void> {
  const { error } = await admin
    .from("listings")
    .update({
      embedding_propose: formatPgVector(embeddings.propose),
      embedding_souhaite: embeddings.souhaite ? formatPgVector(embeddings.souhaite) : null,
      embedding_model: embeddings.model,
      updated_at: new Date().toISOString(),
    })
    .eq("id", listingId);

  if (error) {
    throw new Error(error.message);
  }
}

/** Lit l'abonnement du propriétaire, calcule et persiste les embeddings. */
export async function generateAndStoreListingEmbeddings(
  admin: SupabaseClient,
  listingId: string
): Promise<ListingEmbeddings> {
  const { data: listing, error: listingError } = await admin
    .from("listings")
    .select(
      "id, owner_id, title, description, category, condition, age_min, age_max, wanted_description"
    )
    .eq("id", listingId)
    .single();

  if (listingError || !listing) {
    throw new Error("Annonce introuvable.");
  }

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("subscription_status, premium_grace_until")
    .eq("id", listing.owner_id)
    .single();

  if (profileError || !profile) {
    throw new Error("Profil propriétaire introuvable.");
  }

  const provider = resolveEmbeddingProvider(
    profile.subscription_status,
    profile.premium_grace_until
  );
  const embeddings = await generateListingEmbeddings(
    {
      title: listing.title,
      description: listing.description,
      category: listing.category,
      condition: listing.condition,
      ageMin: listing.age_min,
      ageMax: listing.age_max,
      wantedDescription: listing.wanted_description,
    },
    provider
  );

  await storeListingEmbeddings(admin, listingId, embeddings);
  return embeddings;
}
