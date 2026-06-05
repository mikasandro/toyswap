-- TOYSWAP — Policies points + trigger mise à jour profil

ALTER TABLE point_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "point_events_select_own"
  ON point_events FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "point_events_insert_own"
  ON point_events FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.sync_profile_points()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE profiles
  SET points_total = points_total + NEW.points,
      updated_at = NOW()
  WHERE id = NEW.user_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_point_event_insert ON point_events;
CREATE TRIGGER on_point_event_insert
  AFTER INSERT ON point_events
  FOR EACH ROW EXECUTE FUNCTION public.sync_profile_points();
