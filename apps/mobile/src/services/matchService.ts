import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Listing } from "@loopi/shared";
import { FREE_DAILY_MATCH_SWIPES } from "@loopi/shared";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { fetchListingById, fetchListings, type ViewerLocation } from "./listingService";

export type MatchSwipeAction = "like" | "pass";

const DAILY_COUNT_KEY = "@loopi/match_daily_swipes";
const SWIPED_IDS_KEY = "@loopi/match_swiped_listing_ids";
const LIKED_IDS_KEY = "@loopi/match_liked_listing_ids";
const PASSED_IDS_KEY = "@loopi/match_passed_listing_ids";

export interface MatchSavedLists {
  interested: Listing[];
  passed: Listing[];
}

interface DailySwipeState {
  date: string;
  count: number;
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

async function readDailyState(): Promise<DailySwipeState> {
  const raw = await AsyncStorage.getItem(DAILY_COUNT_KEY);
  if (!raw) return { date: todayKey(), count: 0 };
  try {
    const parsed = JSON.parse(raw) as DailySwipeState;
    if (parsed.date !== todayKey()) return { date: todayKey(), count: 0 };
    return parsed;
  } catch {
    return { date: todayKey(), count: 0 };
  }
}

async function writeDailyState(state: DailySwipeState): Promise<void> {
  await AsyncStorage.setItem(DAILY_COUNT_KEY, JSON.stringify(state));
}

async function readIdSet(key: string): Promise<Set<string>> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return new Set();
  try {
    const ids = JSON.parse(raw) as string[];
    return new Set(ids);
  } catch {
    return new Set();
  }
}

async function writeIdSet(key: string, ids: Set<string>): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify([...ids].slice(-500)));
}

export async function getDailySwipeCount(): Promise<number> {
  if (isSupabaseConfigured && supabase) {
    const userId = (await supabase.auth.getUser()).data.user?.id;
    if (userId) {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const { count, error } = await supabase
        .from("match_swipes")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .gte("swiped_at", startOfDay.toISOString());
      if (!error && count != null) return count;
    }
  }
  const state = await readDailyState();
  return state.count;
}

export async function getRemainingSwipes(isPremium: boolean): Promise<number | null> {
  if (isPremium) return null;
  const used = await getDailySwipeCount();
  return Math.max(0, FREE_DAILY_MATCH_SWIPES - used);
}

export async function canSwipe(isPremium: boolean): Promise<boolean> {
  if (isPremium) return true;
  const remaining = await getRemainingSwipes(isPremium);
  return (remaining ?? 0) > 0;
}

export async function getSwipedListingIds(): Promise<Set<string>> {
  const local = await readIdSet(SWIPED_IDS_KEY);

  if (isSupabaseConfigured && supabase) {
    const userId = (await supabase.auth.getUser()).data.user?.id;
    if (userId) {
      const { data, error } = await supabase
        .from("match_swipes")
        .select("listing_id")
        .eq("user_id", userId);
      if (!error && data) {
        for (const row of data) {
          local.add(row.listing_id);
        }
      }
    }
  }

  return local;
}

export async function getLikedListingIds(): Promise<Set<string>> {
  return readIdSet(LIKED_IDS_KEY);
}

async function loadListingsForIds(
  ids: string[],
  viewerLocation?: ViewerLocation
): Promise<Listing[]> {
  if (ids.length === 0) return [];

  const fromFetch = await fetchListings({}, viewerLocation);
  const byId = new Map(fromFetch.map((listing) => [listing.id, listing]));

  const missing = ids.filter((id) => !byId.has(id));
  if (missing.length > 0) {
    const fetched = await Promise.all(missing.map((id) => fetchListingById(id)));
    for (const listing of fetched) {
      if (listing) byId.set(listing.id, listing);
    }
  }

  return ids
    .map((id) => byId.get(id))
    .filter((listing): listing is Listing => listing != null);
}

export async function fetchMatchSavedLists(
  viewerLocation?: ViewerLocation
): Promise<MatchSavedLists> {
  const likedIds = [...(await getLikedListingIds())].reverse();
  const interested = await loadListingsForIds(likedIds, viewerLocation);

  return { interested, passed: [] };
}

