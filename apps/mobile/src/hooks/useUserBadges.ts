import { useCallback, useEffect, useState } from "react";
import { useFocusEffect } from "expo-router";
import type { LoopiBadge } from "@loopi/shared";
import {
  fetchUserBadges,
  getBadgesForPoints,
  syncMyBadges,
} from "../services/badgeService";
import { syncProfileQuota } from "../services/profileService";
import { useAuthStore } from "../stores/authStore";

export function useUserBadges() {
  const userId = useAuthStore((s) => s.session?.user?.id);
  const profile = useAuthStore((s) => s.profile);
  const refreshProfile = useAuthStore((s) => s.refreshProfile);
  const pointsTotal = profile?.pointsTotal ?? 0;

  const [badges, setBadges] = useState<LoopiBadge[]>(() => getBadgesForPoints(pointsTotal));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!userId) {
      setBadges([]);
      setError(null);
      return;
    }

    setLoading(true);
    try {
      setError(null);
      await syncProfileQuota();
      await refreshProfile().catch(() => {});
      await syncMyBadges();
      const latestPoints = useAuthStore.getState().profile?.pointsTotal ?? pointsTotal;
      const nextBadges = await fetchUserBadges(userId, latestPoints);
      setBadges(nextBadges);
    } catch (err) {
      setBadges(getBadgesForPoints(useAuthStore.getState().profile?.pointsTotal ?? pointsTotal));
      setError(err instanceof Error ? err.message : "Impossible de charger les badges.");
    } finally {
      setLoading(false);
    }
  }, [pointsTotal, refreshProfile, userId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh])
  );

  return {
    badges,
    loading,
    error,
    pointsTotal,
    isLoggedIn: !!userId,
    refresh,
  };
}
