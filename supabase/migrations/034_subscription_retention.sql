-- Enquête de sortie et suivi offre de rétention

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS retention_offer_used BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS subscription_cancellation_surveys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('retained', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cancellation_surveys_user
  ON subscription_cancellation_surveys (user_id, created_at DESC);

ALTER TABLE subscription_cancellation_surveys ENABLE ROW LEVEL SECURITY;

CREATE POLICY "cancellation_surveys_select_own"
  ON subscription_cancellation_surveys FOR SELECT
  USING (auth.uid() = user_id);
