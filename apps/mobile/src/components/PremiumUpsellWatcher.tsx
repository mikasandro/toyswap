import { useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { usePremiumUpsell } from "../contexts/PremiumUpsellContext";
import { countCompletedExchanges } from "../services/exchangeService";
import { useAuthStore } from "../stores/authStore";
import { FREE_EXCHANGES_PER_MONTH, isPremiumProfile } from "@loopi/shared";

/** Déclencheurs globaux (quota échanges, swappeur actif). */
export function PremiumUpsellWatcher() {
  const { tryShow } = usePremiumUpsell();
  const userId = useAuthStore((s) => s.session?.user?.id);
  const profile = useAuthStore((s) => s.profile);

  useFocusEffect(
    useCallback(() => {
      if (!userId || isPremiumProfile(profile)) return;

      void (async () => {
        if (profile?.exchangesThisMonth === FREE_EXCHANGES_PER_MONTH) {
          await tryShow("exchange_limit");
        }

        const completed = await countCompletedExchanges(userId);
        if (completed > 5) {
          await tryShow("active_swapper");
        }
      })();
    }, [profile?.exchangesThisMonth, tryShow, userId, profile])
  );

  return null;
}
