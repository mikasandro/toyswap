-- Matchs sémantiques à la demande pour une annonce (publication immédiate)

CREATE OR REPLACE FUNCTION get_listing_semantic_matches(
  p_listing_id UUID,
  p_top_k INT DEFAULT 30
)
RETURNS TABLE (
  matched_listing_id UUID,
  score NUMERIC(6, 5),
  score_propose_to_wanted NUMERIC(6, 5),
  score_wanted_to_propose NUMERIC(6, 5)
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  WITH source AS (
    SELECT id, owner_id, embedding_propose, embedding_souhaite
    FROM listings
    WHERE id = p_listing_id
      AND status = 'published'
      AND embedding_propose IS NOT NULL
  ),
  targets AS (
    SELECT id, owner_id, embedding_propose, embedding_souhaite
    FROM listings
    WHERE status = 'published'
      AND embedding_propose IS NOT NULL
  ),
  pairs AS (
    SELECT
      src.id AS source_listing_id,
      tgt.id AS matched_listing_id,
      CASE
        WHEN src.embedding_propose IS NOT NULL AND tgt.embedding_souhaite IS NOT NULL
          THEN 1 - (src.embedding_propose <=> tgt.embedding_souhaite)
        ELSE NULL
      END AS score_propose_to_wanted,
      CASE
        WHEN src.embedding_souhaite IS NOT NULL AND tgt.embedding_propose IS NOT NULL
          THEN 1 - (src.embedding_souhaite <=> tgt.embedding_propose)
        ELSE NULL
      END AS score_wanted_to_propose
    FROM source src
    JOIN targets tgt
      ON tgt.id <> src.id
     AND tgt.owner_id <> src.owner_id
    WHERE (
      (src.embedding_propose IS NOT NULL AND tgt.embedding_souhaite IS NOT NULL)
      OR (src.embedding_souhaite IS NOT NULL AND tgt.embedding_propose IS NOT NULL)
    )
  ),
  scored AS (
    SELECT
      matched_listing_id,
      score_propose_to_wanted,
      score_wanted_to_propose,
      (
        COALESCE(score_propose_to_wanted, 0) + COALESCE(score_wanted_to_propose, 0)
      ) / NULLIF(
        (CASE WHEN score_propose_to_wanted IS NOT NULL THEN 1 ELSE 0 END)
        + (CASE WHEN score_wanted_to_propose IS NOT NULL THEN 1 ELSE 0 END),
        0
      ) AS score
    FROM pairs
  ),
  ranked AS (
    SELECT
      matched_listing_id,
      score,
      score_propose_to_wanted,
      score_wanted_to_propose,
      ROW_NUMBER() OVER (ORDER BY score DESC, matched_listing_id) AS rn
    FROM scored
    WHERE score >= 0.25
  )
  SELECT
    ranked.matched_listing_id,
    ranked.score,
    ranked.score_propose_to_wanted,
    ranked.score_wanted_to_propose
  FROM ranked
  WHERE rn <= GREATEST(p_top_k, 1);
END;
$$;

GRANT EXECUTE ON FUNCTION get_listing_semantic_matches(UUID, INT) TO service_role;
