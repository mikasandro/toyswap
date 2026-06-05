-- Pointures / tailles : texte libre (demi-pointures, guides vêtements, etc.)

ALTER TABLE listings ADD COLUMN IF NOT EXISTS size_label TEXT;

DO $$
DECLARE
  constraint_name text;
BEGIN
  FOR constraint_name IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(c.conkey)
    WHERE t.relname = 'listings'
      AND a.attname = 'size_label'
      AND c.contype = 'c'
  LOOP
    EXECUTE format('ALTER TABLE listings DROP CONSTRAINT IF EXISTS %I', constraint_name);
  END LOOP;
END $$;

ALTER TABLE listings ALTER COLUMN size_label TYPE TEXT;
ALTER TABLE listings ALTER COLUMN size_label DROP NOT NULL;

COMMENT ON COLUMN listings.size_label IS
  'Pointure EU enfant (ex. 16, 23.5) ou taille vêtement (ex. 24 mois). Texte libre.';
