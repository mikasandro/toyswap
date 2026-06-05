-- Texte « jouets souhaités » + traçabilité du modèle d'embedding utilisé

ALTER TABLE listings
  ADD COLUMN IF NOT EXISTS wanted_description TEXT
    CHECK (wanted_description IS NULL OR char_length(wanted_description) BETWEEN 3 AND 500),
  ADD COLUMN IF NOT EXISTS embedding_model TEXT
    CHECK (embedding_model IS NULL OR embedding_model IN ('openai', 'free'));

COMMENT ON COLUMN listings.wanted_description IS
  'Description libre du ou des jouets souhaités en échange (source de embedding_souhaite).';

COMMENT ON COLUMN listings.embedding_model IS
  'Dernier modèle utilisé : openai (abonnés) ou free (sentence-transformers local).';