export async function restoreMatchListing(listingId: string): Promise<void> {
  for (const key of [SWIPED_IDS_KEY, LIKED_IDS_KEY, PASSED_IDS_KEY]) {
    const ids = await readIdSet(key);
    if (!ids.has(listingId)) continue;
    ids.delete(listingId);
    await writeIdSet(key, ids);
  }

  if (isSupabaseConfigured && supabase) {
    const userId = (await supabase.auth.getUser()).data.user?.id;
    if (userId) {
      await supabase
        .from("match_swipes")
        .delete()
        .eq("user_id", userId)
        .eq("listing_id", listingId);
    }
  }
}

async function persistSwipeRemote(
  userId: string,
  listingId: string,
  action: MatchSwipeAction
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;

  const { error } = await supabase.from("match_swipes").upsert(
    {
      user_id: userId,
      listing_id: listingId,
      action,
      swiped_at: new Date().toISOString(),
    },
    { onConflict: "user_id,listing_id" }
  );

  if (error && error.code !== "42P01") {
    throw error;
  }
}

export async function recordMatchSwipe(
  userId: string | undefined,
  listingId: string,
  action: MatchSwipeAction,
  isPremium: boolean
): Promise<void> {
  const allowed = await canSwipe(isPremium);
  if (!allowed) {
    throw new Error("Limite de swipes atteinte.");
  }

  const swiped = await readIdSet(SWIPED_IDS_KEY);
  swiped.add(listingId);
  await writeIdSet(SWIPED_IDS_KEY, swiped);

  if (action === "like") {
    const liked = await readIdSet(LIKED_IDS_KEY);
    liked.add(listingId);
    await writeIdSet(LIKED_IDS_KEY, liked);
  }

  const daily = await readDailyState();
  const nextDaily: DailySwipeState = {
    date: todayKey(),
    count: daily.date === todayKey() ? daily.count + 1 : 1,
  };
  await writeDailyState(nextDaily);

  if (userId) {
    try {
      await persistSwipeRemote(userId, listingId, action);
    } catch {
      // La limite locale reste appliquée même si la synchro échoue.
    }
  }
}

export type MutualMatchResult = {
  likedListing: Listing;
  otherUserId: string;
  otherDisplayName?: string;
};

export async function detectMutualMatch(
  userId: string,
  likedListing: Listing
): Promise<MutualMatchResult | null> {
  if (!isSupabaseConfigured || !supabase) return null;

  const ownerId = likedListing.ownerId;
  if (!ownerId || ownerId === userId) return null;

  const { data: myListings, error: listingsError } = await supabase
    .from("listings")
    .select("id")
    .eq("owner_id", userId)
    .eq("status", "published");

  if (listingsError) return null;

  const myListingIds = (myListings ?? []).map((row) => row.id);
  if (myListingIds.length === 0) return null;

  const { data: ownerLike, error: likeError } = await supabase
    .from("match_swipes")
    .select("listing_id")
    .eq("user_id", ownerId)
    .eq("action", "like")
    .in("listing_id", myListingIds)
    .limit(1)
    .maybeSingle();

  if (likeError || !ownerLike) return null;

  const { data: ownerProfile } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", ownerId)
    .maybeSingle();

  return {
    likedListing,
    otherUserId: ownerId,
    otherDisplayName: ownerProfile?.display_name ?? undefined,
  };
}

export async function notifyMatchFound(input: {
  targetUserId: string;
  swiperName: string;
  listingId: string;
}): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;

  const { error } = await supabase.rpc("notify_exchange_user", {
    p_target_user_id: input.targetUserId,
    p_title: "🎉 Nouveau Match !",
    p_body: `${input.swiperName} a aimé ton jouet — c'est un match !`,
    p_data: { type: "match_found", listingId: input.listingId },
  });

  if (error) {
    console.warn("Notification match non envoyée:", error.message);
  }
}

export async function fetchMatchCandidates(
  userId: string | undefined,
  viewerLocation?: ViewerLocation
): Promise<Listing[]> {
  const swipedIds = await getSwipedListingIds();
  const listings = await fetchListings({}, viewerLocation);

  return listings
    .filter((listing) => listing.ownerId !== userId)
    .filter((listing) => !swipedIds.has(listing.id))
    .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
}
