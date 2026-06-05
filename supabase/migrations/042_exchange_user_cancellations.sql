-- Annulations volontaires : compteur par utilisateur + traçabilité

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS cancellation_count INTEGER NOT NULL DEFAULT 0
    CHECK (cancellation_count >= 0);

ALTER TABLE exchanges
  ADD COLUMN IF NOT EXISTS cancelled_by UUID REFERENCES profiles(id);

COMMENT ON COLUMN profiles.cancellation_count IS 'Annulations volontaires (max 5 par utilisateur)';
COMMENT ON COLUMN exchanges.cancelled_by IS 'Participant ayant annulé volontairement avant expédition';
