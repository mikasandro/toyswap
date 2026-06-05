-- Frais de service et expédition par participant (échange = les 2 ; don = receveur paie, donneur expédie)

ALTER TABLE exchanges
  ADD COLUMN IF NOT EXISTS initiator_service_fee_paid_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS recipient_service_fee_paid_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS initiator_service_fee_eur NUMERIC(5, 2),
  ADD COLUMN IF NOT EXISTS recipient_service_fee_eur NUMERIC(5, 2),
  ADD COLUMN IF NOT EXISTS initiator_tracking_number TEXT,
  ADD COLUMN IF NOT EXISTS recipient_tracking_number TEXT,
  ADD COLUMN IF NOT EXISTS initiator_shipped_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS recipient_shipped_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS initiator_received_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS recipient_received_at TIMESTAMPTZ;

-- Rétrocompatibilité : anciens dons et échanges
UPDATE exchanges
SET initiator_service_fee_paid_at = service_fee_paid_at,
    initiator_service_fee_eur = service_fee_eur
WHERE service_fee_paid_at IS NOT NULL
  AND initiator_service_fee_paid_at IS NULL;

UPDATE exchanges
SET recipient_tracking_number = tracking_number,
    recipient_shipped_at = shipped_at
WHERE type = 'don'
  AND shipped_at IS NOT NULL
  AND recipient_shipped_at IS NULL;

UPDATE exchanges
SET initiator_tracking_number = tracking_number,
    initiator_shipped_at = shipped_at
WHERE type = 'swap'
  AND shipped_at IS NOT NULL
  AND initiator_shipped_at IS NULL
  AND recipient_shipped_at IS NULL;
