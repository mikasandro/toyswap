-- TOYSWAP — Badges : grants API + resync client

GRANT SELECT ON badges TO anon, authenticated;
GRANT SELECT ON user_badges TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.sync_my_badges()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Non authentifié';
  END IF;

  PERFORM sync_user_badges(auth.uid());
END;
$$;

GRANT EXECUTE ON FUNCTION public.sync_my_badges() TO authenticated;
