-- Push distant : colonne de suivi + envoi automatique via Edge Function

ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS push_dispatched_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_notifications_push_pending
  ON notifications (created_at)
  WHERE push_dispatched_at IS NULL;

-- Demande d'échange / don : libellés distincts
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

-- Déclenche l'Edge Function send-push-notification après chaque notification
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

CREATE OR REPLACE FUNCTION public.queue_notification_push(p_notification_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_url TEXT := 'https://dfmhntsehnocdzdjrmew.supabase.co/functions/v1/send-push-notification';
  -- Clé anon publique (identique à EXPO_PUBLIC_SUPABASE_ANON_KEY)
  v_anon TEXT := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRmbWhudHNlaG5vY2R6ZGpybWV3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk5NTg3MDcsImV4cCI6MjA5NTUzNDcwN30.BsjTuZvIBpG_-ARfLNz3D_0UW2bPNm9iDor6RvDO0z4';
BEGIN
  PERFORM net.http_post(
    url := v_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_anon
    ),
    body := jsonb_build_object('notificationId', p_notification_id)
  );
EXCEPTION
  WHEN OTHERS THEN
    NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.on_notification_insert_push()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM queue_notification_push(NEW.id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_notification_push ON notifications;
CREATE TRIGGER on_notification_push
  AFTER INSERT ON notifications
  FOR EACH ROW EXECUTE FUNCTION public.on_notification_insert_push();
