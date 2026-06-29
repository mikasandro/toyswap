import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import { AppState, type AppStateStatus, Platform } from "react-native";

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

/** SecureStore limite ~2048 octets ; les grosses sessions passent par AsyncStorage. */
const SECURE_STORE_MAX_BYTES = 2048;

function canUseSecureStore(value: string): boolean {
  return new TextEncoder().encode(value).length <= SECURE_STORE_MAX_BYTES;
}

/** Stockage auth durable : SecureStore en priorité, AsyncStorage en secours (pas de RAM). */
const authStorage = isNativeApp
  ? {
      getItem: async (key: string) => {
        try {
          const secureValue = await SecureStore.getItemAsync(key);
          if (secureValue != null) return secureValue;
        } catch {
          /* fallback AsyncStorage */
        }
        return AsyncStorage.getItem(key);
      },
      setItem: async (key: string, value: string) => {
        if (canUseSecureStore(value)) {
          try {
            await SecureStore.setItemAsync(key, value);
            await AsyncStorage.removeItem(key).catch(() => {});
            return;
          } catch {
            /* fallback AsyncStorage */
          }
        } else {
          await SecureStore.deleteItemAsync(key).catch(() => {});
        }
        await AsyncStorage.setItem(key, value);
      },
      removeItem: async (key: string) => {
        await SecureStore.deleteItemAsync(key).catch(() => {});
        await AsyncStorage.removeItem(key).catch(() => {});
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

/** Rafraîchit le jeton quand l'app revient au premier plan (pattern Supabase RN). */
export function setupSupabaseAuthAutoRefresh(): () => void {
  if (!supabase || !isNativeApp) return () => {};

  const handleAppState = (state: AppStateStatus) => {
    if (state === "active") {
      void supabase!.auth.startAutoRefresh();
    } else {
      void supabase!.auth.stopAutoRefresh();
    }
  };

  handleAppState(AppState.currentState);
  const subscription = AppState.addEventListener("change", handleAppState);

  return () => {
    subscription.remove();
    void supabase?.auth.stopAutoRefresh();
  };
}

/** Config REST (auth via supabase-js, données adresses via fetch direct). */
export function getSupabaseRestConfig(): { url: string; anonKey: string } {
  if (!isSupabaseConfigured) {
    throw new Error("Supabase non configuré.");
  }
  return { url: supabaseUrl.replace(/\/$/, ""), anonKey: supabaseAnonKey };
}
