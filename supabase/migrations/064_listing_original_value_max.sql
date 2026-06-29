-- Relève le plafond de la valeur d'origine (500 → 1000 €)
ALTER TABLE listings DROP CONSTRAINT IF EXISTS listings_original_value_eur_check;

ALTER TABLE listings
  ADD CONSTRAINT listings_original_value_eur_check
  CHECK (
    original_value_eur IS NULL
    OR (original_value_eur >= 1 AND original_value_eur <= 1000)
  );
