import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import Constants from "expo-constants";
import { Platform } from "react-native";

const supabaseUrl =
  Constants.expoConfig?.extra?.supabaseUrl ||
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  "";
const supabaseAnonKey =
  Constants.expoConfig?.extra?.supabaseAnonKey ||
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  "";

export const isSupabaseConfigured =
  supabaseUrl.startsWith("https://") &&
  (supabaseAnonKey.startsWith("eyJ") || supabaseAnonKey.startsWith("sb_publishable_")) &&
  supabaseAnonKey.length > 20;

const isNativeApp = Platform.OS === "ios" || Platform.OS === "android";
const memoryStore = new Map<string, string>();

/** Fallback si le module natif AsyncStorage est indisponible dans Expo Go. */
const authStorage = isNativeApp
  ? {
      getItem: async (key: string) => {
        try {
          return await AsyncStorage.getItem(key);
        } catch {
          return memoryStore.get(key) ?? null;
        }
      },
      setItem: async (key: string, value: string) => {
        try {
          await AsyncStorage.setItem(key, value);
        } catch {
          memoryStore.set(key, value);
        }
      },
      removeItem: async (key: string) => {
        try {
          await AsyncStorage.removeItem(key);
        } catch {
          memoryStore.delete(key);
        }
      },
    }
  : undefined;

/** Client Supabase — null si .env non configuré. */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        storage: authStorage,
        autoRefreshToken: isNativeApp,
        persistSession: isNativeApp,
        detectSessionInUrl: false,
      },
    })
  : null;

/** Config REST (auth via supabase-js, données adresses via fetch direct). */
export function getSupabaseRestConfig(): { url: string; anonKey: string } {
  if (!isSupabaseConfigured) {
    throw new Error("Supabase non configuré.");
  }
  return { url: supabaseUrl.replace(/\/$/, ""), anonKey: supabaseAnonKey };
}
