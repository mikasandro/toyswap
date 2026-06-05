import { NextResponse } from "next/server";
import { corsOptions, withCors } from "@/lib/cors";
import { generateAndStoreListingEmbeddings } from "@/lib/embeddings";
import { getSupabaseAdmin, getSupabaseUserClient } from "@/lib/stripe-server";

export const runtime = "nodejs";
export const maxDuration = 120;

export function OPTIONS() {
  return corsOptions();
}

interface EmbedBody {
  listingId?: string;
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

    const { listingId } = (await request.json()) as EmbedBody;
    if (!listingId) {
      return withCors(NextResponse.json({ error: "listingId requis." }, { status: 400 }));
    }

    const { data: listing, error: listingError } = await supabaseUser
      .from("listings")
      .select("id, owner_id, status")
      .eq("id", listingId)
      .single();

    if (listingError || !listing) {
      return withCors(NextResponse.json({ error: "Annonce introuvable." }, { status: 404 }));
    }

    if (listing.owner_id !== user.id) {
      return withCors(NextResponse.json({ error: "Action non autorisée." }, { status: 403 }));
    }

    if (listing.status !== "published" && listing.status !== "draft") {
      return withCors(
        NextResponse.json({ error: "Annonce non éligible aux embeddings." }, { status: 409 })
      );
    }

    const embeddings = await generateAndStoreListingEmbeddings(getSupabaseAdmin(), listingId);

    return withCors(
      NextResponse.json({
        listingId,
        model: embeddings.model,
        dimensions: embeddings.propose.length,
        hasSouhaiteEmbedding: embeddings.souhaite != null,
      })
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur serveur.";
    return withCors(NextResponse.json({ error: message }, { status: 500 }));
  }
}
