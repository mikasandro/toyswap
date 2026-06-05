import {
  formatPriceEur,
  POINTS,
  REFERRAL_REFERRER_FREE_DAYS,
  SUBSCRIPTION_INTRO_PRICE_EUR,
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
  referralIntroEligible: boolean;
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
      "referral_code, referred_by, referral_premium_until, referral_intro_eligible"
    )
    .eq("id", user.id)
    .single();

  if (error || !data?.referral_code) {
    throw new Error("Impossible de charger votre code parrainage.");
  }

  const { count } = await supabase
    .from("point_events")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("type", "referral_success");

  return {
    referralCode: data.referral_code,
    hasReferrer: !!data.referred_by,
    referralPremiumUntil: data.referral_premium_until ?? undefined,
    referralIntroEligible: !!data.referral_intro_eligible,
    successfulReferrals: count ?? 0,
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
    `• Toi : 1er mois Premium à ${formatPriceEur(SUBSCRIPTION_INTRO_PRICE_EUR)}\n` +
    `• Moi : 1 mois gratuit quand tu complètes ton 1er échange (+ ${POINTS.REFERRAL_SUCCESS} pts)\n\n` +
    `Échange des jouets entre parents sur Loopi.`
  );
}

export function hasActiveReferralPremium(until?: string): boolean {
  return !!until && new Date(until) > new Date();
}

export function formatReferrerRewardLabel(): string {
  return `${REFERRAL_REFERRER_FREE_DAYS} jours de Premium offerts`;
}
