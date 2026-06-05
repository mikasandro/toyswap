export type PremiumUpsellTrigger =
  | "exchange_limit"
  | "swipe_limit"
  | "alert_limit"
  | "active_swapper";

export const PREMIUM_UPSELL_MESSAGES: Record<PremiumUpsellTrigger, string> = {
  exchange_limit:
    "Tu as atteint ta limite de 3 échanges. Passe à Premium pour échanger sans limite !",
  swipe_limit:
    "Tu as utilisé tes 3 swipes aujourd'hui. Débloque les swipes illimités avec Premium !",
  alert_limit:
    "Tu as utilisé tes 3 alertes à vie. Avec Premium, tu peux en créer autant que tu veux.",
  active_swapper:
    "Tu es un vrai Swappeur ! Passe à Premium pour profiter pleinement de l'application.",
};

export const PREMIUM_UPSELL_EMOJI: Record<PremiumUpsellTrigger, string> = {
  exchange_limit: "🔄",
  swipe_limit: "❤️",
  alert_limit: "🔔",
  active_swapper: "⭐",
};
