import { NextResponse } from "next/server";
import { corsOptions, withCors } from "@/lib/cors";
import {
  embedText,
  formatPgVector,
  resolveEmbeddingProvider,
} from "@/lib/embeddings";
import { getSupabaseAdmin, getSupabaseUserClient } from "@/lib/stripe-server";

export const runtime = "nodejs";
export const maxDuration = 60;

export function OPTIONS() {
  return corsOptions();
}

async function resolveSearchEmbeddingProvider(request: Request) {
  const authHeader = request.headers.get("Authorization");
  const supabaseUser = getSupabaseUserClient(authHeader);
  if (!supabaseUser) {
    return "free" as const;
  }

  const {
    data: { user },
  } = await supabaseUser.auth.getUser();
  if (!user) {
    return "free" as const;
  }

  const { data: profile } = await getSupabaseAdmin()
    .from("profiles")
    .select("subscription_status, premium_grace_until")
    .eq("id", user.id)
    .maybeSingle();

  return resolveEmbeddingProvider(profile?.subscription_status, profile?.premium_grace_until);
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const rawQuery = url.searchParams.get("q")?.trim() ?? "";
    const category = url.searchParams.get("category");
    const categoriesParam = url.searchParams.get("categories");
    const gender = url.searchParams.get("gender");
    const isDonationOnlyParam = url.searchParams.get("isDonationOnly");
    const topK = Number.parseInt(url.searchParams.get("topK") ?? "50", 10);

    if (rawQuery.length < 2) {
      return withCors(NextResponse.json({ error: "Requête de recherche trop courte." }, { status: 400 }));
    }

    const provider = await resolveSearchEmbeddingProvider(request);
    const queryEmbedding = await embedText(rawQuery, provider);
    const admin = getSupabaseAdmin();

    const rpcArgs: {
      p_query_embedding: string;
      p_category?: string;
      p_top_k: number;
    } = {
      p_query_embedding: formatPgVector(queryEmbedding),
      p_top_k: topK,
    };

    if (category) {
      rpcArgs.p_category = category;
    }

    const { data: searchRows, error: searchError } = await admin.rpc(
      "search_listings_by_embedding",
      rpcArgs
    );

    if (searchError) {
      throw new Error(searchError.message);
    }

    const rows = searchRows ?? [];
    if (rows.length === 0) {
      return withCors(NextResponse.json({ listings: [], model: provider }));
    }

    const listingIds = rows.map((row: { listing_id: string }) => row.listing_id);
    const scoreById = new Map(
      rows.map((row: { listing_id: string; similarity: number }) => [
        row.listing_id,
        Number(row.similarity),
      ])
    );

    const { data: listings, error: listingsError } = await admin
      .from("listings")
      .select(
        `
        id, owner_id, title, description, category, condition,
        age_min, age_max, is_donation_only, listing_gender, status,
        listing_photos ( storage_path, sort_order ),
        profiles!listings_owner_id_fkey ( display_name, city, avatar_url, latitude, longitude )
      `
      )
      .in("id", listingIds)
      .eq("status", "published");

    if (listingsError) {
      throw new Error(listingsError.message);
    }

    const supabaseUrl = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
    const categoryFilter = categoriesParam
      ? categoriesParam.split(",").map((value) => value.trim()).filter(Boolean)
      : null;

    const results = (listings ?? [])
      .map((listing) => {
        const photos = (listing.listing_photos ?? [])
          .sort(
            (a: { sort_order: number }, b: { sort_order: number }) =>
              a.sort_order - b.sort_order
          )
          .map(
            (photo: { storage_path: string }) =>
              `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/listing-photos/${photo.storage_path}`
          );

        const profileRow = Array.isArray(listing.profiles)
          ? listing.profiles[0]
          : listing.profiles;

        return {
          id: listing.id,
          ownerId: listing.owner_id,
          title: listing.title,
          description: listing.description,
          category: listing.category,
          condition: listing.condition,
          ageMin: listing.age_min,
          ageMax: listing.age_max,
          isDonationOnly: listing.is_donation_only,
          gender:
            listing.listing_gender === "boy" || listing.listing_gender === "girl"
              ? listing.listing_gender
              : undefined,
          status: listing.status,
          photos,
          owner: profileRow
            ? {
                displayName: profileRow.display_name,
                city: profileRow.city ?? undefined,
                avatarUrl: profileRow.avatar_url ?? undefined,
                latitude: profileRow.latitude,
                longitude: profileRow.longitude,
              }
            : undefined,
          semanticScore: (scoreById.get(listing.id) ?? 0) as number,
        };
      })
      .filter((listing) => {
        if (categoryFilter?.length && !categoryFilter.includes(listing.category)) {
          return false;
        }
        if (gender && listing.gender !== gender) {
          return false;
        }
        if (isDonationOnlyParam === "1" && !listing.isDonationOnly) {
          return false;
        }
        if (isDonationOnlyParam === "0" && listing.isDonationOnly) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.semanticScore - a.semanticScore);

    return withCors(
      NextResponse.json({
        listings: results,
        model: provider,
      })
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur serveur.";
    return withCors(NextResponse.json({ error: message }, { status: 500 }));
  }
}
