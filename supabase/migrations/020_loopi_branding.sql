-- Loopi — Mise à jour libellés badges et notification quota

UPDATE public.badges
SET
  name = 'Légende Loopi',
  description = '6000 pts — respect total des Loopieurs.'
WHERE slug = 'legende';

UPDATE public.badges
SET description = 'Tu as publié ton premier jouet sur Loopi.'
WHERE slug = 'premier_pas';
