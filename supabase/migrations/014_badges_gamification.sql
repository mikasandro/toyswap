-- TOYSWAP — Phase 3.6 : badges gamification (seuils de points)

CREATE TABLE IF NOT EXISTS badges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  icon_url TEXT,
  threshold_points INTEGER
);

CREATE TABLE IF NOT EXISTS user_badges (
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  badge_id UUID NOT NULL REFERENCES badges(id) ON DELETE CASCADE,
  earned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, badge_id)
);

CREATE INDEX IF NOT EXISTS idx_user_badges_user ON user_badges(user_id);

ALTER TABLE badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_badges ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "badges_select_all" ON badges;
CREATE POLICY "badges_select_all"
  ON badges FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "user_badges_select_all" ON user_badges;
CREATE POLICY "user_badges_select_all"
  ON user_badges FOR SELECT
  USING (true);

INSERT INTO badges (slug, name, description, icon_url, threshold_points) VALUES
  ('premier_pas', 'Premier pas', 'Tu as publié ton premier jouet sur TOYSWAP.', '🌱', 300),
  ('echangeur', 'Échangeur', '900 pts — tu fais tourner les jouets entre parents.', '🔄', 900),
  ('super_swappeur', 'Super Swappeur', '1500 pts d''impact éco-responsable.', '⭐', 1500),
  ('champion', 'Champion', '3000 pts — tu es un pilier de la communauté.', '🏆', 3000),
  ('legende', 'Légende TOYSWAP', '6000 pts — respect total des ToySwappeurs.', '👑', 6000)
ON CONFLICT (slug) DO NOTHING;

CREATE OR REPLACE FUNCTION public.sync_user_badges(p_user_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  badge_rec RECORD;
  user_points INTEGER;
BEGIN
  SELECT points_total INTO user_points FROM profiles WHERE id = p_user_id;
  IF user_points IS NULL THEN
    RETURN;
  END IF;

  FOR badge_rec IN
    SELECT b.id, b.slug, b.name, b.description, b.icon_url, b.threshold_points
    FROM badges b
    WHERE b.threshold_points IS NOT NULL
      AND user_points >= b.threshold_points
      AND NOT EXISTS (
        SELECT 1 FROM user_badges ub
        WHERE ub.user_id = p_user_id AND ub.badge_id = b.id
      )
  LOOP
    INSERT INTO user_badges (user_id, badge_id)
    VALUES (p_user_id, badge_rec.id);

    PERFORM insert_notification(
      p_user_id,
      'Badge débloqué !',
      badge_rec.icon_url || ' ' || badge_rec.name || ' — ' || badge_rec.description,
      jsonb_build_object('type', 'badge_earned', 'badgeSlug', badge_rec.slug)
    );
  END LOOP;
END;
$$;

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

  PERFORM sync_user_badges(NEW.user_id);

  RETURN NEW;
END;
$$;

DO $$
DECLARE
  profile_rec RECORD;
BEGIN
  FOR profile_rec IN SELECT id FROM profiles LOOP
    PERFORM sync_user_badges(profile_rec.id);
  END LOOP;
END $$;
