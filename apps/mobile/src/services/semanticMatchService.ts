import Constants from "expo-constants";
import { supabase } from "../lib/supabase";

const apiBaseUrl =
  Constants.expoConfig?.extra?.apiUrl || process.env.EXPO_PUBLIC_API_URL || "";

export interface SemanticMatchItem {
  listingId: string;
  title: string;
  category: string;
  ageMin: number;
  ageMax: number;
  isDonationOnly: boolean;
  photos: string[];
  owner?: {
    displayName: string;
    city: string | null;
  };
  score: number;
  scoreProposeToWanted: number | null;
  scoreWantedToPropose: number | null;
}

export interface SemanticMatchesResponse {
  matches: SemanticMatchItem[];
  limit: number;
  isPremium: boolean;
  truncated: boolean;
  hiddenCount: number;
}

async function getAccessToken(): Promise<string> {
  if (!supabase) throw new Error("Supabase non configuré.");
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.access_token) {
    throw new Error("Connectez-vous pour voir les matchs.");
  }
  return data.session.access_token;
}

export async function fetchSemanticMatches(listingId: string): Promise<SemanticMatchesResponse> {
  if (!apiBaseUrl) {
    throw new Error("Configurez EXPO_PUBLIC_API_URL pour les matchs sémantiques.");
  }

  const token = await getAccessToken();
  const params = new URLSearchParams({ listingId });

  const response = await fetch(
    `${apiBaseUrl.replace(/\/$/, "")}/api/listings/semantic-matches?${params.toString()}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  const text = await response.text();
  let data: SemanticMatchesResponse & { error?: string };
  try {
    data = JSON.parse(text) as SemanticMatchesResponse & { error?: string };
  } catch {
    throw new Error("Réponse serveur invalide pour les matchs sémantiques.");
  }

  if (!response.ok) {
    throw new Error(data.error ?? "Impossible de charger les matchs.");
  }

  return {
    matches: data.matches ?? [],
    limit: data.limit ?? 3,
    isPremium: data.isPremium ?? false,
    truncated: data.truncated ?? false,
    hiddenCount: data.hiddenCount ?? 0,
  };
}
