-- Badge « Grand Maître » entre Champion et Légende + icône médaille pour Champion

UPDATE badges
SET icon_url = '🥇'
WHERE slug = 'champion';

INSERT INTO badges (slug, name, description, icon_url, threshold_points) VALUES
  (
    'grand_maitre',
    'Grand Maître',
    '4500 pts — maîtrise exemplaire des échanges.',
    '🏆',
    4500
  )
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  icon_url = EXCLUDED.icon_url,
  threshold_points = EXCLUDED.threshold_points;

-- Attribuer le nouveau badge aux profils déjà éligibles
DO $$
DECLARE
  profile_rec RECORD;
BEGIN
  FOR profile_rec IN SELECT id FROM profiles LOOP
    PERFORM sync_user_badges(profile_rec.id);
  END LOOP;
END $$;
