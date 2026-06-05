/** Récompenses mensuelles Top Loopiz — extensible pour de futurs types. */
export type MonthlyLeaderboardRewardId = "premium_free_month";

export interface MonthlyLeaderboardReward {
  id: MonthlyLeaderboardRewardId;
  enabled: boolean;
  topCount: number;
  title: string;
  body: string;
}

export const MONTHLY_TOP_LOOPIZ_REWARDS: readonly MonthlyLeaderboardReward[] = [
  {
    id: "premium_free_month",
    enabled: true,
    topCount: 3,
    title: "🏆 Récompenses du mois",
    body:
      "Les 3 premiers du Top Loopiz gagnent un abonnement Loopi Premium gratuit pour le mois suivant !\nPlus il y aura d'utilisateurs, plus les récompenses seront belles.",
  },
] as const;

export const LEADERBOARD_REWARD_TOP_COUNT = MONTHLY_TOP_LOOPIZ_REWARDS.find(
  (r) => r.id === "premium_free_month" && r.enabled
)?.topCount ?? 3;
