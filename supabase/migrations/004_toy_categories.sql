-- Nouvelles rubriques jouets
ALTER TYPE toy_category ADD VALUE IF NOT EXISTS 'puzzle';
ALTER TYPE toy_category ADD VALUE IF NOT EXISTS 'jeux_video';
ALTER TYPE toy_category ADD VALUE IF NOT EXISTS 'figurines';
ALTER TYPE toy_category ADD VALUE IF NOT EXISTS 'musique';
ALTER TYPE toy_category ADD VALUE IF NOT EXISTS 'bebe';
