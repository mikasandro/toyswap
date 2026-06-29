-- Points échange : 100 pts par participant + trigger garanti + backfill + parrainage protégé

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
    SELECT NEW.initiator_id, 'exchange_received', 100, NEW.id
    WHERE NOT EXISTS (
      SELECT 1 FROM point_events pe
      WHERE pe.reference_id = NEW.id
        AND pe.type = 'exchange_received'
        AND pe.user_id = NEW.initiator_id
    );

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
        BEGIN
          PERFORM public.grant_referrer_free_month(v_referrer_id);
        EXCEPTION
          WHEN OTHERS THEN
            RAISE WARNING 'grant_referrer_free_month failed for %: %', v_referrer_id, SQLERRM;
        END;
      END IF;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_exchange_completed ON exchanges;
CREATE TRIGGER on_exchange_completed
  AFTER UPDATE OF status ON exchanges
  FOR EACH ROW EXECUTE FUNCTION public.complete_exchange_side_effects();

-- Notifications : conserver la logique 053, notifier les deux participants à la complétion
CREATE OR REPLACE FUNCTION public.notify_exchange_events()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  initiator_name TEXT;
  recipient_name TEXT;
  request_title TEXT;
  request_body TEXT;
BEGIN
  SELECT display_name INTO initiator_name FROM profiles WHERE id = NEW.initiator_id;
  SELECT display_name INTO recipient_name FROM profiles WHERE id = NEW.recipient_id;

  IF TG_OP = 'INSERT' AND NEW.status = 'requested' THEN
    IF NEW.type = 'don' THEN
      request_title := 'Nouvelle demande de don';
      request_body := COALESCE(initiator_name, 'Un parent') || ' souhaite recevoir votre don.';
    ELSE
      request_title := 'Nouvelle demande d''échange';
      request_body := COALESCE(initiator_name, 'Un parent') || ' souhaite échanger avec vous.';
    END IF;

    PERFORM insert_notification(
      NEW.recipient_id,
      request_title,
      request_body,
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
            NEW.initiator_id,
            'Échange terminé',
            'Réception confirmée — +100 pts crédités !',
            jsonb_build_object('type', 'exchange_completed', 'exchangeId', NEW.id)
          );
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

    IF NEW.status = 'accepted' THEN
      IF OLD.initiator_confirmed_at IS NULL AND NEW.initiator_confirmed_at IS NOT NULL
         AND NEW.recipient_confirmed_at IS NULL THEN
        PERFORM insert_notification(
          NEW.recipient_id,
          'Validation en attente',
          COALESCE(initiator_name, 'Votre correspondant') || ' a validé — à votre tour !',
          jsonb_build_object('type', 'exchange_validation_pending', 'exchangeId', NEW.id)
        );
      END IF;
      IF OLD.recipient_confirmed_at IS NULL AND NEW.recipient_confirmed_at IS NOT NULL
         AND NEW.initiator_confirmed_at IS NULL THEN
        PERFORM insert_notification(
          NEW.initiator_id,
          'Validation en attente',
          COALESCE(recipient_name, 'Votre correspondant') || ' a validé — à votre tour !',
          jsonb_build_object('type', 'exchange_validation_pending', 'exchangeId', NEW.id)
        );
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Backfill : points échange manquants (100 pts par participant)
INSERT INTO point_events (user_id, type, points, reference_id)
SELECT e.initiator_id, 'exchange_received', 100, e.id
FROM exchanges e
WHERE e.status = 'completed'
  AND NOT EXISTS (
    SELECT 1 FROM point_events pe
    WHERE pe.reference_id = e.id
      AND pe.type = 'exchange_received'
      AND pe.user_id = e.initiator_id
  );

INSERT INTO point_events (user_id, type, points, reference_id)
SELECT e.recipient_id, 'exchange_received', 100, e.id
FROM exchanges e
WHERE e.status = 'completed'
  AND NOT EXISTS (
    SELECT 1 FROM point_events pe
    WHERE pe.reference_id = e.id
      AND pe.type = 'exchange_received'
      AND pe.user_id = e.recipient_id
  );

-- Backfill : parrainage manqué (1er échange complété du filleul)
INSERT INTO point_events (user_id, type, points, reference_id)
SELECT p.referred_by, 'referral_success', 1000, p.id
FROM profiles p
WHERE p.referred_by IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM exchanges e
    WHERE e.status = 'completed'
      AND (e.initiator_id = p.id OR e.recipient_id = p.id)
  )
  AND NOT EXISTS (
    SELECT 1 FROM point_events pe
    WHERE pe.type = 'referral_success'
      AND pe.reference_id = p.id
  );
