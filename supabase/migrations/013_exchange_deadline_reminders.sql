-- TOYSWAP — Phase 3.5 : rappels deadline 72h (J+1 / J+2) + annulation auto

ALTER TABLE exchanges
  ADD COLUMN IF NOT EXISTS reminder_48h_sent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reminder_24h_sent_at TIMESTAMPTZ;

CREATE OR REPLACE FUNCTION public.process_exchange_shipment_deadlines()
RETURNS TABLE(
  user_id UUID,
  title TEXT,
  body TEXT,
  data JSONB
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  rec RECORD;
BEGIN
  -- Annulation auto si deadline dépassée
  FOR rec IN
    SELECT e.id, e.initiator_id, e.recipient_id
    FROM exchanges e
    WHERE e.status = 'awaiting_shipment'
      AND e.shipment_deadline_at IS NOT NULL
      AND e.shipment_deadline_at < NOW()
  LOOP
    UPDATE exchanges
    SET status = 'cancelled',
        cancelled_at = NOW(),
        cancellation_reason = 'Délai de 72h dépassé — aucun envoi enregistré'
    WHERE id = rec.id;

    UPDATE profiles
    SET has_active_exchange = false, updated_at = NOW()
    WHERE id IN (rec.initiator_id, rec.recipient_id);

    PERFORM insert_notification(
      rec.initiator_id,
      'Échange annulé',
      'Délai de 72h dépassé — échange annulé automatiquement.',
      jsonb_build_object('type', 'exchange_cancelled', 'exchangeId', rec.id)
    );
    PERFORM insert_notification(
      rec.recipient_id,
      'Échange annulé',
      'Délai de 72h dépassé — échange annulé automatiquement.',
      jsonb_build_object('type', 'exchange_cancelled', 'exchangeId', rec.id)
    );

    user_id := rec.initiator_id;
    title := 'Échange annulé';
    body := 'Délai de 72h dépassé — échange annulé automatiquement.';
    data := jsonb_build_object('type', 'exchange_cancelled', 'exchangeId', rec.id);
    RETURN NEXT;

    user_id := rec.recipient_id;
    RETURN NEXT;
  END LOOP;

  -- J+1 : rappel à 48h restantes (24h après validation mutuelle)
  FOR rec IN
    SELECT e.id, e.initiator_id, e.recipient_id
    FROM exchanges e
    WHERE e.status = 'awaiting_shipment'
      AND e.shipment_deadline_at IS NOT NULL
      AND e.reminder_48h_sent_at IS NULL
      AND NOW() >= e.shipment_deadline_at - INTERVAL '48 hours'
      AND NOW() < e.shipment_deadline_at
  LOOP
    UPDATE exchanges SET reminder_48h_sent_at = NOW() WHERE id = rec.id;

    PERFORM insert_notification(
      rec.initiator_id,
      'Rappel expédition (48h)',
      'Il vous reste 48h pour expédier votre colis.',
      jsonb_build_object('type', 'exchange_shipment_reminder_48h', 'exchangeId', rec.id)
    );
    PERFORM insert_notification(
      rec.recipient_id,
      'Rappel expédition (48h)',
      'Il vous reste 48h pour expédier votre colis.',
      jsonb_build_object('type', 'exchange_shipment_reminder_48h', 'exchangeId', rec.id)
    );

    user_id := rec.initiator_id;
    title := 'Rappel expédition (48h)';
    body := 'Il vous reste 48h pour expédier votre colis.';
    data := jsonb_build_object('type', 'exchange_shipment_reminder_48h', 'exchangeId', rec.id);
    RETURN NEXT;

    user_id := rec.recipient_id;
    RETURN NEXT;
  END LOOP;

  -- J+2 : rappel à 24h restantes (48h après validation mutuelle)
  FOR rec IN
    SELECT e.id, e.initiator_id, e.recipient_id
    FROM exchanges e
    WHERE e.status = 'awaiting_shipment'
      AND e.shipment_deadline_at IS NOT NULL
      AND e.reminder_24h_sent_at IS NULL
      AND NOW() >= e.shipment_deadline_at - INTERVAL '24 hours'
      AND NOW() < e.shipment_deadline_at
  LOOP
    UPDATE exchanges SET reminder_24h_sent_at = NOW() WHERE id = rec.id;

    PERFORM insert_notification(
      rec.initiator_id,
      'Rappel expédition (24h)',
      'Il vous reste 24h pour expédier votre colis — dernière chance !',
      jsonb_build_object('type', 'exchange_shipment_reminder_24h', 'exchangeId', rec.id)
    );
    PERFORM insert_notification(
      rec.recipient_id,
      'Rappel expédition (24h)',
      'Il vous reste 24h pour expédier votre colis — dernière chance !',
      jsonb_build_object('type', 'exchange_shipment_reminder_24h', 'exchangeId', rec.id)
    );

    user_id := rec.initiator_id;
    title := 'Rappel expédition (24h)';
    body := 'Il vous reste 24h pour expédier votre colis — dernière chance !';
    data := jsonb_build_object('type', 'exchange_shipment_reminder_24h', 'exchangeId', rec.id);
    RETURN NEXT;

    user_id := rec.recipient_id;
    RETURN NEXT;
  END LOOP;

  RETURN;
END;
$$;

GRANT EXECUTE ON FUNCTION public.process_exchange_shipment_deadlines() TO service_role;
