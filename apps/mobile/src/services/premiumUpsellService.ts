import AsyncStorage from "@react-native-async-storage/async-storage";
import type { PremiumUpsellTrigger } from "../constants/premiumUpsell";

const STORAGE_PREFIX = "@loopi/premium_upsell_shown/";

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function monthKey(): string {
  return new Date().toISOString().slice(0, 7);
}

function dedupeKey(trigger: PremiumUpsellTrigger): string {
  switch (trigger) {
    case "exchange_limit":
      return `${STORAGE_PREFIX}exchange_limit_${monthKey()}`;
    case "donation_received_limit":
      return `${STORAGE_PREFIX}donation_received_limit`;
    case "swipe_limit":
      return `${STORAGE_PREFIX}swipe_limit_${todayKey()}`;
    case "alert_limit":
      return `${STORAGE_PREFIX}alert_limit`;
    case "active_swapper":
      return `${STORAGE_PREFIX}active_swapper`;
    default: {
      const _exhaustive: never = trigger;
      return `${STORAGE_PREFIX}${_exhaustive}`;
    }
  }
}

export async function shouldShowPremiumUpsell(trigger: PremiumUpsellTrigger): Promise<boolean> {
  const key = dedupeKey(trigger);
  const shown = await AsyncStorage.getItem(key);
  return shown !== "1";
}

export async function markPremiumUpsellShown(trigger: PremiumUpsellTrigger): Promise<void> {
  await AsyncStorage.setItem(dedupeKey(trigger), "1");
}
