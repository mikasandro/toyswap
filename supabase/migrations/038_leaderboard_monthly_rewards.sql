-- Récompenses mensuelles Top Loopiz : Premium gratuit pour le mois suivant (top 3)

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS leaderboard_premium_until TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS leaderboard_reward_grants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  reward_month DATE NOT NULL,
  reward_type TEXT NOT NULL DEFAULT 'premium_free_month',
  rank INTEGER NOT NULL CHECK (rank >= 1 AND rank <= 10),
  points INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, reward_month, reward_type)
);

CREATE INDEX IF NOT EXISTS idx_leaderboard_reward_grants_month
  ON leaderboard_reward_grants (reward_month DESC);

CREATE OR REPLACE FUNCTION public.grant_leaderboard_premium_month(p_user_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reward_start TIMESTAMPTZ;
  v_reward_end TIMESTAMPTZ;
  v_base TIMESTAMPTZ;
BEGIN
  v_reward_start := date_trunc('month', NOW());
  v_reward_end := v_reward_start + INTERVAL '1 month';

  SELECT GREATEST(COALESCE(leaderboard_premium_until, v_reward_start), v_reward_start)
  INTO v_base
  FROM profiles
  WHERE id = p_user_id;

  IF v_base IS NULL THEN
    v_base := v_reward_start;
  END IF;

  UPDATE profiles
  SET leaderboard_premium_until = GREATEST(v_base, v_reward_end),
      updated_at = NOW()
  WHERE id = p_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.process_leaderboard_monthly_rewards()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  rec RECORD;
  v_reward_month DATE;
  v_granted INTEGER := 0;
  v_inserted INTEGER;
BEGIN
  v_reward_month := date_trunc('month', NOW())::date;

  FOR rec IN
    WITH monthly AS (
      SELECT
        pe.user_id,
        SUM(pe.points)::integer AS points,
        RANK() OVER (ORDER BY SUM(pe.points) DESC)::integer AS rank
      FROM point_events pe
      WHERE pe.created_at >= date_trunc('month', NOW()) - INTERVAL '1 month'
        AND pe.created_at < date_trunc('month', NOW())
      GROUP BY pe.user_id
      HAVING SUM(pe.points) > 0
    )
    SELECT user_id, points, rank
    FROM monthly
    WHERE rank <= 3
    ORDER BY rank
  LOOP
    INSERT INTO leaderboard_reward_grants (user_id, reward_month, reward_type, rank, points)
    VALUES (rec.user_id, v_reward_month, 'premium_free_month', rec.rank, rec.points)
    ON CONFLICT (user_id, reward_month, reward_type) DO NOTHING;

    GET DIAGNOSTICS v_inserted = ROW_COUNT;
    IF v_inserted = 0 THEN
      CONTINUE;
    END IF;

    PERFORM public.grant_leaderboard_premium_month(rec.user_id);

    PERFORM insert_notification(
      rec.user_id,
      'Top Loopiz — Premium offert',
      'Félicitations ! Vous êtes dans le top 3 du Top Loopiz du mois dernier. Loopi Premium est gratuit pour tout le mois en cours.',
      jsonb_build_object(
        'type', 'leaderboard_reward',
        'rank', rec.rank,
        'rewardMonth', v_reward_month,
        'rewardType', 'premium_free_month'
      )
    );

    v_granted := v_granted + 1;
  END LOOP;

  RETURN v_granted;
END;
$$;

GRANT EXECUTE ON FUNCTION public.grant_leaderboard_premium_month(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.process_leaderboard_monthly_rewards() TO service_role;
