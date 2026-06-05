-- Offre Premium : essai 14j, grâce 15j après résiliation < 30j
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS premium_grace_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS subscription_started_at TIMESTAMPTZ;
