-- TOYSWAP — Échanges : validation mutuelle + policies RLS + Realtime chat

ALTER TABLE exchanges
  ADD COLUMN IF NOT EXISTS initiator_confirmed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS recipient_confirmed_at TIMESTAMPTZ;

CREATE POLICY "exchanges_select_participant"
  ON exchanges FOR SELECT
  USING (auth.uid() = initiator_id OR auth.uid() = recipient_id);

CREATE POLICY "exchanges_insert_initiator"
  ON exchanges FOR INSERT
  WITH CHECK (auth.uid() = initiator_id);

CREATE POLICY "exchanges_update_participant"
  ON exchanges FOR UPDATE
  USING (auth.uid() = initiator_id OR auth.uid() = recipient_id);

CREATE POLICY "exchange_messages_select_participant"
  ON exchange_messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM exchanges e
      WHERE e.id = exchange_id
        AND (e.initiator_id = auth.uid() OR e.recipient_id = auth.uid())
    )
  );

CREATE POLICY "exchange_messages_insert_participant"
  ON exchange_messages FOR INSERT
  WITH CHECK (
    auth.uid() = sender_id
    AND EXISTS (
      SELECT 1 FROM exchanges e
      WHERE e.id = exchange_id
        AND (e.initiator_id = auth.uid() OR e.recipient_id = auth.uid())
    )
  );

-- Realtime pour le chat (ignorer si déjà ajouté)
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE exchange_messages;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
