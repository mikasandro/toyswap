import { router } from "expo-router";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { PremiumUpsellModal } from "../components/ui/PremiumUpsellModal";
import type { PremiumUpsellTrigger } from "../constants/premiumUpsell";
import {
  markPremiumUpsellShown,
  shouldShowPremiumUpsell,
} from "../services/premiumUpsellService";
import { useAuthStore } from "../stores/authStore";
import { isPremiumProfile } from "@loopi/shared";

interface PremiumUpsellContextValue {
  tryShow: (trigger: PremiumUpsellTrigger) => Promise<void>;
}

const PremiumUpsellContext = createContext<PremiumUpsellContextValue | null>(null);

export function PremiumUpsellProvider({ children }: { children: ReactNode }) {
  const profile = useAuthStore((s) => s.profile);
  const [visible, setVisible] = useState(false);
  const [trigger, setTrigger] = useState<PremiumUpsellTrigger | null>(null);

  const close = useCallback(() => {
    setVisible(false);
    setTrigger(null);
  }, []);

  const tryShow = useCallback(
    async (nextTrigger: PremiumUpsellTrigger) => {
      if (isPremiumProfile(profile)) return;
      const allowed = await shouldShowPremiumUpsell(nextTrigger);
      if (!allowed) return;
      setTrigger(nextTrigger);
      setVisible(true);
      await markPremiumUpsellShown(nextTrigger);
    },
    [profile]
  );

  const goPremium = useCallback(() => {
    close();
    router.push("/subscription");
  }, [close]);

  const value = useMemo(() => ({ tryShow }), [tryShow]);

  return (
    <PremiumUpsellContext.Provider value={value}>
      {children}
      <PremiumUpsellModal
        visible={visible}
        trigger={trigger}
        onClose={close}
        onGoPremium={goPremium}
      />
    </PremiumUpsellContext.Provider>
  );
}

export function usePremiumUpsell(): PremiumUpsellContextValue {
  const ctx = useContext(PremiumUpsellContext);
  if (!ctx) {
    throw new Error("usePremiumUpsell doit être utilisé dans PremiumUpsellProvider");
  }
  return ctx;
}
