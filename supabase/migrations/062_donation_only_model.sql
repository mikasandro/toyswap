-- Loopi — modèle don uniquement (MR + main propre, quota 5 dons reçus)

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS donations_received_count INTEGER NOT NULL DEFAULT 0;

ALTER TABLE listings
  ADD COLUMN IF NOT EXISTS allowed_delivery_methods delivery_method[]
  NOT NULL DEFAULT ARRAY['mondial_relay'::delivery_method, 'hand_delivery'::delivery_method];

UPDATE listings SET is_donation_only = true;

UPDATE profiles p
SET donations_received_count = sub.cnt
FROM (
  SELECT initiator_id AS user_id, COUNT(*)::integer AS cnt
  FROM exchanges
  WHERE type = 'don' AND status = 'completed'
  GROUP BY initiator_id
) sub
WHERE p.id = sub.user_id;

UPDATE exchanges
SET
  status = 'cancelled',
  cancelled_at = NOW(),
  cancellation_reason = 'migration_don_uniquement',
  updated_at = NOW()
WHERE type = 'swap'
  AND status NOT IN ('completed', 'cancelled');

UPDATE exchanges
SET delivery_method = 'mondial_relay'
WHERE delivery_method IN ('colissimo', 'chronopost');

-- Complétion : incrémenter donations_received_count (receveur = initiator)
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
    END IF;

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
        AND e.type = 'don'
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

-- Alerte limite gratuite (5 dons reçus)
CREATE OR REPLACE FUNCTION public.notify_free_donation_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.donations_received_count >= 5
     AND (OLD.donations_received_count IS NULL OR OLD.donations_received_count < 5)
     AND NEW.subscription_status NOT IN ('active', 'trialing') THEN
    PERFORM insert_notification(
      NEW.id,
      'Limite gratuite atteinte',
      'Vous avez reçu 5 dons. Passez à Loopi Illimité pour continuer.',
      jsonb_build_object('type', 'free_limit_reached')
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_profile_free_limit ON profiles;
DROP TRIGGER IF EXISTS on_profile_free_donation_limit ON profiles;
CREATE TRIGGER on_profile_free_donation_limit
  AFTER UPDATE OF donations_received_count ON profiles
  FOR EACH ROW EXECUTE FUNCTION public.notify_free_donation_limit();
