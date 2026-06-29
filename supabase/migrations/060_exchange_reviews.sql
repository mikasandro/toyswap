-- Loopi — Avis utilisateurs après échange / don (style Vinted)

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS rating_average NUMERIC(3,2),
  ADD COLUMN IF NOT EXISTS rating_count INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS exchange_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exchange_id UUID NOT NULL REFERENCES exchanges(id) ON DELETE CASCADE,
  reviewer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  reviewee_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT CHECK (comment IS NULL OR char_length(trim(comment)) BETWEEN 1 AND 500),
  is_visible BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (exchange_id, reviewer_id),
  CHECK (reviewer_id <> reviewee_id)
);

CREATE INDEX IF NOT EXISTS idx_exchange_reviews_reviewee
  ON exchange_reviews(reviewee_id, created_at DESC)
  WHERE is_visible = true;

CREATE INDEX IF NOT EXISTS idx_exchange_reviews_exchange
  ON exchange_reviews(exchange_id);

-- ─── Agrégats profil ────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.recalculate_profile_rating(p_user_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_avg NUMERIC(3,2);
  v_count INTEGER;
BEGIN
  SELECT ROUND(AVG(rating)::numeric, 2), COUNT(*)::integer
  INTO v_avg, v_count
  FROM exchange_reviews
  WHERE reviewee_id = p_user_id AND is_visible = true;

  UPDATE profiles
  SET
    rating_average = CASE WHEN v_count > 0 THEN v_avg ELSE NULL END,
    rating_count = COALESCE(v_count, 0),
    updated_at = NOW()
  WHERE id = p_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.trigger_recalculate_profile_rating()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM recalculate_profile_rating(OLD.reviewee_id);
    RETURN OLD;
  END IF;

  PERFORM recalculate_profile_rating(NEW.reviewee_id);

  IF TG_OP = 'UPDATE' AND OLD.reviewee_id IS DISTINCT FROM NEW.reviewee_id THEN
    PERFORM recalculate_profile_rating(OLD.reviewee_id);
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_exchange_review_rating ON exchange_reviews;
CREATE TRIGGER on_exchange_review_rating
  AFTER INSERT OR UPDATE OR DELETE ON exchange_reviews
  FOR EACH ROW EXECUTE FUNCTION public.trigger_recalculate_profile_rating();

-- ─── Soumission d'avis (validation serveur) ─────────────────────────────────

CREATE OR REPLACE FUNCTION public.submit_exchange_review(
  p_exchange_id UUID,
  p_rating SMALLINT,
  p_comment TEXT DEFAULT NULL
)
RETURNS exchange_reviews
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_exchange exchanges%ROWTYPE;
  v_reviewee_id UUID;
  v_trimmed TEXT;
  v_review exchange_reviews%ROWTYPE;
BEGIN
  IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
    RAISE EXCEPTION 'La note doit être entre 1 et 5';
  END IF;

  SELECT * INTO v_exchange FROM exchanges WHERE id = p_exchange_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Échange introuvable';
  END IF;

  IF v_exchange.status <> 'completed' THEN
    RAISE EXCEPTION 'L''échange doit être terminé pour laisser un avis';
  END IF;

  IF v_exchange.completed_at IS NULL
     OR v_exchange.completed_at < NOW() - INTERVAL '30 days' THEN
    RAISE EXCEPTION 'Le délai pour laisser un avis est expiré (30 jours)';
  END IF;

  IF auth.uid() NOT IN (v_exchange.initiator_id, v_exchange.recipient_id) THEN
    RAISE EXCEPTION 'Non autorisé';
  END IF;

  IF auth.uid() = v_exchange.initiator_id THEN
    v_reviewee_id := v_exchange.recipient_id;
  ELSE
    v_reviewee_id := v_exchange.initiator_id;
  END IF;

  v_trimmed := NULLIF(trim(p_comment), '');
  IF v_trimmed IS NOT NULL AND char_length(v_trimmed) > 500 THEN
    RAISE EXCEPTION 'Le commentaire ne peut pas dépasser 500 caractères';
  END IF;

  INSERT INTO exchange_reviews (exchange_id, reviewer_id, reviewee_id, rating, comment)
  VALUES (p_exchange_id, auth.uid(), v_reviewee_id, p_rating, v_trimmed)
  RETURNING * INTO v_review;

  RETURN v_review;
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'Vous avez déjà laissé un avis pour cet échange';
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_exchange_review(UUID, SMALLINT, TEXT) TO authenticated;

-- ─── Notifications « laissez un avis » ─────────────────────────────────────

CREATE OR REPLACE FUNCTION public.notify_review_pending_on_complete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  initiator_name TEXT;
  recipient_name TEXT;
BEGIN
  IF NEW.status = 'completed'
     AND (OLD.status IS NULL OR OLD.status IS DISTINCT FROM 'completed') THEN
    SELECT display_name INTO initiator_name FROM profiles WHERE id = NEW.initiator_id;
    SELECT display_name INTO recipient_name FROM profiles WHERE id = NEW.recipient_id;

    PERFORM insert_notification(
      NEW.initiator_id,
      'Notez votre échange',
      'Partagez votre expérience avec ' || COALESCE(recipient_name, 'votre correspondant') || '.',
      jsonb_build_object('type', 'review_pending', 'exchangeId', NEW.id)
    );
    PERFORM insert_notification(
      NEW.recipient_id,
      'Notez votre échange',
      'Partagez votre expérience avec ' || COALESCE(initiator_name, 'votre correspondant') || '.',
      jsonb_build_object('type', 'review_pending', 'exchangeId', NEW.id)
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_exchange_completed_review_pending ON exchanges;
CREATE TRIGGER on_exchange_completed_review_pending
  AFTER UPDATE ON exchanges
  FOR EACH ROW EXECUTE FUNCTION public.notify_review_pending_on_complete();

-- ─── RLS ────────────────────────────────────────────────────────────────────

ALTER TABLE exchange_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "exchange_reviews_select" ON exchange_reviews;
CREATE POLICY "exchange_reviews_select"
  ON exchange_reviews FOR SELECT
  USING (
    is_visible = true
    OR auth.uid() = reviewer_id
    OR public.is_staff()
  );

DROP POLICY IF EXISTS "exchange_reviews_insert_own" ON exchange_reviews;
-- Insertion réservée à la RPC submit_exchange_review (SECURITY DEFINER)

DROP POLICY IF EXISTS "exchange_reviews_staff_update" ON exchange_reviews;
CREATE POLICY "exchange_reviews_staff_update"
  ON exchange_reviews FOR UPDATE
  USING (public.is_staff())
  WITH CHECK (public.is_staff());

-- Signalements sur avis
ALTER TABLE reports DROP CONSTRAINT IF EXISTS reports_target_type_check;
ALTER TABLE reports ADD CONSTRAINT reports_target_type_check
  CHECK (target_type IN ('listing', 'user', 'message', 'review'));
