-- Taille (pointure / guide vêtements) + limite 3 photos par annonce

ALTER TABLE listings
  ADD COLUMN IF NOT EXISTS size_label TEXT;

COMMENT ON COLUMN listings.size_label IS
  'Pointure (chaussures) ou taille vêtement (ex. 24 mois, 5 ans)';

ALTER TABLE listing_photos DROP CONSTRAINT IF EXISTS listing_photos_sort_order_check;
ALTER TABLE listing_photos
  ADD CONSTRAINT listing_photos_sort_order_check CHECK (sort_order BETWEEN 0 AND 2);
