-- TOYSWAP — Phase 3.4 : notifications in-app + Realtime + triggers échanges

CREATE OR REPLACE FUNCTION public.insert_notification(
  p_user_id UUID,
  p_title TEXT,
  p_body TEXT,
  p_data JSONB DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO notifications (user_id, channel, title, body, data, sent_at)
  VALUES (p_user_id, 'in_app', p_title, p_body, p_data, NOW());
END;
$$;

-- ─── RLS ─────────────────────────────────────────────────────────────────────

CREATE POLICY "notifications_select_own"
  ON notifications FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "notifications_update_own"
  ON notifications FOR UPDATE
  USING (auth.uid() = user_id);

-- ─── Triggers échanges ───────────────────────────────────────────────────────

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

DROP TRIGGER IF EXISTS on_exchange_notify ON exchanges;
CREATE TRIGGER on_exchange_notify
  AFTER INSERT OR UPDATE ON exchanges
  FOR EACH ROW EXECUTE FUNCTION public.notify_exchange_events();

-- ─── Alerte limite gratuite (3 échanges/mois) ────────────────────────────────

CREATE OR REPLACE FUNCTION public.notify_free_exchange_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.exchanges_this_month >= 3
     AND (OLD.exchanges_this_month IS NULL OR OLD.exchanges_this_month < 3)
     AND NEW.subscription_status NOT IN ('active', 'trialing') THEN
    PERFORM insert_notification(
      NEW.id,
      'Limite gratuite atteinte',
      'Vous avez utilisé vos 3 échanges ce mois. Passez à ToySwap Illimité pour continuer.',
      jsonb_build_object('type', 'free_limit_reached')
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_profile_free_limit ON profiles;
CREATE TRIGGER on_profile_free_limit
  AFTER UPDATE OF exchanges_this_month ON profiles
  FOR EACH ROW EXECUTE FUNCTION public.notify_free_exchange_limit();

-- ─── Realtime ────────────────────────────────────────────────────────────────

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE notifications;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
