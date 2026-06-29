-- Alertes jouets + lots (bundle) sur les échanges
-- Idempotent : safe to re-run on projects that already have 020 applied.

-- ─── Alertes recherche ───────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS listing_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  query_text TEXT NOT NULL CHECK (char_length(query_text) BETWEEN 2 AND 120),
  normalized_query TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, normalized_query)
);

CREATE INDEX IF NOT EXISTS idx_listing_alerts_user ON listing_alerts(user_id);
CREATE INDEX IF NOT EXISTS idx_listing_alerts_active ON listing_alerts(is_active) WHERE is_active = true;

ALTER TABLE listing_alerts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "listing_alerts_select_own" ON listing_alerts;
CREATE POLICY "listing_alerts_select_own"
  ON listing_alerts FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "listing_alerts_insert_own" ON listing_alerts;
CREATE POLICY "listing_alerts_insert_own"
  ON listing_alerts FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "listing_alerts_update_own" ON listing_alerts;
CREATE POLICY "listing_alerts_update_own"
  ON listing_alerts FOR UPDATE
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "listing_alerts_delete_own" ON listing_alerts;
CREATE POLICY "listing_alerts_delete_own"
  ON listing_alerts FOR DELETE
  USING (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON listing_alerts TO authenticated;

-- Notification quand une annonce correspond à une alerte active
CREATE OR REPLACE FUNCTION public.notify_listing_alert_matches()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  alert_row RECORD;
  listing_title TEXT;
BEGIN
  IF NEW.status IS DISTINCT FROM 'published' THEN
    RETURN NEW;
  END IF;

  listing_title := NEW.title;

  FOR alert_row IN
    SELECT la.user_id, la.query_text
    FROM listing_alerts la
    WHERE la.is_active = true
      AND la.user_id <> NEW.owner_id
      AND (
        lower(NEW.title) LIKE '%' || lower(la.normalized_query) || '%'
        OR lower(COALESCE(NEW.description, '')) LIKE '%' || lower(la.normalized_query) || '%'
      )
  LOOP
    PERFORM insert_notification(
      alert_row.user_id,
      'Alerte jouet 🔔',
      'Nouveau jouet pour « ' || alert_row.query_text || ' » : ' || listing_title,
      jsonb_build_object(
        'type', 'listing_alert_match',
        'listingId', NEW.id,
        'query', alert_row.query_text
      )
    );
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_listing_alert_match ON listings;
CREATE TRIGGER trg_listing_alert_match
  AFTER INSERT OR UPDATE OF status, title, description ON listings
  FOR EACH ROW
  WHEN (NEW.status = 'published')
  EXECUTE FUNCTION public.notify_listing_alert_matches();

-- ─── Lots (bundle) ───────────────────────────────────────────────────────────

ALTER TABLE exchanges
  ADD COLUMN IF NOT EXISTS bundle_item_count SMALLINT NOT NULL DEFAULT 1
    CHECK (bundle_item_count BETWEEN 1 AND 3),
  ADD COLUMN IF NOT EXISTS bundle_listing_ids UUID[] DEFAULT '{}'::uuid[];
