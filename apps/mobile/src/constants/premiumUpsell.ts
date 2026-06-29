export type PremiumUpsellTrigger =
  | "exchange_limit"
  | "donation_received_limit"
  | "swipe_limit"
  | "alert_limit"
  | "active_swapper";

export const PREMIUM_UPSELL_MESSAGES: Record<PremiumUpsellTrigger, string> = {
  donation_received_limit:
    "Tu as reçu tous tes dons gratuits. Passe à Loopi Plus pour demander jusqu'à 5 dons par mois.",
  exchange_limit:
    "Tu as atteint tes 5 demandes de don ce mois-ci. Renouvellement le 1er du mois.",
  swipe_limit:
    "Tu as utilisé tes 5 swipes aujourd'hui. Reviens demain pour en découvrir d'autres !",
  alert_limit:
    "Tu as utilisé tes 3 alertes à vie. Avec Loopi Plus, tu peux en créer autant que tu veux.",
  active_swapper:
    "Tu es un vrai Loopieur ! Passe à Loopi Plus pour demander jusqu'à 5 dons par mois.",
};

export const PREMIUM_UPSELL_EMOJI: Record<PremiumUpsellTrigger, string> = {
  donation_received_limit: "🎁",
  exchange_limit: "🔄",
  swipe_limit: "❤️",
  alert_limit: "🔔",
  active_swapper: "⭐",
};
