-- Loopi — masquer les annonces après échange/don terminé (+ réservation dons + restauration annulation)

-- ─── Complétion : annonces → exchanged ───────────────────────────────────────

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
        id = NEW.initiator_listing_id
        OR id = NEW.recipient_listing_id
        OR (
          NEW.bundle_listing_ids IS NOT NULL
          AND id = ANY(NEW.bundle_listing_ids)
        )
      );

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

-- ─── Acceptation / don direct : annonces → reserved ──────────────────────────

CREATE OR REPLACE FUNCTION public.on_exchange_accepted_side_effects()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (
       NEW.status = 'accepted'
       AND (OLD.status IS NULL OR OLD.status = 'requested')
     )
     OR (
       NEW.status = 'awaiting_shipment'
       AND OLD.status = 'requested'
     ) THEN

    UPDATE exchanges
    SET status = 'cancelled',
        cancelled_at = NOW(),
        cancellation_reason = 'superseded_by_acceptance',
        updated_at = NOW()
    WHERE id <> NEW.id
      AND status = 'requested'
      AND (
        (NEW.initiator_listing_id IS NOT NULL AND initiator_listing_id = NEW.initiator_listing_id)
        OR (NEW.recipient_listing_id IS NOT NULL AND recipient_listing_id = NEW.recipient_listing_id)
      );

    IF NEW.initiator_listing_id IS NOT NULL THEN
      UPDATE listings
      SET status = 'reserved', updated_at = NOW()
      WHERE id = NEW.initiator_listing_id
        AND status = 'published';
    END IF;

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

-- ─── Annulation pré-complétion : reserved → published ────────────────────────

CREATE OR REPLACE FUNCTION public.on_exchange_cancelled_side_effects()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_listing_id uuid;
  v_listing_ids uuid[];
BEGIN
  IF NEW.status = 'cancelled'
     AND (OLD.status IS NULL OR OLD.status IS DISTINCT FROM 'cancelled')
     AND OLD.status IS DISTINCT FROM 'completed'
     AND NEW.cancellation_reason IS DISTINCT FROM 'superseded_by_acceptance' THEN

    v_listing_ids := ARRAY[]::uuid[];

    IF NEW.initiator_listing_id IS NOT NULL THEN
      v_listing_ids := v_listing_ids || NEW.initiator_listing_id;
    END IF;

    IF NEW.recipient_listing_id IS NOT NULL THEN
      v_listing_ids := v_listing_ids || NEW.recipient_listing_id;
    END IF;

    IF NEW.bundle_listing_ids IS NOT NULL THEN
      v_listing_ids := v_listing_ids || NEW.bundle_listing_ids;
    END IF;

    FOR v_listing_id IN SELECT DISTINCT unnest(v_listing_ids)
    LOOP
      UPDATE listings
      SET status = 'published', updated_at = NOW()
      WHERE id = v_listing_id
        AND status = 'reserved'
        AND NOT EXISTS (
          SELECT 1 FROM exchanges e
          WHERE e.id <> NEW.id
            AND e.status IN (
              'accepted', 'mutually_validated', 'awaiting_shipment',
              'shipped', 'received'
            )
            AND (
              e.initiator_listing_id = v_listing_id
              OR e.recipient_listing_id = v_listing_id
              OR (
                e.bundle_listing_ids IS NOT NULL
                AND v_listing_id = ANY(e.bundle_listing_ids)
              )
            )
        );
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_exchange_cancelled ON exchanges;
CREATE TRIGGER on_exchange_cancelled
  AFTER UPDATE OF status ON exchanges
  FOR EACH ROW EXECUTE FUNCTION public.on_exchange_cancelled_side_effects();

-- ─── Backfill : annonces déjà échangées/données ──────────────────────────────

UPDATE listings l
SET status = 'exchanged', updated_at = NOW()
FROM exchanges e
WHERE l.status IN ('published', 'reserved')
  AND e.status = 'completed'
  AND (
    l.id = e.initiator_listing_id
    OR l.id = e.recipient_listing_id
    OR (
      e.bundle_listing_ids IS NOT NULL
      AND l.id = ANY(e.bundle_listing_ids)
    )
  );
