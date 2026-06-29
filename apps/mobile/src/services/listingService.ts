import * as FileSystem from "expo-file-system/legacy";
import type { Listing, ListingGender, ToyCategory, ToyCondition, DeliveryMethod } from "@loopi/shared";
import { MAX_LISTING_PHOTOS, mapOriginalValueEur, normalizeSizeLabel, parseAllowedDeliveryMethods } from "@loopi/shared";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { syncMyBadges } from "./badgeService";
import {
  buildListingsOrFilter,
  listingMatchesSearchQuery,
  normalizeSearchQuery,
} from "../utils/listingSearch";
import { formatListingPublishError } from "../utils/errors";
import { haversineDistanceKm, hasValidCoordinates, type ViewerLocation } from "./locationService";

export interface ListingFilters {
  category?: ToyCategory;
  categories?: ToyCategory[];
  gender?: ListingGender;
  genders?: ListingGender[];
  isDonationOnly?: boolean;
  ageMin?: number;
  ageMax?: number;
  condition?: ToyCondition;
  query?: string;
  maxDistanceKm?: number;
}

export type { ViewerLocation };

const ACTIVE_EXCHANGE_STATUSES = [
  "requested",
  "accepted",
  "mutually_validated",
  "awaiting_shipment",
  "shipped",
  "received",
  "disputed",
] as const;

function mapRow(
  row: {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  category: ToyCategory;
  condition: ToyCondition;
  age_min: number;
  age_max: number;
  size_label?: string | null;
  is_donation_only: boolean;
  allowed_delivery_methods?: DeliveryMethod[] | null;
  listing_gender?: string | null;
  original_value_eur?: number | string | null;
  status: Listing["status"];
  listing_photos?: { storage_path: string; sort_order: number }[];
  profiles?:
    | {
        display_name: string;
        city: string | null;
        avatar_url: string | null;
        latitude: number | null;
        longitude: number | null;
        rating_average?: number | null;
        rating_count?: number | null;
      }
    | {
        display_name: string;
        city: string | null;
        avatar_url: string | null;
        latitude: number | null;
        longitude: number | null;
        rating_average?: number | null;
        rating_count?: number | null;
      }[]
    | null;
},
  viewerLocation?: ViewerLocation
): Listing {
  const profileRow = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
  let distanceKm: number | undefined;

  if (
    viewerLocation &&
    profileRow &&
    hasValidCoordinates(profileRow.latitude, profileRow.longitude)
  ) {
    distanceKm = haversineDistanceKm(
      viewerLocation.latitude,
      viewerLocation.longitude,
      profileRow.latitude,
      profileRow.longitude
    );
  }

  return {
    id: row.id,
    ownerId: row.owner_id,
    title: row.title,
    description: row.description,
    category: row.category,
    condition: row.condition,
    ageMin: row.age_min,
    ageMax: row.age_max,
    sizeLabel: row.size_label ?? undefined,
    isDonationOnly: true,
    allowedDeliveryMethods: parseAllowedDeliveryMethods(row.allowed_delivery_methods),
    gender:
      row.listing_gender === "boy" || row.listing_gender === "girl"
        ? row.listing_gender
        : undefined,
    originalValueEur: mapOriginalValueEur(row.original_value_eur),
    status: row.status,
    photos: (row.listing_photos ?? [])
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((p) => getPhotoPublicUrl(p.storage_path)),
    owner: profileRow
      ? {
          displayName: profileRow.display_name,
          city: profileRow.city ?? undefined,
          avatarUrl: profileRow.avatar_url ?? undefined,
          ratingAverage:
            profileRow.rating_average != null ? Number(profileRow.rating_average) : undefined,
          ratingCount: profileRow.rating_count ?? 0,
        }
      : undefined,
    distanceKm,
  };
}

