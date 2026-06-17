-- Adresses d'expédition et bordereaux par participant d'échange

CREATE TYPE exchange_shipment_status AS ENUM (
  'pending',
  'label_created',
  'shipped',
  'failed'
);

CREATE TABLE shipping_addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  address_line1 TEXT NOT NULL,
  address_line2 TEXT,
  postal_code TEXT NOT NULL,
  city TEXT NOT NULL,
  country_code TEXT NOT NULL DEFAULT 'FR',
  is_default BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX shipping_addresses_user_id_idx ON shipping_addresses(user_id);

CREATE TABLE exchange_shipments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exchange_id UUID NOT NULL REFERENCES exchanges(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id),
  role TEXT NOT NULL CHECK (role IN ('initiator', 'recipient')),
  carrier delivery_method NOT NULL,
  status exchange_shipment_status NOT NULL DEFAULT 'pending',
  tracking_number TEXT,
  label_pdf_path TEXT,
  label_external_id TEXT,
  weight_g INTEGER NOT NULL DEFAULT 1000 CHECK (weight_g > 0 AND weight_g <= 30000),
  relay_point_id TEXT,
  relay_point_name TEXT,
  shipping_cost_cents INTEGER CHECK (shipping_cost_cents IS NULL OR shipping_cost_cents >= 0),
  shipping_quote_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (exchange_id, user_id)
);

CREATE INDEX exchange_shipments_exchange_id_idx ON exchange_shipments(exchange_id);

ALTER TABLE shipping_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE exchange_shipments ENABLE ROW LEVEL SECURITY;

CREATE POLICY shipping_addresses_select_own ON shipping_addresses
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY shipping_addresses_insert_own ON shipping_addresses
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY shipping_addresses_update_own ON shipping_addresses
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY shipping_addresses_delete_own ON shipping_addresses
  FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY exchange_shipments_select_participant ON exchange_shipments
  FOR SELECT USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM exchanges e
      WHERE e.id = exchange_shipments.exchange_id
        AND (e.initiator_id = auth.uid() OR e.recipient_id = auth.uid())
        AND e.status IN (
          'accepted', 'mutually_validated', 'awaiting_shipment',
          'shipped', 'received', 'completed'
        )
    )
  );

CREATE POLICY exchange_shipments_insert_participant ON exchange_shipments
  FOR INSERT WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM exchanges e
      WHERE e.id = exchange_id
        AND (e.initiator_id = auth.uid() OR e.recipient_id = auth.uid())
        AND e.status IN ('awaiting_shipment', 'accepted', 'mutually_validated')
    )
  );

CREATE POLICY exchange_shipments_update_own ON exchange_shipments
  FOR UPDATE USING (auth.uid() = user_id);

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'shipping-labels',
  'shipping-labels',
  false,
  5242880,
  ARRAY['application/pdf']::text[]
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY shipping_labels_select_participant ON storage.objects
  FOR SELECT USING (
    bucket_id = 'shipping-labels'
    AND auth.role() = 'authenticated'
    AND EXISTS (
      SELECT 1 FROM exchange_shipments es
      JOIN exchanges e ON e.id = es.exchange_id
      WHERE es.label_pdf_path = storage.objects.name
        AND (e.initiator_id = auth.uid() OR e.recipient_id = auth.uid())
    )
  );
