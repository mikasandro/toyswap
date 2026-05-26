import type { Listing, ToyCategory, ToyCondition } from "../../../../packages/shared/src/types";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

export interface ListingFilters {
  category?: ToyCategory;
  ageMin?: number;
  ageMax?: number;
  condition?: ToyCondition;
  query?: string;
  maxDistanceKm?: number;
}

const DEMO_LISTINGS: Listing[] = [
  {
    id: "demo-1",
    ownerId: "demo-owner",
    title: "Lego City — Caserne de pompiers",
    description: "Complet avec notice, très bon état. Enfant 6–10 ans.",
    category: "jeux_construction",
    condition: "tres_bon",
    ageMin: 6,
    ageMax: 10,
    isDonationOnly: false,
    status: "published",
    photos: [],
    owner: { displayName: "Sophie", city: "Lyon" },
  },
  {
    id: "demo-2",
    ownerId: "demo-owner-2",
    title: "Peluche Panda 40 cm",
    description: "Douce, lavée récemment. Don possible.",
    category: "peluches",
    condition: "bon",
    ageMin: 0,
    ageMax: 5,
    isDonationOnly: true,
    status: "published",
    photos: [],
    owner: { displayName: "Karim", city: "Marseille" },
  },
  {
    id: "demo-3",
    ownerId: "demo-owner-3",
    title: "Jeu de société — Dobble",
    description: "Boîte légèrement abîmée, cartes intactes.",
    category: "jeux_societe",
    condition: "correct",
    ageMin: 4,
    ageMax: 8,
    isDonationOnly: false,
    status: "published",
    photos: [],
    owner: { displayName: "Émilie", city: "Nantes" },
  },
];

function filterDemoListings(filters: ListingFilters): Listing[] {
  let items = [...DEMO_LISTINGS];
  if (filters.category) items = items.filter((l) => l.category === filters.category);
  if (filters.condition) items = items.filter((l) => l.condition === filters.condition);
  if (filters.query) {
    const q = filters.query.toLowerCase();
    items = items.filter((l) => l.title.toLowerCase().includes(q));
  }
  return items;
}

export async function fetchListings(filters: ListingFilters = {}): Promise<Listing[]> {
  if (!isSupabaseConfigured || !supabase) {
    return filterDemoListings(filters);
  }

  let query = supabase
    .from("listings")
    .select(
      `
      id, owner_id, title, description, category, condition,
      age_min, age_max, is_donation_only, status,
      listing_photos ( storage_path, sort_order ),
      profiles!listings_owner_id_fkey ( display_name, city, avatar_url )
    `
    )
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .limit(50);

  if (filters.category) query = query.eq("category", filters.category);
  if (filters.condition) query = query.eq("condition", filters.condition);
  if (filters.ageMin != null) query = query.lte("age_min", filters.ageMin);
  if (filters.ageMax != null) query = query.gte("age_max", filters.ageMax);
  if (filters.query) query = query.ilike("title", `%${filters.query}%`);

  const { data, error } = await query;
  if (error) throw error;

  return (data ?? []).map((row) => ({
    id: row.id,
    ownerId: row.owner_id,
    title: row.title,
    description: row.description,
    category: row.category,
    condition: row.condition,
    ageMin: row.age_min,
    ageMax: row.age_max,
    isDonationOnly: row.is_donation_only,
    status: row.status,
    photos: (row.listing_photos ?? [])
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((p) => p.storage_path),
    owner: row.profiles
      ? {
          displayName: row.profiles.display_name,
          city: row.profiles.city,
          avatarUrl: row.profiles.avatar_url,
        }
      : undefined,
  }));
}

export async function createListing(input: {
  title: string;
  description: string;
  category: ToyCategory;
  condition: ToyCondition;
  ageMin: number;
  ageMax: number;
  isDonationOnly: boolean;
  photoUris: string[];
  ownerId: string;
}) {
  if (!isSupabaseConfigured || !supabase) {
    return `demo-${Date.now()}`;
  }

  const { data: listing, error } = await supabase
    .from("listings")
    .insert({
      owner_id: input.ownerId,
      title: input.title,
      description: input.description,
      category: input.category,
      condition: input.condition,
      age_min: input.ageMin,
      age_max: input.ageMax,
      is_donation_only: input.isDonationOnly,
      status: "published",
      published_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (error) throw error;

  for (let i = 0; i < input.photoUris.length; i++) {
    const uri = input.photoUris[i];
    const path = `${input.ownerId}/${listing.id}/${i}.jpg`;
    const blob = await fetch(uri).then((r) => r.blob());
    await supabase.storage.from("listing-photos").upload(path, blob);
    await supabase.from("listing_photos").insert({
      listing_id: listing.id,
      storage_path: path,
      sort_order: i,
    });
  }

  await supabase.from("point_events").insert({
    user_id: input.ownerId,
    type: "listing_created",
    points: 300,
    reference_id: listing.id,
  });

  return listing.id;
}
