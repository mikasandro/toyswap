-- TOYSWAP — Phase 3.7 : reset quota mensuel + sanctions non-envoi (3 strikes)

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS failed_shipments_streak INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS suspended_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS exchanges_month_reset_at TIMESTAMPTZ NOT NULL DEFAULT date_trunc('month', NOW()) + INTERVAL '1 month';

CREATE OR REPLACE FUNCTION public.penalize_failed_shipment(p_user_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_streak INTEGER;
BEGIN
  UPDATE profiles
  SET failed_shipments_streak = failed_shipments_streak + 1,
      updated_at = NOW()
  WHERE id = p_user_id
  RETURNING failed_shipments_streak INTO new_streak;

  IF new_streak >= 3 THEN
    UPDATE profiles
    SET suspended_until = NOW() + INTERVAL '14 days',
        updated_at = NOW()
    WHERE id = p_user_id;

    PERFORM insert_notification(
      p_user_id,
      'Compte suspendu 14 jours',
      '3 envois manqués — échanges bloqués temporairement.',
      jsonb_build_object('type', 'account_suspended')
    );
  ELSE
    PERFORM insert_notification(
      p_user_id,
      'Envoi non effectué',
      'Avertissement ' || new_streak || '/3 — expédiez sous 72h la prochaine fois.',
      jsonb_build_object('type', 'shipment_warning', 'streak', new_streak)
    );
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.reset_monthly_exchange_quotas()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  affected INTEGER;
BEGIN
  UPDATE profiles
  SET exchanges_this_month = 0,
      exchanges_month_reset_at = date_trunc('month', NOW()) + INTERVAL '1 month',
      updated_at = NOW()
  WHERE exchanges_month_reset_at <= NOW();

  GET DIAGNOSTICS affected = ROW_COUNT;
  RETURN affected;
END;
$$;

CREATE OR REPLACE FUNCTION public.ensure_my_monthly_quota_reset()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Non authentifié';
  END IF;

  UPDATE profiles
  SET exchanges_this_month = 0,
      exchanges_month_reset_at = date_trunc('month', NOW()) + INTERVAL '1 month',
      updated_at = NOW()
  WHERE id = auth.uid()
    AND exchanges_month_reset_at <= NOW();
END;
$$;

GRANT EXECUTE ON FUNCTION public.ensure_my_monthly_quota_reset() TO authenticated;
GRANT EXECUTE ON FUNCTION public.reset_monthly_exchange_quotas() TO service_role;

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

    PERFORM penalize_failed_shipment(rec.initiator_id);
    PERFORM penalize_failed_shipment(rec.recipient_id);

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
