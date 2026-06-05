-- TOYSWAP — Notifications : RPC client + anti-doublons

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
  IF EXISTS (
    SELECT 1
    FROM notifications n
    WHERE n.user_id = p_user_id
      AND n.title = p_title
      AND n.data = p_data
      AND n.created_at > NOW() - INTERVAL '10 minutes'
  ) THEN
    RETURN;
  END IF;

  INSERT INTO notifications (user_id, channel, title, body, data, sent_at)
  VALUES (p_user_id, 'in_app', p_title, p_body, p_data, NOW());
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_exchange_user(
  p_target_user_id UUID,
  p_title TEXT,
  p_body TEXT,
  p_data JSONB DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_exchange_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Non authentifié';
  END IF;

  v_exchange_id := NULLIF(p_data->>'exchangeId', '')::uuid;
  IF v_exchange_id IS NULL THEN
    RAISE EXCEPTION 'exchangeId requis';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM exchanges e
    WHERE e.id = v_exchange_id
      AND (e.initiator_id = auth.uid() OR e.recipient_id = auth.uid())
  ) THEN
    RAISE EXCEPTION 'Action non autorisée';
  END IF;

  IF p_target_user_id NOT IN (
    SELECT e.initiator_id FROM exchanges e WHERE e.id = v_exchange_id
    UNION
    SELECT e.recipient_id FROM exchanges e WHERE e.id = v_exchange_id
  ) THEN
    RAISE EXCEPTION 'Destinataire invalide';
  END IF;

  PERFORM insert_notification(p_target_user_id, p_title, p_body, p_data);
END;
$$;

GRANT EXECUTE ON FUNCTION public.notify_exchange_user TO authenticated;
