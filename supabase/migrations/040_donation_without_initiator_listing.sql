-- Loopi — don direct sans annonce côté demandeur

ALTER TABLE exchanges
  ALTER COLUMN initiator_listing_id DROP NOT NULL;

ALTER TABLE exchanges
  DROP CONSTRAINT IF EXISTS exchanges_check;

ALTER TABLE exchanges
  ADD CONSTRAINT exchanges_listing_ids_check CHECK (
    (type = 'swap' AND initiator_listing_id IS NOT NULL AND recipient_listing_id IS NOT NULL)
    OR (type = 'don' AND recipient_listing_id IS NOT NULL)
  );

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