export function getPhotoPublicUrl(storagePath: string): string {
  if (storagePath.startsWith("http") || storagePath.startsWith("file:") || storagePath.startsWith("blob:")) {
    return storagePath;
  }
  if (!supabase) return storagePath;
  const { data } = supabase.storage.from("listing-photos").getPublicUrl(storagePath);
  return data.publicUrl;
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

async function rollbackListing(listingId: string, uploadedPaths: string[]) {
  if (!supabase) return;

  if (uploadedPaths.length > 0) {
    await supabase.storage.from("listing-photos").remove(uploadedPaths);
  }
  await supabase.from("listing_photos").delete().eq("listing_id", listingId);
  await supabase.from("listings").delete().eq("id", listingId);
}

async function uploadListingPhotos(
  listingId: string,
  ownerId: string,
  photoUris: string[]
): Promise<string[]> {
  if (!supabase) throw new Error("Supabase non configuré.");

  const uploadedPaths: string[] = [];
  const photos = photoUris.slice(0, MAX_LISTING_PHOTOS);

  try {
    for (let i = 0; i < photos.length; i += 1) {
      const uri = photos[i];
      const ext = guessContentType(uri) === "image/png" ? "png" : "jpg";
      const path = `${ownerId}/${listingId}/${i}.${ext}`;
      const { body, contentType } = await uriToUploadBody(uri);

      const { error: uploadError } = await supabase.storage
        .from("listing-photos")
        .upload(path, body, { contentType, upsert: true });

      if (uploadError) throw uploadError;

      uploadedPaths.push(path);

      const { error: photoRowError } = await supabase.from("listing_photos").insert({
        listing_id: listingId,
        storage_path: path,
        sort_order: i,
      });

      if (photoRowError) throw photoRowError;
    }
  } catch (error) {
    await rollbackListing(listingId, uploadedPaths);
    throw error;
  }

  return uploadedPaths;
}

function isLocalPhotoUri(uri: string): boolean {
  return !uri.startsWith("http://") && !uri.startsWith("https://");
}

async function syncListingPhotos(
  listingId: string,
  ownerId: string,
  photoUris: string[],
  existingPhotos: { storage_path: string; sort_order: number }[]
): Promise<void> {
  if (!supabase) throw new Error("Supabase non configuré.");

  const existingByUrl = new Map(
    existingPhotos.map((photo) => [getPhotoPublicUrl(photo.storage_path), photo.storage_path])
  );

  const orderedPaths: string[] = [];

  for (let i = 0; i < photoUris.slice(0, MAX_LISTING_PHOTOS).length; i += 1) {
    const uri = photoUris[i];
    if (!isLocalPhotoUri(uri)) {
      const path = existingByUrl.get(uri);
      if (path) orderedPaths.push(path);
      continue;
    }

    const ext = guessContentType(uri) === "image/png" ? "png" : "jpg";
    const path = `${ownerId}/${listingId}/${Date.now()}_${i}.${ext}`;
    const { body, contentType } = await uriToUploadBody(uri);
    const { error: uploadError } = await supabase.storage
      .from("listing-photos")
      .upload(path, body, { contentType, upsert: true });

    if (uploadError) throw uploadError;
    orderedPaths.push(path);
  }

  if (orderedPaths.length < 1) {
    throw new Error("Ajoutez au moins une photo du jouet.");
  }

  const pathsToDelete = existingPhotos
    .map((photo) => photo.storage_path)
    .filter((path) => !orderedPaths.includes(path));

  if (pathsToDelete.length > 0) {
    await supabase.storage.from("listing-photos").remove(pathsToDelete);
  }

  await supabase.from("listing_photos").delete().eq("listing_id", listingId);

  for (let i = 0; i < orderedPaths.length; i += 1) {
    const { error: photoRowError } = await supabase.from("listing_photos").insert({
      listing_id: listingId,
      storage_path: orderedPaths[i],
      sort_order: i,
    });
    if (photoRowError) throw photoRowError;
  }
}

export type ListingForEdit = Listing & { wantedDescription?: string };

export async function fetchListingForEdit(
  listingId: string,
  ownerId: string
): Promise<ListingForEdit | null> {
  if (!isSupabaseConfigured || !supabase) return null;

  const { data, error } = await supabase
    .from("listings")
    .select(
      `
      id, owner_id, title, description, category, condition,
      age_min, age_max, size_label, is_donation_only, allowed_delivery_methods, listing_gender, original_value_eur, wanted_description, status,
      listing_photos ( storage_path, sort_order )
    `
    )
    .eq("id", listingId)
    .eq("owner_id", ownerId)
    .eq("status", "published")
    .single();

  if (error || !data) return null;

  const listing = mapRow(data);
  return {
    ...listing,
    wantedDescription: (data as { wanted_description?: string | null }).wanted_description ?? undefined,
  };
}

export async function updateListing(
  listingId: string,
  ownerId: string,
  input: {
    title: string;
    description: string;
    category: ToyCategory;
    condition: ToyCondition;
    ageMin: number;
    ageMax: number;
    sizeLabel?: string;
    allowedDeliveryMethods?: DeliveryMethod[];
    gender?: ListingGender | null;
    originalValueEur?: number | null;
    photoUris: string[];
  }
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase non configuré.");
  }

  if (input.photoUris.length < 1) {
    throw new Error("Ajoutez au moins une photo du jouet.");
  }

  const { data: listing, error: fetchError } = await supabase
    .from("listings")
    .select(
      `
      id, owner_id, status,
      listing_photos ( storage_path, sort_order )
    `
    )
    .eq("id", listingId)
    .single();

  if (fetchError || !listing) {
    throw new Error("Annonce introuvable.");
  }

  if (listing.owner_id !== ownerId) {
    throw new Error("Action non autorisée.");
  }

  if (listing.status !== "published") {
    throw new Error("Seules les annonces publiées peuvent être modifiées.");
  }

  const { count: activeExchanges, error: exchangeError } = await supabase
    .from("exchanges")
    .select("id", { count: "exact", head: true })
    .or(`initiator_listing_id.eq.${listingId},recipient_listing_id.eq.${listingId}`)
    .in("status", [...ACTIVE_EXCHANGE_STATUSES]);

  if (exchangeError) throw exchangeError;

  if ((activeExchanges ?? 0) > 0) {
    throw new Error("Impossible de modifier : un échange est en cours sur cette annonce.");
  }

  const { error: updateError } = await supabase
    .from("listings")
    .update({
      title: input.title,
      description: input.description.trim(),
      category: input.category,
      condition: input.condition,
      age_min: input.ageMin,
      age_max: input.ageMax,
      size_label: normalizeSizeLabel(input.sizeLabel) ?? null,
      is_donation_only: true,
      allowed_delivery_methods: input.allowedDeliveryMethods?.length
        ? input.allowedDeliveryMethods
        : ["mondial_relay", "hand_delivery"],
      listing_gender: input.gender ?? null,
      original_value_eur: input.originalValueEur ?? null,
      wanted_description: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", listingId);

  if (updateError) throw formatListingPublishError(updateError);

  await syncListingPhotos(
    listingId,
    ownerId,
    input.photoUris,
    (listing.listing_photos ?? []) as { storage_path: string; sort_order: number }[]
  );

  const { moderateListing } = await import("./moderationService");
  const moderation = await moderateListing(listingId);

  if (!moderation.approved) {
    throw new Error(
      moderation.message ??
        "Modification refusée : contenu non conforme aux règles Loopi (jouets et articles enfant)."
    );
  }
}

export async function fetchListings(
  filters: ListingFilters = {},
  viewerLocation?: ViewerLocation
): Promise<Listing[]> {
  if (!isSupabaseConfigured || !supabase) {
    return [];
  }

  let query = supabase
    .from("listings")
    .select(
      `
      id, owner_id, title, description, category, condition,
      age_min, age_max, size_label, is_donation_only, allowed_delivery_methods, listing_gender, original_value_eur, status,
      listing_photos ( storage_path, sort_order ),
      profiles!listings_owner_id_fkey ( display_name, city, avatar_url, latitude, longitude, rating_average, rating_count )
    `
    )
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .limit(50);

  if (filters.category) query = query.eq("category", filters.category);
  if (filters.categories?.length) query = query.in("category", filters.categories);
  if (filters.genders?.length) {
    query =
      filters.genders.length === 1
        ? query.eq("listing_gender", filters.genders[0])
        : query.in("listing_gender", filters.genders);
  } else if (filters.gender) {
    query = query.eq("listing_gender", filters.gender);
  }
  if (filters.isDonationOnly != null) query = query.eq("is_donation_only", filters.isDonationOnly);
  if (filters.condition) query = query.eq("condition", filters.condition);
  if (filters.ageMin != null) query = query.lte("age_min", filters.ageMin);
  if (filters.ageMax != null) query = query.gte("age_max", filters.ageMax);

  const searchQuery = filters.query ? normalizeSearchQuery(filters.query) : undefined;
  const orFilter = searchQuery ? buildListingsOrFilter(searchQuery) : undefined;
  if (orFilter) query = query.or(orFilter);

  const { data, error } = await query;
  if (error) throw error;

  let listings = (data ?? []).map((row) => mapRow(row, viewerLocation));

  if (searchQuery) {
    listings = listings.filter((listing) => listingMatchesSearchQuery(listing, searchQuery));
  }

  if (filters.maxDistanceKm != null && viewerLocation) {
    listings = listings.filter(
      (listing) => listing.distanceKm != null && listing.distanceKm <= filters.maxDistanceKm!
    );
  }

  return listings;
}

export async function fetchUserPublishedListings(ownerId: string): Promise<Listing[]> {
  return fetchMyListings(ownerId);
}

export async function fetchListingsByOwner(
  ownerId: string,
  excludeListingId?: string
): Promise<Listing[]> {
  const listings = await fetchMyListings(ownerId);
  return listings.filter(
    (listing) => listing.id !== excludeListingId && listing.status === "published"
  );
}

export async function fetchMyListings(ownerId: string): Promise<Listing[]> {
  if (!isSupabaseConfigured || !supabase) {
    return [];
  }

  const { data, error } = await supabase
    .from("listings")
    .select(
      `
      id, owner_id, title, description, category, condition,
      age_min, age_max, size_label, is_donation_only, allowed_delivery_methods, listing_gender, original_value_eur, status,
      listing_photos ( storage_path, sort_order )
    `
    )
    .eq("owner_id", ownerId)
    .eq("status", "published")
    .order("published_at", { ascending: false });

  if (error) throw error;
  return (data ?? []).map((row) => mapRow(row));
}

export async function fetchListingById(id: string): Promise<Listing | null> {
  if (!isSupabaseConfigured || !supabase) {
    return null;
  }

  const { data, error } = await supabase
    .from("listings")
    .select(
      `
      id, owner_id, title, description, category, condition,
      age_min, age_max, size_label, is_donation_only, allowed_delivery_methods, listing_gender, original_value_eur, status,
      listing_photos ( storage_path, sort_order ),
      profiles!listings_owner_id_fkey ( display_name, city, avatar_url, latitude, longitude, rating_average, rating_count )
    `
    )
    .eq("id", id)
    .single();

  if (error || !data) return null;
  return mapRow(data);
}

export async function createListing(input: {
  title: string;
  description: string;
  category: ToyCategory;
  condition: ToyCondition;
  ageMin: number;
  ageMax: number;
  sizeLabel?: string;
  allowedDeliveryMethods: DeliveryMethod[];
  gender?: ListingGender | null;
  originalValueEur?: number | null;
  photoUris: string[];
  ownerId: string;
  ownerDisplayName?: string;
}) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase non configuré. Copiez .env.example vers .env.");
  }

  if (input.photoUris.length < 1) {
    throw new Error("Ajoutez au moins une photo du jouet.");
  }

  const { data: listing, error } = await supabase
    .from("listings")
    .insert({
      owner_id: input.ownerId,
      title: input.title,
      description: input.description.trim(),
      category: input.category,
      condition: input.condition,
      age_min: input.ageMin,
      age_max: input.ageMax,
      size_label: normalizeSizeLabel(input.sizeLabel) ?? null,
      is_donation_only: true,
      allowed_delivery_methods: input.allowedDeliveryMethods.length
        ? input.allowedDeliveryMethods
        : ["mondial_relay", "hand_delivery"],
      listing_gender: input.gender ?? null,
      original_value_eur: input.originalValueEur ?? null,
      wanted_description: null,
      status: "draft",
    })
    .select("id")
    .single();

  if (error) throw formatListingPublishError(error);

  let uploadedPaths: string[] = [];
  let published = false;
  try {
    uploadedPaths = await uploadListingPhotos(listing.id, input.ownerId, input.photoUris);

    const { moderateListing } = await import("./moderationService");
    const moderation = await moderateListing(listing.id);

    if (!moderation.approved) {
      throw new Error(
        moderation.message ??
            "Publication refusée : contenu non conforme aux règles Loopi (jouets et articles enfant).",
      );
    }

    published = true;
    await syncMyBadges();
    return listing.id;
  } catch (error) {
    if (!published) {
      if (uploadedPaths.length > 0) {
        await rollbackListing(listing.id, uploadedPaths);
      } else {
        await supabase.from("listings").delete().eq("id", listing.id);
      }
    }
    throw formatListingPublishError(error);
  }
}

