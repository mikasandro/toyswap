-- Loopi — libellés badges + notifications badge (TOYSWAP → Loopi)

UPDATE public.badges
SET
  name = 'Premier Loop',
  description = 'Tu as publié ton premier jouet sur Loopi.'
WHERE slug = 'premier_pas';

UPDATE public.badges
SET
  name = 'Mini Explorateur',
  description = '900 pts — tu fais tourner les jouets entre parents.'
WHERE slug = 'echangeur';

UPDATE public.badges
SET
  name = 'Super Échangeur',
  description = '1500 pts d''impact éco-responsable.'
WHERE slug = 'super_swappeur';

UPDATE public.badges
SET
  name = 'Champion',
  description = '3000 pts — tu es un pilier de la communauté.'
WHERE slug = 'champion';

UPDATE public.badges
SET
  name = 'Grand Maître',
  description = '4500 pts — maîtrise exemplaire des échanges.'
WHERE slug = 'grand_maitre';

UPDATE public.badges
SET
  name = 'Légende du Loop',
  description = '6000 pts — respect total des Loopieurs.'
WHERE slug = 'legende';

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
      'Loopi — Badge débloqué !',
      badge_rec.icon_url || ' ' || badge_rec.name || ' — ' || badge_rec.description,
      jsonb_build_object('type', 'badge_earned', 'badgeSlug', badge_rec.slug)
    );
  END LOOP;
END;
$$;

UPDATE public.notifications
SET
  title = REPLACE(title, 'TOYSWAP', 'Loopi'),
  body = REPLACE(REPLACE(body, 'TOYSWAP', 'Loopi'), 'ToySwappeurs', 'Loopieurs')
WHERE data->>'type' = 'badge_earned'
  AND (
    body ILIKE '%toyswap%'
    OR body ILIKE '%toyswappeur%'
    OR title ILIKE '%toyswap%'
  );
