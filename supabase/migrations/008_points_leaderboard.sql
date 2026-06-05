-- TOYSWAP — Phase 3.2 : leaderboard live + points échange + Realtime

-- ─── Vues live (remplace les materialized views statiques) ───────────────────

DROP MATERIALIZED VIEW IF EXISTS leaderboard_weekly;
DROP MATERIALIZED VIEW IF EXISTS leaderboard_monthly;

CREATE OR REPLACE VIEW leaderboard_weekly AS
SELECT
  user_id,
  SUM(points)::integer AS points,
  RANK() OVER (ORDER BY SUM(points) DESC)::integer AS rank
FROM point_events
WHERE created_at >= date_trunc('week', NOW())
GROUP BY user_id;

CREATE OR REPLACE VIEW leaderboard_monthly AS
SELECT
  user_id,
  SUM(points)::integer AS points,
  RANK() OVER (ORDER BY SUM(points) DESC)::integer AS rank
FROM point_events
WHERE created_at >= date_trunc('month', NOW())
GROUP BY user_id;

GRANT SELECT ON leaderboard_weekly TO anon, authenticated;
GRANT SELECT ON leaderboard_monthly TO anon, authenticated;

-- ─── Lecture publique des point_events (agrégats leaderboard) ────────────────

DROP POLICY IF EXISTS "point_events_select_own" ON point_events;

CREATE POLICY "point_events_select_authenticated"
  ON point_events FOR SELECT
  TO authenticated
  USING (true);

-- ─── +600 pts destinataire à la complétion d'un échange ──────────────────────

CREATE OR REPLACE FUNCTION public.complete_exchange_side_effects()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_exchange_completed ON exchanges;
CREATE TRIGGER on_exchange_completed
  AFTER UPDATE OF status ON exchanges
  FOR EACH ROW EXECUTE FUNCTION public.complete_exchange_side_effects();

-- ─── Realtime pour rafraîchir le classement ──────────────────────────────────

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE profiles;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE point_events;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
