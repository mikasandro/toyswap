-- Embeddings sémantiques pour le matching intelligent (annonces jouets = table listings)
-- Dimension 384 : compatible OpenAI text-embedding-3-small (dimensions=384) et
-- modèles sentence-transformers gratuits (ex. all-MiniLM-L6-v2).

CREATE EXTENSION IF NOT EXISTS vector;

ALTER TABLE listings
  ADD COLUMN IF NOT EXISTS embedding_propose vector(384),
  ADD COLUMN IF NOT EXISTS embedding_souhaite vector(384);

COMMENT ON COLUMN listings.embedding_propose IS
  'Vecteur sémantique du jouet proposé (titre, description, catégorie).';

COMMENT ON COLUMN listings.embedding_souhaite IS
  'Vecteur sémantique du ou des jouets souhaités en échange.';

-- Index HNSW pour recherche par similarité cosinus (batch + recherche)
CREATE INDEX IF NOT EXISTS idx_listings_embedding_propose_hnsw
  ON listings USING hnsw (embedding_propose vector_cosine_ops)
  WITH (m = 16, ef_construction = 64)
  WHERE embedding_propose IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_listings_embedding_souhaite_hnsw
  ON listings USING hnsw (embedding_souhaite vector_cosine_ops)
  WITH (m = 16, ef_construction = 64)
  WHERE embedding_souhaite IS NOT NULL;
