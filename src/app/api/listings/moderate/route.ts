import { NextResponse } from "next/server";
import { corsOptions, withCors } from "@/lib/cors";
import { moderateListingContent } from "@/lib/moderation";
import { getSupabaseAdmin, getSupabaseUserClient } from "@/lib/stripe-server";

export function OPTIONS() {
  return corsOptions();
}

interface ModerateBody {
  listingId?: string;
}

function publicPhotoUrl(supabaseUrl: string, storagePath: string): string {
  const base = supabaseUrl.replace(/\/$/, "");
  return `${base}/storage/v1/object/public/listing-photos/${storagePath}`;
}

export async function POST(request: Request) {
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

    const { listingId } = (await request.json()) as ModerateBody;
    if (!listingId) {
      return withCors(NextResponse.json({ error: "listingId requis." }, { status: 400 }));
    }

    const { data: listing, error: listingError } = await supabaseUser
      .from("listings")
      .select(
        `
        id, owner_id, title, description, category, condition, age_min, age_max,
        wanted_description, status,
        listing_photos ( storage_path, sort_order )
      `
      )
      .eq("id", listingId)
      .single();

    if (listingError || !listing) {
      return withCors(NextResponse.json({ error: "Annonce introuvable." }, { status: 404 }));
    }

    if (listing.owner_id !== user.id) {
      return withCors(NextResponse.json({ error: "Action non autorisée." }, { status: 403 }));
    }

    const isUpdate = listing.status === "published";
    if (listing.status !== "draft" && !isUpdate) {
      return withCors(
        NextResponse.json({ error: "Cette annonce a déjà été traitée." }, { status: 409 })
      );
    }

    const supabaseUrl = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
    const photos = (listing.listing_photos ?? [])
      .sort(
        (a: { sort_order: number }, b: { sort_order: number }) => a.sort_order - b.sort_order
      )
      .map((photo: { storage_path: string }) => publicPhotoUrl(supabaseUrl, photo.storage_path));

    if (photos.length === 0) {
      return withCors(NextResponse.json({ error: "Ajoutez au moins une photo." }, { status: 400 }));
    }

    const moderation = await moderateListingContent({
      title: listing.title,
      description: listing.description,
      imageUrls: photos,
      category: listing.category,
    });

    const admin = getSupabaseAdmin();

    if (!moderation.approved) {
      await admin
        .from("listings")
        .update({
          status: "moderated",
          moderation_score: moderation.score,
          moderation_flags: moderation.flags,
          updated_at: new Date().toISOString(),
        })
        .eq("id", listingId);

      return withCors(
        NextResponse.json({
          approved: false,
          message:
            moderation.userMessage ??
            "Publication refusée : contenu non conforme aux règles Loopi (jouets et articles enfant).",
          flags: moderation.flags,
        })
      );
    }

    const now = new Date().toISOString();
    const { error: publishError } = await admin
      .from("listings")
      .update({
        status: "published",
        published_at: now,
        moderation_score: moderation.score,
        moderation_flags: [],
        updated_at: now,
      })
      .eq("id", listingId);

    if (publishError) {
      throw new Error(publishError.message);
    }

    try {
      const { generateAndStoreListingEmbeddings } = await import("@/lib/embeddings");
      await generateAndStoreListingEmbeddings(admin, listingId);
    } catch (embeddingError) {
      console.error("[moderate] embedding failed", embeddingError);
    }

    if (!isUpdate) {
      const { error: pointsError } = await admin.from("point_events").insert({
        user_id: user.id,
        type: "listing_created",
        points: 300,
        reference_id: listingId,
      });

      if (pointsError) {
        throw new Error(pointsError.message);
      }
    }

    return withCors(
      NextResponse.json({
        approved: true,
        listingId,
        score: moderation.score,
      })
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur serveur.";
    return withCors(NextResponse.json({ error: message }, { status: 500 }));
  }
}
