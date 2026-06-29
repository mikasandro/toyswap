import Constants from "expo-constants";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

const apiBaseUrl =
  Constants.expoConfig?.extra?.apiUrl || process.env.EXPO_PUBLIC_API_URL || "";

async function getAccessToken(): Promise<string> {
  if (!supabase) throw new Error("Supabase non configuré.");
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.access_token) {
    throw new Error("Connectez-vous pour supprimer votre compte.");
  }
  return data.session.access_token;
}

async function parseApiResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  if (!text.trim()) {
    throw new Error("Réponse serveur vide. Vérifiez que l'API Next.js est disponible.");
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    const preview = text.replace(/\s+/g, " ").slice(0, 120);
    throw new Error(`Réponse serveur invalide : ${preview}`);
  }
}

export async function deleteMyAccount(): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase non configuré.");
  }

  if (!apiBaseUrl) {
    throw new Error("Configurez EXPO_PUBLIC_API_URL pour supprimer votre compte.");
  }

  const token = await getAccessToken();
  const response = await fetch(`${apiBaseUrl.replace(/\/$/, "")}/api/account/delete`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  const data = await parseApiResponse<{ ok?: boolean; error?: string }>(response);
  if (!response.ok) {
    throw new Error(data.error || "Suppression du compte impossible.");
  }
}
