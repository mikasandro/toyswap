import Constants from "expo-constants";
import type { Listing, ToyCategory } from "@loopi/shared";
import { supabase } from "../lib/supabase";
import {
  haversineDistanceKm,
  hasValidCoordinates,
  type ViewerLocation,
} from "./locationService";

const apiBaseUrl =
  Constants.expoConfig?.extra?.apiUrl || process.env.EXPO_PUBLIC_API_URL || "";

export type ListingWithSemanticScore = Listing & {
  semanticScore?: number;
};

interface SemanticSearchApiListing {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  category: ToyCategory;
  condition: Listing["condition"];
  ageMin: number;
  ageMax: number;
  isDonationOnly: boolean;
  status: Listing["status"];
  photos: string[];
  owner?: {
    displayName: string;
    city?: string;
    avatarUrl?: string;
    latitude?: number | null;
    longitude?: number | null;
  };
  semanticScore: number;
}

async function getAccessToken(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

function mapApiListing(
  row: SemanticSearchApiListing,
  viewerLocation?: ViewerLocation
): ListingWithSemanticScore {
  let distanceKm: number | undefined;
  const latitude = row.owner?.latitude;
  const longitude = row.owner?.longitude;

  if (
    viewerLocation &&
    latitude != null &&
    longitude != null &&
    hasValidCoordinates(latitude, longitude)
  ) {
    distanceKm = haversineDistanceKm(
      viewerLocation.latitude,
      viewerLocation.longitude,
      latitude,
      longitude
    );
  }

  return {
    id: row.id,
    ownerId: row.ownerId,
    title: row.title,
    description: row.description,
    category: row.category,
    condition: row.condition,
    ageMin: row.ageMin,
    ageMax: row.ageMax,
    isDonationOnly: row.isDonationOnly,
    status: row.status,
    photos: row.photos,
    owner: row.owner
      ? {
          displayName: row.owner.displayName,
          city: row.owner.city,
          avatarUrl: row.owner.avatarUrl,
        }
      : undefined,
    distanceKm,
    semanticScore: row.semanticScore,
  };
}

export async function fetchSemanticSearchListings(
  query: string,
  options?: {
    category?: ToyCategory;
    viewerLocation?: ViewerLocation;
    topK?: number;
  }
): Promise<ListingWithSemanticScore[]> {
  if (!apiBaseUrl) {
    throw new Error("Configurez EXPO_PUBLIC_API_URL pour la recherche sémantique.");
  }

  const params = new URLSearchParams({
    q: query.trim(),
    topK: String(options?.topK ?? 50),
  });
  if (options?.category) {
    params.set("category", options.category);
  }

  const token = await getAccessToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(
    `${apiBaseUrl.replace(/\/$/, "")}/api/listings/search?${params.toString()}`,
    { headers }
  );

  const text = await response.text();
  let data: { listings?: SemanticSearchApiListing[]; error?: string };
  try {
    data = JSON.parse(text) as { listings?: SemanticSearchApiListing[]; error?: string };
  } catch {
    throw new Error("Réponse serveur invalide pour la recherche.");
  }

  if (!response.ok) {
    throw new Error(data.error ?? "Recherche sémantique indisponible.");
  }

  return (data.listings ?? []).map((listing) =>
    mapApiListing(listing, options?.viewerLocation)
  );
}
