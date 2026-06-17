-- Genre cible pour annonces Mode & Accessoires (Garçon / Fille)
ALTER TABLE listings
  ADD COLUMN IF NOT EXISTS listing_gender text
  CHECK (listing_gender IS NULL OR listing_gender IN ('boy', 'girl'));

CREATE INDEX IF NOT EXISTS listings_listing_gender_idx ON listings (listing_gender)
  WHERE listing_gender IS NOT NULL;

COMMENT ON COLUMN listings.listing_gender IS 'Genre cible : boy (garçon) ou girl (fille), pour catégories mode.';
