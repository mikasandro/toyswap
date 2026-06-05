-- Parrainage : 1 mois gratuit (parrain) + 1er mois à 1,95 € (filleul)

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS referral_premium_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS referral_intro_eligible BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS referral_intro_redeemed BOOLEAN NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.apply_referral_code(p_code text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_referrer_id uuid;
BEGIN
  IF p_code IS NULL OR trim(p_code) = '' THEN
    RAISE EXCEPTION 'Code parrainage requis.';
  END IF;

  SELECT id INTO v_referrer_id
  FROM profiles
  WHERE lower(referral_code) = lower(trim(p_code))
  LIMIT 1;

  IF v_referrer_id IS NULL THEN
    RAISE EXCEPTION 'Code parrainage invalide.';
  END IF;

  IF v_referrer_id = auth.uid() THEN
    RAISE EXCEPTION 'Vous ne pouvez pas utiliser votre propre code.';
  END IF;

  UPDATE profiles
  SET referred_by = v_referrer_id,
      referral_intro_eligible = true,
      updated_at = NOW()
  WHERE id = auth.uid()
    AND referred_by IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Parrainage déjà enregistré.';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.grant_referrer_free_month(p_referrer_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_base timestamptz;
BEGIN
  SELECT GREATEST(COALESCE(referral_premium_until, NOW()), NOW())
  INTO v_base
  FROM profiles
  WHERE id = p_referrer_id;

  UPDATE profiles
  SET referral_premium_until = v_base + INTERVAL '30 days',
      updated_at = NOW()
  WHERE id = p_referrer_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.grant_referrer_free_month(uuid) TO service_role;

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
    SELECT NEW.recipient_id, 'exchange_received', 600, NEW.id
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
