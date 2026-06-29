-- Loopi — Parrainage v2 : bonus dons reçus (+1 inscription, +2 premier don, Premium parrain si filleul abonné)

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS referral_bonus_received_slots INTEGER NOT NULL DEFAULT 0
    CHECK (referral_bonus_received_slots >= 0);

CREATE TYPE referral_reward_type AS ENUM (
  'signup_referee',
  'first_donation_referee',
  'first_donation_referrer',
  'referee_premium_referrer'
);

CREATE TABLE IF NOT EXISTS referral_reward_grants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  referee_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  reward_type referral_reward_type NOT NULL,
  bonus_slots INTEGER NOT NULL DEFAULT 0 CHECK (bonus_slots >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, reward_type, referee_id)
);

CREATE INDEX IF NOT EXISTS idx_referral_reward_grants_user
  ON referral_reward_grants (user_id, created_at DESC);

ALTER TABLE referral_reward_grants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS referral_reward_grants_select_own ON referral_reward_grants;
CREATE POLICY referral_reward_grants_select_own
  ON referral_reward_grants FOR SELECT
  USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.effective_free_donation_limit(
  p_donations_received INTEGER,
  p_bonus_slots INTEGER
)
RETURNS INTEGER
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT 5 + GREATEST(COALESCE(p_bonus_slots, 0), 0);
$$;

