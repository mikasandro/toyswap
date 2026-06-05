-- TOYSWAP — Frais de service par envoi (1 €)

ALTER TABLE exchanges
  ADD COLUMN IF NOT EXISTS service_fee_paid_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS service_fee_eur NUMERIC(5, 2) DEFAULT 1.00;
