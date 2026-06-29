import { useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { usePremiumUpsell } from "../contexts/PremiumUpsellContext";
import { useAuthStore } from "../stores/authStore";
import {
  hasReachedFreeDonationReceivedLimit,
  isPremiumProfile,
} from "@loopi/shared";

/** Déclencheur global : limite de dons reçus atteinte (gratuit). */
export function PremiumUpsellWatcher() {
  const { tryShow } = usePremiumUpsell();
  const userId = useAuthStore((s) => s.session?.user?.id);
  const profile = useAuthStore((s) => s.profile);

  useFocusEffect(
    useCallback(() => {
      if (!userId || !profile || isPremiumProfile(profile)) return;

      if (hasReachedFreeDonationReceivedLimit(profile)) {
        void tryShow("donation_received_limit");
      }
    }, [profile, tryShow, userId])
  );

  return null;
}
