-- Loopi — Accès staff aux signalements + helper rôle

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM profiles p
    WHERE p.id = auth.uid()
      AND p.role IN ('admin', 'moderator')
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_staff() TO authenticated;

DROP POLICY IF EXISTS "reports_select_staff" ON reports;
CREATE POLICY "reports_select_staff"
  ON reports FOR SELECT
  TO authenticated
  USING (public.is_staff());

DROP POLICY IF EXISTS "reports_update_staff" ON reports;
CREATE POLICY "reports_update_staff"
  ON reports FOR UPDATE
  TO authenticated
  USING (public.is_staff())
  WITH CHECK (public.is_staff());

GRANT EXECUTE ON FUNCTION public.insert_notification(UUID, TEXT, TEXT, JSONB) TO service_role;
