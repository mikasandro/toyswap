import { create } from "zustand";
import {
  fetchUnreadCount,
  subscribeToNotifications,
} from "../services/notificationService";
import { isSupabaseConfigured } from "../lib/supabase";

interface NotificationState {
  unreadCount: number;
  refreshUnreadCount: (userId: string) => Promise<void>;
  reset: () => void;
  bindUser: (userId: string | undefined) => () => void;
}

let activeUnsub: (() => void) | undefined;

export const useNotificationStore = create<NotificationState>((set) => ({
  unreadCount: 0,

  refreshUnreadCount: async (userId) => {
    if (!isSupabaseConfigured || !userId) {
      set({ unreadCount: 0 });
      return;
    }
    try {
      const count = await fetchUnreadCount(userId);
      set({ unreadCount: count });
    } catch {
      set({ unreadCount: 0 });
    }
  },

  reset: () => {
    activeUnsub?.();
    activeUnsub = undefined;
    set({ unreadCount: 0 });
  },

  bindUser: (userId) => {
    activeUnsub?.();
    activeUnsub = undefined;

    if (!userId || !isSupabaseConfigured) {
      set({ unreadCount: 0 });
      return () => {};
    }

    void useNotificationStore.getState().refreshUnreadCount(userId);

    activeUnsub = subscribeToNotifications(userId, () => {
      void useNotificationStore.getState().refreshUnreadCount(userId);
    });

    return () => {
      activeUnsub?.();
      activeUnsub = undefined;
      set({ unreadCount: 0 });
    };
  },
}));