CREATE OR REPLACE FUNCTION public.grant_referral_donation_bonus(
  p_user_id UUID,
  p_referee_id UUID,
  p_reward_type referral_reward_type,
  p_bonus_slots INTEGER,
  p_notification_title TEXT,
  p_notification_body TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_grant_id UUID;
BEGIN
  IF p_user_id IS NULL OR p_referee_id IS NULL OR p_bonus_slots <= 0 THEN
    RETURN false;
  END IF;

  INSERT INTO referral_reward_grants (user_id, referee_id, reward_type, bonus_slots)
  VALUES (p_user_id, p_referee_id, p_reward_type, p_bonus_slots)
  ON CONFLICT (user_id, reward_type, referee_id) DO NOTHING
  RETURNING id INTO v_grant_id;

  IF v_grant_id IS NULL THEN
    RETURN false;
  END IF;

  UPDATE profiles
  SET referral_bonus_received_slots = referral_bonus_received_slots + p_bonus_slots,
      updated_at = NOW()
  WHERE id = p_user_id;

  PERFORM insert_notification(
    p_user_id,
    p_notification_title,
    p_notification_body,
    jsonb_build_object(
      'type', 'referral_bonus',
      'reward_type', p_reward_type,
      'bonus_slots', p_bonus_slots,
      'referee_id', p_referee_id
    )
  );

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.grant_referrer_premium_for_referee_subscription(p_referee_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_referrer_id UUID;
  v_grant_id UUID;
BEGIN
  IF p_referee_id IS NULL THEN
    RETURN false;
  END IF;

  SELECT referred_by INTO v_referrer_id
  FROM profiles
  WHERE id = p_referee_id;

  IF v_referrer_id IS NULL THEN
    RETURN false;
  END IF;

  INSERT INTO referral_reward_grants (user_id, referee_id, reward_type, bonus_slots)
  VALUES (v_referrer_id, p_referee_id, 'referee_premium_referrer', 0)
  ON CONFLICT (user_id, reward_type, referee_id) DO NOTHING
  RETURNING id INTO v_grant_id;

  IF v_grant_id IS NULL THEN
    RETURN false;
  END IF;

  PERFORM public.grant_referrer_free_month(v_referrer_id);

  PERFORM insert_notification(
    v_referrer_id,
    '1 mois Loopi Plus offert',
    'Votre filleul est passé en Loopi Plus : 30 jours Premium vous sont offerts.',
    jsonb_build_object('type', 'referral_premium_month', 'referee_id', p_referee_id)
  );

  RETURN true;
END;
$$;

GRANT EXECUTE ON FUNCTION public.grant_referrer_premium_for_referee_subscription(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.apply_referral_code(p_code text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_referrer_id uuid;
  v_referee_id uuid;
BEGIN
  v_referee_id := auth.uid();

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

  IF v_referrer_id = v_referee_id THEN
    RAISE EXCEPTION 'Vous ne pouvez pas utiliser votre propre code.';
  END IF;

  UPDATE profiles
  SET referred_by = v_referrer_id,
      updated_at = NOW()
  WHERE id = v_referee_id
    AND referred_by IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Parrainage déjà enregistré.';
  END IF;

  PERFORM public.grant_referral_donation_bonus(
    v_referee_id,
    v_referee_id,
    'signup_referee',
    1,
    'Bonus parrainage',
    '+1 don reçu offert grâce à votre code parrain.'
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_exchange_side_effects()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_referrer_id uuid;
  v_completed_received integer;
  v_referee_id uuid;
BEGIN
  IF NEW.status = 'completed'
     AND (OLD.status IS NULL OR OLD.status IS DISTINCT FROM 'completed') THEN

    UPDATE listings
    SET status = 'exchanged', updated_at = NOW()
    WHERE status IN ('published', 'reserved')
      AND (
        id = NEW.recipient_listing_id
        OR (
          NEW.bundle_listing_ids IS NOT NULL
          AND id = ANY(NEW.bundle_listing_ids)
        )
      );

    IF NEW.type = 'don' THEN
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
          donations_received_count = donations_received_count + 1,
          updated_at = NOW()
      WHERE id = NEW.initiator_id;

      UPDATE profiles
      SET has_active_exchange = false,
          updated_at = NOW()
      WHERE id = NEW.recipient_id;

      SELECT referred_by INTO v_referrer_id
      FROM profiles
      WHERE id = NEW.initiator_id;

      IF v_referrer_id IS NOT NULL THEN
        SELECT count(*)::integer INTO v_completed_received
        FROM exchanges e
        WHERE e.status = 'completed'
          AND e.type = 'don'
          AND e.initiator_id = NEW.initiator_id;

        IF v_completed_received = 1 THEN
          v_referee_id := NEW.initiator_id;

          PERFORM public.grant_referral_donation_bonus(
            v_referee_id,
            v_referee_id,
            'first_donation_referee',
            2,
            'Bonus parrainage',
            '+2 dons reçus offerts : bravo pour votre premier don !'
          );

          PERFORM public.grant_referral_donation_bonus(
            v_referrer_id,
            v_referee_id,
            'first_donation_referrer',
            2,
            'Bonus parrainage',
            '+2 dons reçus offerts : votre filleul a reçu son premier don.'
          );

          INSERT INTO point_events (user_id, type, points, reference_id)
          SELECT v_referrer_id, 'referral_success', 1000, v_referee_id
          WHERE NOT EXISTS (
            SELECT 1 FROM point_events pe
            WHERE pe.type = 'referral_success'
              AND pe.reference_id = v_referee_id
          );
        END IF;
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_free_donation_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_limit INTEGER;
BEGIN
  IF NEW.subscription_status IN ('active', 'trialing') THEN
    RETURN NEW;
  END IF;

  v_limit := public.effective_free_donation_limit(
    NEW.donations_received_count,
    NEW.referral_bonus_received_slots
  );

  IF NEW.donations_received_count >= v_limit
     AND COALESCE(OLD.donations_received_count, 0) < v_limit THEN
    PERFORM insert_notification(
      NEW.id,
      'Limite gratuite atteinte',
      format(
        'Vous avez reçu %s dons. Passez à Loopi Plus pour continuer.',
        v_limit
      ),
      jsonb_build_object('type', 'free_limit_reached', 'limit', v_limit)
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_profile_free_donation_limit ON profiles;
CREATE TRIGGER on_profile_free_donation_limit
  AFTER UPDATE OF donations_received_count, referral_bonus_received_slots ON profiles
  FOR EACH ROW EXECUTE FUNCTION public.notify_free_donation_limit();
