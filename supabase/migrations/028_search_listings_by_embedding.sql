-- Recherche sémantique : similarité cosinus entre requête et embedding_propose

CREATE OR REPLACE FUNCTION search_listings_by_embedding(
  p_query_embedding vector(384),
  p_category toy_category DEFAULT NULL,
  p_top_k INT DEFAULT 50
)
RETURNS TABLE (
  listing_id UUID,
  similarity NUMERIC(6, 5)
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT
    l.id AS listing_id,
    (1 - (l.embedding_propose <=> p_query_embedding))::NUMERIC(6, 5) AS similarity
  FROM listings l
  WHERE l.status = 'published'
    AND l.embedding_propose IS NOT NULL
    AND (p_category IS NULL OR l.category = p_category)
    AND (1 - (l.embedding_propose <=> p_query_embedding)) >= 0.20
  ORDER BY l.embedding_propose <=> p_query_embedding ASC
  LIMIT GREATEST(p_top_k, 1);
END;
$$;

GRANT EXECUTE ON FUNCTION search_listings_by_embedding(vector, toy_category, INT) TO service_role;
