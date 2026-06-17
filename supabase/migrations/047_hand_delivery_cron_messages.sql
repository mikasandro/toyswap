-- Rappels et annulations adaptés au mode de livraison (remise en main propre vs colis)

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
  cancel_body TEXT;
  reminder_48_body TEXT;
  reminder_24_body TEXT;
  cancel_title TEXT := 'Échange annulé';
BEGIN
  FOR rec IN
    SELECT e.id, e.initiator_id, e.recipient_id, e.delivery_method
    FROM exchanges e
    WHERE e.status = 'awaiting_shipment'
      AND e.shipment_deadline_at IS NOT NULL
      AND e.shipment_deadline_at < NOW()
  LOOP
    cancel_body := CASE
      WHEN rec.delivery_method = 'hand_delivery' THEN
        'Délai de 72h dépassé — remise non confirmée, échange annulé.'
      ELSE
        'Délai de 72h dépassé — échange annulé automatiquement.'
    END;

    UPDATE exchanges
    SET status = 'cancelled',
        cancelled_at = NOW(),
        cancellation_reason = CASE
          WHEN rec.delivery_method = 'hand_delivery' THEN
            'Délai de 72h dépassé — remise non confirmée'
          ELSE
            'Délai de 72h dépassé — aucun envoi enregistré'
        END
    WHERE id = rec.id;

    UPDATE profiles
    SET has_active_exchange = false, updated_at = NOW()
    WHERE id IN (rec.initiator_id, rec.recipient_id);

    PERFORM penalize_failed_shipment(rec.initiator_id);
    PERFORM penalize_failed_shipment(rec.recipient_id);

    PERFORM insert_notification(
      rec.initiator_id,
      cancel_title,
      cancel_body,
      jsonb_build_object('type', 'exchange_cancelled', 'exchangeId', rec.id)
    );
    PERFORM insert_notification(
      rec.recipient_id,
      cancel_title,
      cancel_body,
      jsonb_build_object('type', 'exchange_cancelled', 'exchangeId', rec.id)
    );

    user_id := rec.initiator_id;
    title := cancel_title;
    body := cancel_body;
    data := jsonb_build_object('type', 'exchange_cancelled', 'exchangeId', rec.id);
    RETURN NEXT;

    user_id := rec.recipient_id;
    RETURN NEXT;
  END LOOP;

  FOR rec IN
    SELECT e.id, e.initiator_id, e.recipient_id, e.delivery_method
    FROM exchanges e
    WHERE e.status = 'awaiting_shipment'
      AND e.shipment_deadline_at IS NOT NULL
      AND e.reminder_48h_sent_at IS NULL
      AND NOW() >= e.shipment_deadline_at - INTERVAL '48 hours'
      AND NOW() < e.shipment_deadline_at
  LOOP
    reminder_48_body := CASE
      WHEN rec.delivery_method = 'hand_delivery' THEN
        'Il vous reste 48h pour confirmer la remise en main propre.'
      ELSE
        'Il vous reste 48h pour expédier votre colis.'
    END;

    UPDATE exchanges SET reminder_48h_sent_at = NOW() WHERE id = rec.id;

    PERFORM insert_notification(
      rec.initiator_id,
      'Rappel (48h)',
      reminder_48_body,
      jsonb_build_object('type', 'exchange_shipment_reminder_48h', 'exchangeId', rec.id)
    );
    PERFORM insert_notification(
      rec.recipient_id,
      'Rappel (48h)',
      reminder_48_body,
      jsonb_build_object('type', 'exchange_shipment_reminder_48h', 'exchangeId', rec.id)
    );

    user_id := rec.initiator_id;
    title := 'Rappel (48h)';
    body := reminder_48_body;
    data := jsonb_build_object('type', 'exchange_shipment_reminder_48h', 'exchangeId', rec.id);
    RETURN NEXT;

    user_id := rec.recipient_id;
    RETURN NEXT;
  END LOOP;

  FOR rec IN
    SELECT e.id, e.initiator_id, e.recipient_id, e.delivery_method
    FROM exchanges e
    WHERE e.status = 'awaiting_shipment'
      AND e.shipment_deadline_at IS NOT NULL
      AND e.reminder_24h_sent_at IS NULL
      AND NOW() >= e.shipment_deadline_at - INTERVAL '24 hours'
      AND NOW() < e.shipment_deadline_at
  LOOP
    reminder_24_body := CASE
      WHEN rec.delivery_method = 'hand_delivery' THEN
        'Il vous reste 24h pour confirmer la remise — dernière chance !'
      ELSE
        'Il vous reste 24h pour expédier votre colis — dernière chance !'
    END;

    UPDATE exchanges SET reminder_24h_sent_at = NOW() WHERE id = rec.id;

    PERFORM insert_notification(
      rec.initiator_id,
      'Rappel (24h)',
      reminder_24_body,
      jsonb_build_object('type', 'exchange_shipment_reminder_24h', 'exchangeId', rec.id)
    );
    PERFORM insert_notification(
      rec.recipient_id,
      'Rappel (24h)',
      reminder_24_body,
      jsonb_build_object('type', 'exchange_shipment_reminder_24h', 'exchangeId', rec.id)
    );

    user_id := rec.initiator_id;
    title := 'Rappel (24h)';
    body := reminder_24_body;
    data := jsonb_build_object('type', 'exchange_shipment_reminder_24h', 'exchangeId', rec.id);
    RETURN NEXT;

    user_id := rec.recipient_id;
    RETURN NEXT;
  END LOOP;
END;
$$;
