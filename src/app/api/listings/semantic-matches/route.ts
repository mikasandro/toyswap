import { NextResponse } from "next/server";
import { corsOptions, withCors } from "@/lib/cors";
import { generateAndStoreListingEmbeddings } from "@/lib/embeddings";
import {
  FREE_SEMANTIC_MATCHES_LIMIT,
  getSemanticMatchTopK,
  isPremiumSubscription,
  PREMIUM_SEMANTIC_MATCHES_TOP_K,
} from "@/lib/pricing";
import { getSupabaseAdmin, getSupabaseUserClient } from "@/lib/stripe-server";

export const runtime = "nodejs";
export const maxDuration = 120;

export function OPTIONS() {
  return corsOptions();
}

async function fetchMatchesForListing(listingId: string, topK: number) {
  const admin = getSupabaseAdmin();

  await generateAndStoreListingEmbeddings(admin, listingId);

  const { data: matchRows, error: matchError } = await admin.rpc("get_listing_semantic_matches", {
    p_listing_id: listingId,
    p_top_k: topK,
  });

  if (matchError) {
    throw new Error(matchError.message);
  }

  const rows = matchRows ?? [];
  if (rows.length === 0) {
    return { matches: [] as Array<Record<string, unknown>> };
  }

  const matchedIds = rows.map((row: { matched_listing_id: string }) => row.matched_listing_id);

  const { data: listings, error: listingsError } = await admin
    .from("listings")
    .select(
      `
      id, owner_id, title, description, category, condition,
      age_min, age_max, is_donation_only, status,
      listing_photos ( storage_path, sort_order ),
      profiles!listings_owner_id_fkey ( display_name, city, avatar_url )
    `
    )
    .in("id", matchedIds)
    .eq("status", "published");

  if (listingsError) {
    throw new Error(listingsError.message);
  }

  const listingById = new Map((listings ?? []).map((listing) => [listing.id, listing]));
  const supabaseUrl = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";

  const matches = rows
    .map(
      (row: {
        matched_listing_id: string;
        score: number;
        score_propose_to_wanted: number | null;
        score_wanted_to_propose: number | null;
      }) => {
        const listing = listingById.get(row.matched_listing_id);
        if (!listing) return null;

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
          listingId: listing.id,
          title: listing.title,
          category: listing.category,
          ageMin: listing.age_min,
          ageMax: listing.age_max,
          isDonationOnly: listing.is_donation_only,
          photos,
          owner: profileRow
            ? {
                displayName: profileRow.display_name,
                city: profileRow.city,
              }
            : undefined,
          score: Number(row.score),
          scoreProposeToWanted: row.score_propose_to_wanted
            ? Number(row.score_propose_to_wanted)
            : null,
          scoreWantedToPropose: row.score_wanted_to_propose
            ? Number(row.score_wanted_to_propose)
            : null,
        };
      }
    )
    .filter(Boolean);

  return { matches };
}

export async function GET(request: Request) {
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

    const url = new URL(request.url);
    const listingId = url.searchParams.get("listingId");

    if (!listingId) {
      return withCors(NextResponse.json({ error: "listingId requis." }, { status: 400 }));
    }

    const admin = getSupabaseAdmin();
    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("subscription_status, premium_grace_until, referral_premium_until, leaderboard_premium_until")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      return withCors(NextResponse.json({ error: "Profil introuvable." }, { status: 404 }));
    }

    const isPremium = isPremiumSubscription(
      profile.subscription_status,
      profile.premium_grace_until,
      profile.referral_premium_until,
      profile.leaderboard_premium_until
    );
    const visibleLimit = getSemanticMatchTopK(
      profile.subscription_status,
      profile.premium_grace_until,
      profile.referral_premium_until,
      profile.leaderboard_premium_until
    );
    const fetchTopK = isPremium ? visibleLimit : PREMIUM_SEMANTIC_MATCHES_TOP_K;

    const { data: listing, error: listingError } = await supabaseUser
      .from("listings")
      .select("id, owner_id, status, is_donation_only")
      .eq("id", listingId)
      .single();

    if (listingError || !listing) {
      return withCors(NextResponse.json({ error: "Annonce introuvable." }, { status: 404 }));
    }

    if (listing.owner_id !== user.id) {
      return withCors(NextResponse.json({ error: "Action non autorisée." }, { status: 403 }));
    }

    if (listing.status !== "published") {
      return withCors(
        NextResponse.json({ error: "Annonce non publiée." }, { status: 409 })
      );
    }

    if (listing.is_donation_only) {
      return withCors(
        NextResponse.json({
          matches: [],
          limit: visibleLimit,
          isPremium,
          truncated: false,
          hiddenCount: 0,
        })
      );
    }

    const result = await fetchMatchesForListing(listingId, fetchTopK);
    const allMatches = result.matches as Array<Record<string, unknown>>;
    const visibleMatches = isPremium
      ? allMatches
      : allMatches.slice(0, FREE_SEMANTIC_MATCHES_LIMIT);
    const hiddenCount = isPremium
      ? 0
      : Math.max(allMatches.length - FREE_SEMANTIC_MATCHES_LIMIT, 0);

    return withCors(
      NextResponse.json({
        matches: visibleMatches,
        limit: visibleLimit,
        isPremium,
        truncated: hiddenCount > 0,
        hiddenCount,
      })
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur serveur.";
    return withCors(NextResponse.json({ error: message }, { status: 500 }));
  }
}
