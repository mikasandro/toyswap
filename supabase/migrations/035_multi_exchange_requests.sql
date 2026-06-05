-- Loopi — demandes multiples pour un même jouet + annulation auto à l'acceptation

CREATE OR REPLACE FUNCTION public.on_exchange_accepted_side_effects()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'accepted'
     AND (OLD.status IS NULL OR OLD.status = 'requested') THEN

    UPDATE exchanges
    SET status = 'cancelled',
        cancelled_at = NOW(),
        cancellation_reason = 'superseded_by_acceptance',
        updated_at = NOW()
    WHERE initiator_listing_id = NEW.initiator_listing_id
      AND id <> NEW.id
      AND status = 'requested';

    UPDATE listings
    SET status = 'reserved', updated_at = NOW()
    WHERE id = NEW.initiator_listing_id
      AND status = 'published';

    IF NEW.recipient_listing_id IS NOT NULL THEN
      UPDATE listings
      SET status = 'reserved', updated_at = NOW()
      WHERE id = NEW.recipient_listing_id
        AND status = 'published';
    END IF;

    IF NEW.bundle_listing_ids IS NOT NULL THEN
      UPDATE listings
      SET status = 'reserved', updated_at = NOW()
      WHERE id = ANY(NEW.bundle_listing_ids)
        AND status = 'published';
    END IF;

    UPDATE profiles
    SET has_active_exchange = true, updated_at = NOW()
    WHERE id IN (NEW.initiator_id, NEW.recipient_id);
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_exchange_accepted ON exchanges;
CREATE TRIGGER on_exchange_accepted
  AFTER UPDATE OF status ON exchanges
  FOR EACH ROW EXECUTE FUNCTION public.on_exchange_accepted_side_effects();

-- Notification ciblée quand une demande concurrente est annulée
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
            'Confirmez la réception dès réception du colis (+600 pts).',
            jsonb_build_object('type', 'exchange_shipped', 'exchangeId', NEW.id)
          );
        WHEN 'completed' THEN
          PERFORM insert_notification(
            NEW.recipient_id,
            'Échange terminé',
            'Réception confirmée — +600 pts crédités !',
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
