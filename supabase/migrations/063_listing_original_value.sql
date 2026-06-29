-- Valeur d'origine approximative (indicative) pour valoriser les dons
ALTER TABLE listings
  ADD COLUMN IF NOT EXISTS original_value_eur NUMERIC(8, 2)
  CHECK (
    original_value_eur IS NULL
    OR (original_value_eur >= 1 AND original_value_eur <= 1000)
  );

COMMENT ON COLUMN listings.original_value_eur IS
  'Prix d''achat approximatif indicatif — affiché pour montrer l''intérêt du don, sans transaction entre particuliers.';
