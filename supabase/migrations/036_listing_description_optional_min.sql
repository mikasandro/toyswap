-- Description annonce : plus de minimum de caractères

ALTER TABLE listings DROP CONSTRAINT IF EXISTS listings_description_check;

ALTER TABLE listings
  ADD CONSTRAINT listings_description_check
  CHECK (char_length(description) BETWEEN 0 AND 2000);
