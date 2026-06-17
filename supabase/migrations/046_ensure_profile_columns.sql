-- Colonnes profil optionnelles (idempotent) — aligne la prod avec PROFILE_SELECT

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS premium_grace_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS subscription_started_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS referral_premium_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS referral_intro_eligible BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS referral_intro_redeemed BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS retention_offer_used BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS leaderboard_premium_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS failed_shipments_streak INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS suspended_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS exchanges_month_reset_at TIMESTAMPTZ NOT NULL DEFAULT date_trunc('month', NOW()) + INTERVAL '1 month',
  ADD COLUMN IF NOT EXISTS cancellation_count INTEGER NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'profiles_cancellation_count_check'
  ) THEN
    ALTER TABLE profiles
      ADD CONSTRAINT profiles_cancellation_count_check
      CHECK (cancellation_count >= 0);
  END IF;
END $$;
