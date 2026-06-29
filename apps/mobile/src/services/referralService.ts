import {
  REFERRAL_FIRST_DONATION_BONUS_SLOTS,
  REFERRAL_REFERRER_FREE_DAYS,
  REFERRAL_SIGNUP_BONUS_SLOTS,
  getEffectiveDonationReceivedLimit,
  hasReachedFreeDonationReceivedLimit,
} from "@loopi/shared";
import { supabase } from "../lib/supabase";

export async function fetchMyReferralCode(): Promise<string | null> {
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select("referral_code, referred_by")
    .eq("id", user.id)
    .single();

  if (error) throw error;
  return data?.referral_code ?? null;
}

export interface ReferralStatus {
  referralCode: string;
  hasReferrer: boolean;
  referralPremiumUntil?: string;
  referralBonusReceivedSlots: number;
  effectiveDonationLimit: number;
  donationsReceivedCount: number;
  successfulReferrals: number;
}

export async function fetchReferralStatus(): Promise<ReferralStatus> {
  if (!supabase) throw new Error("Supabase non configuré.");

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Connectez-vous pour accéder au parrainage.");

  const { data, error } = await supabase
    .from("profiles")
    .select(
      "referral_code, referred_by, referral_premium_until, referral_bonus_received_slots, donations_received_count"
    )
    .eq("id", user.id)
    .single();

  if (error || !data?.referral_code) {
    throw new Error("Impossible de charger votre code parrainage.");
  }

  const { count, error: grantsError } = await supabase
    .from("referral_reward_grants")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("reward_type", "first_donation_referrer");

  let successfulReferrals = count ?? 0;
  if (grantsError) {
    const { count: legacyCount } = await supabase
      .from("point_events")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("type", "referral_success");
    successfulReferrals = legacyCount ?? 0;
  }

  const profileSlice = {
    donationsReceivedCount: data.donations_received_count ?? 0,
    referralBonusReceivedSlots: data.referral_bonus_received_slots ?? 0,
  };

  return {
    referralCode: data.referral_code,
    hasReferrer: !!data.referred_by,
    referralPremiumUntil: data.referral_premium_until ?? undefined,
    referralBonusReceivedSlots: profileSlice.referralBonusReceivedSlots,
    effectiveDonationLimit: getEffectiveDonationReceivedLimit(profileSlice),
    donationsReceivedCount: profileSlice.donationsReceivedCount,
    successfulReferrals,
  };
}

export async function applyReferralCode(code: string): Promise<void> {
  if (!supabase) throw new Error("Supabase non configuré.");

  const trimmed = code.trim();
  if (trimmed.length < 4) {
    throw new Error("Code parrainage invalide.");
  }

  const { error } = await supabase.rpc("apply_referral_code", { p_code: trimmed });
  if (error) throw new Error(error.message);
}

export function getReferralShareMessage(code: string): string {
  return (
    `Rejoins Loopi avec mon code parrain ${code.toUpperCase()} ! 🧸\n\n` +
    `• Toi : +${REFERRAL_SIGNUP_BONUS_SLOTS} don reçu à l'inscription, +${REFERRAL_FIRST_DONATION_BONUS_SLOTS} au 1er don\n` +
    `• Moi : +${REFERRAL_FIRST_DONATION_BONUS_SLOTS} dons reçus au 1er don + 1 mois Loopi Plus si tu t'abonnes\n\n` +
    `Donne et reçois des jouets entre parents sur Loopi.`
  );
}

export function hasActiveReferralPremium(until?: string): boolean {
  return !!until && new Date(until) > new Date();
}

export function formatReferrerRewardLabel(): string {
  return `${REFERRAL_REFERRER_FREE_DAYS} jours de Premium offerts`;
}
