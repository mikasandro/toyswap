import type { Session } from "@supabase/supabase-js";
import { create } from "zustand";
import {
  fetchCurrentProfile,
  onAuthStateChange,
  signIn,
  signOut,
  signUp,
  signInWithOAuth,
  type SignInInput,
  type SignUpInput,
  type OAuthSignInOptions,
} from "../services/authService";
import type { Profile } from "@loopi/shared";
import { isSupabaseConfigured } from "../lib/supabase";
import { registerPushNotifications, clearPushToken, setupPushTokenRefresh } from "../services/pushService";
import { useNotificationStore } from "./notificationStore";

interface AuthState {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  initialized: boolean;
  init: () => () => void;
  login: (input: SignInInput) => Promise<void>;
  loginWithOAuth: (provider: "google" | "apple", options?: OAuthSignInOptions) => Promise<void>;
  register: (input: SignUpInput) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

let activePushRefreshUnsub: (() => void) | undefined;

function bindSessionSideEffects(session: Session | null) {
  if (session?.user) {
    useNotificationStore.getState().bindUser(session.user.id);
    activePushRefreshUnsub?.();
    activePushRefreshUnsub = setupPushTokenRefresh(session.user.id);
    setTimeout(() => {
      void registerPushNotifications(session.user.id);
    }, 1000);
    return;
  }

  activePushRefreshUnsub?.();
  activePushRefreshUnsub = undefined;
  useNotificationStore.getState().reset();
}

export const useAuthStore = create<AuthState>((set, get) => ({
  session: null,
  profile: null,
  loading: false,
  initialized: false,

  init: () => {
    if (!isSupabaseConfigured) {
      set({ initialized: true });
      return () => {};
    }

    let unsub = () => {};
    let initialSessionHandled = false;

    const applySession = async (nextSession: Session | null, markInitialized: boolean) => {
      let nextProfile: Profile | null = null;
      if (nextSession?.user) {
        nextProfile = await fetchCurrentProfile(nextSession.user.id);
        bindSessionSideEffects(nextSession);
      } else {
        bindSessionSideEffects(null);
      }

      set({
        session: nextSession,
        profile: nextProfile,
        ...(markInitialized ? { initialized: true } : {}),
      });
    };

    unsub = onAuthStateChange(async (event, nextSession) => {
      if (event === "INITIAL_SESSION") {
        if (initialSessionHandled) return;
        initialSessionHandled = true;
        await applySession(nextSession, true);
        return;
      }

      await applySession(nextSession, false);
    });

    const fallbackTimeout = setTimeout(() => {
      if (initialSessionHandled) return;
      initialSessionHandled = true;
      set({ initialized: true });
    }, 10_000);

    return () => {
      clearTimeout(fallbackTimeout);
      unsub();
    };
  },

  login: async (input) => {
    set({ loading: true });
    try {
      const { session } = await signIn(input);
      const profile = session?.user
        ? await fetchCurrentProfile(session.user.id)
        : null;
      set({ session, profile });
    } finally {
      set({ loading: false });
    }
  },

  loginWithOAuth: async (provider, options) => {
    set({ loading: true });
    try {
      const { session } = await signInWithOAuth(provider, options);
      const profile = session?.user
        ? await fetchCurrentProfile(session.user.id)
        : null;
      set({ session, profile });
    } finally {
      set({ loading: false });
    }
  },

  register: async (input) => {
    set({ loading: true });
    try {
      const { session } = await signUp(input);
      const profile = session?.user
        ? await fetchCurrentProfile(session.user.id)
        : null;
      set({ session, profile });
    } finally {
      set({ loading: false });
    }
  },

  logout: async () => {
    const userId = get().session?.user?.id;
    if (userId) {
      await clearPushToken(userId);
    }
    await signOut();
    useNotificationStore.getState().reset();
    set({ session: null, profile: null });
  },

  refreshProfile: async () => {
    const userId = get().session?.user?.id;
    if (!userId) return;
    const profile = await fetchCurrentProfile(userId);
    set({ profile });
  },
}));