export async function deleteMyListing(listingId: string, ownerId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase non configuré.");
  }

  const { data: listing, error: fetchError } = await supabase
    .from("listings")
    .select(
      `
      id, owner_id,
      listing_photos ( storage_path )
    `
    )
    .eq("id", listingId)
    .single();

  if (fetchError || !listing) {
    throw new Error("Annonce introuvable.");
  }

  if (listing.owner_id !== ownerId) {
    throw new Error("Action non autorisée.");
  }

  const { count: activeExchanges, error: exchangeError } = await supabase
    .from("exchanges")
    .select("id", { count: "exact", head: true })
    .or(`initiator_listing_id.eq.${listingId},recipient_listing_id.eq.${listingId}`)
    .in("status", [...ACTIVE_EXCHANGE_STATUSES]);

  if (exchangeError) throw exchangeError;

  if ((activeExchanges ?? 0) > 0) {
    throw new Error("Impossible de supprimer : un échange est en cours sur cette annonce.");
  }

  const { count: pastExchanges } = await supabase
    .from("exchanges")
    .select("id", { count: "exact", head: true })
    .or(`initiator_listing_id.eq.${listingId},recipient_listing_id.eq.${listingId}`);

  if ((pastExchanges ?? 0) > 0) {
    const { error: archiveError } = await supabase
      .from("listings")
      .update({ status: "archived", updated_at: new Date().toISOString() })
      .eq("id", listingId);

    if (archiveError) throw archiveError;
    return;
  }

  const storagePaths = (listing.listing_photos ?? []).map(
    (photo: { storage_path: string }) => photo.storage_path
  );

  await rollbackListing(listingId, storagePaths);
}
