import { FREE_DONATIONS_RECEIVED_LIMIT, type Profile } from "./types";

export const REFERRAL_SIGNUP_BONUS_SLOTS = 1;
export const REFERRAL_FIRST_DONATION_BONUS_SLOTS = 2;

export function getReferralBonusReceivedSlots(
  profile: Pick<Profile, "referralBonusReceivedSlots"> | null | undefined
): number {
  return Math.max(0, profile?.referralBonusReceivedSlots ?? 0);
}

export function getEffectiveDonationReceivedLimit(
  profile:
    | Pick<Profile, "donationsReceivedCount" | "referralBonusReceivedSlots">
    | null
    | undefined
): number {
  return FREE_DONATIONS_RECEIVED_LIMIT + getReferralBonusReceivedSlots(profile);
}

export function getRemainingFreeDonationsReceived(
  profile:
    | Pick<Profile, "donationsReceivedCount" | "referralBonusReceivedSlots">
    | null
    | undefined
): number {
  if (!profile) return 0;
  return Math.max(
    0,
    getEffectiveDonationReceivedLimit(profile) - profile.donationsReceivedCount
  );
}

export function hasReachedFreeDonationReceivedLimit(
  profile:
    | Pick<Profile, "donationsReceivedCount" | "referralBonusReceivedSlots">
    | null
    | undefined
): boolean {
  if (!profile) return true;
  return profile.donationsReceivedCount >= getEffectiveDonationReceivedLimit(profile);
}
