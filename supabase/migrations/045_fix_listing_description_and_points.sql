-- Description annonce optionnelle (0–2000) + points échange/don à 100

ALTER TABLE listings DROP CONSTRAINT IF EXISTS listings_description_check;

ALTER TABLE listings
  ADD CONSTRAINT listings_description_check
  CHECK (char_length(description) BETWEEN 0 AND 2000);

CREATE OR REPLACE FUNCTION public.complete_exchange_side_effects()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_referrer_id uuid;
  v_completed_count integer;
  v_referral_rows integer;
BEGIN
  IF NEW.status = 'completed'
     AND (OLD.status IS NULL OR OLD.status IS DISTINCT FROM 'completed') THEN

    INSERT INTO point_events (user_id, type, points, reference_id)
    SELECT NEW.recipient_id, 'exchange_received', 100, NEW.id
    WHERE NOT EXISTS (
      SELECT 1 FROM point_events pe
      WHERE pe.reference_id = NEW.id
        AND pe.type = 'exchange_received'
        AND pe.user_id = NEW.recipient_id
    );

    UPDATE profiles
    SET has_active_exchange = false,
        exchanges_this_month = exchanges_this_month + 1,
        updated_at = NOW()
    WHERE id IN (NEW.initiator_id, NEW.recipient_id);

    FOREACH v_user_id IN ARRAY ARRAY[NEW.initiator_id, NEW.recipient_id]
    LOOP
      SELECT referred_by INTO v_referrer_id
      FROM profiles
      WHERE id = v_user_id;

      IF v_referrer_id IS NULL THEN
        CONTINUE;
      END IF;

      SELECT count(*)::integer INTO v_completed_count
      FROM exchanges e
      WHERE e.status = 'completed'
        AND (e.initiator_id = v_user_id OR e.recipient_id = v_user_id);

      IF v_completed_count <> 1 THEN
        CONTINUE;
      END IF;

      INSERT INTO point_events (user_id, type, points, reference_id)
      SELECT v_referrer_id, 'referral_success', 1000, v_user_id
      WHERE NOT EXISTS (
        SELECT 1 FROM point_events pe
        WHERE pe.type = 'referral_success'
          AND pe.reference_id = v_user_id
      );

      GET DIAGNOSTICS v_referral_rows = ROW_COUNT;

      IF v_referral_rows > 0 THEN
        PERFORM public.grant_referrer_free_month(v_referrer_id);
      END IF;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_exchange_events()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  initiator_name TEXT;
  recipient_name TEXT;
BEGIN
  SELECT display_name INTO initiator_name FROM profiles WHERE id = NEW.initiator_id;
  SELECT display_name INTO recipient_name FROM profiles WHERE id = NEW.recipient_id;

  IF TG_OP = 'INSERT' AND NEW.status = 'requested' THEN
    PERFORM insert_notification(
      NEW.recipient_id,
      'Nouvelle demande d''échange',
      COALESCE(initiator_name, 'Un parent') || ' souhaite échanger avec vous.',
      jsonb_build_object('type', 'exchange_requested', 'exchangeId', NEW.id)
    );
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.status IS DISTINCT FROM NEW.status THEN
      CASE NEW.status
        WHEN 'accepted' THEN
          PERFORM insert_notification(
            NEW.initiator_id,
            'Demande acceptée',
            COALESCE(recipient_name, 'Le destinataire') || ' a accepté votre demande.',
            jsonb_build_object('type', 'exchange_accepted', 'exchangeId', NEW.id)
          );
        WHEN 'awaiting_shipment' THEN
          PERFORM insert_notification(
            NEW.initiator_id,
            'Expédition sous 72h',
            'Validez l''envoi de votre colis avant la deadline.',
            jsonb_build_object('type', 'exchange_awaiting_shipment', 'exchangeId', NEW.id)
          );
          PERFORM insert_notification(
            NEW.recipient_id,
            'Expédition sous 72h',
            'Validez l''envoi de votre colis avant la deadline.',
            jsonb_build_object('type', 'exchange_awaiting_shipment', 'exchangeId', NEW.id)
          );
        WHEN 'shipped' THEN
          PERFORM insert_notification(
            NEW.recipient_id,
            'Colis expédié',
            'Confirmez la réception dès réception du colis (+100 pts).',
            jsonb_build_object('type', 'exchange_shipped', 'exchangeId', NEW.id)
          );
        WHEN 'completed' THEN
          PERFORM insert_notification(
            NEW.recipient_id,
            'Échange terminé',
            'Réception confirmée — +100 pts crédités !',
            jsonb_build_object('type', 'exchange_completed', 'exchangeId', NEW.id)
          );
        WHEN 'cancelled' THEN
          IF NEW.cancellation_reason = 'superseded_by_acceptance' THEN
            PERFORM insert_notification(
              NEW.recipient_id,
              'Demande annulée',
              'Une autre personne a accepté l''échange pour ce jouet.',
              jsonb_build_object('type', 'exchange_cancelled', 'exchangeId', NEW.id)
            );
          ELSE
            PERFORM insert_notification(
              NEW.initiator_id,
              'Échange annulé',
              'L''échange a été annulé.',
              jsonb_build_object('type', 'exchange_cancelled', 'exchangeId', NEW.id)
            );
            PERFORM insert_notification(
              NEW.recipient_id,
              'Échange annulé',
              'L''échange a été annulé.',
              jsonb_build_object('type', 'exchange_cancelled', 'exchangeId', NEW.id)
            );
          END IF;
        ELSE
          NULL;
      END CASE;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;
