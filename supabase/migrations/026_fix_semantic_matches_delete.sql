-- Corrige le DELETE global (Supabase exige une clause WHERE explicite)

CREATE OR REPLACE FUNCTION refresh_listing_semantic_matches(p_top_k INT DEFAULT 30)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  inserted_count INT;
BEGIN
  DELETE FROM listing_semantic_matches WHERE TRUE;

  WITH published AS (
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
    FROM published src
    JOIN published tgt
      ON tgt.id <> src.id
     AND tgt.owner_id <> src.owner_id
    WHERE (
      (src.embedding_propose IS NOT NULL AND tgt.embedding_souhaite IS NOT NULL)
      OR (src.embedding_souhaite IS NOT NULL AND tgt.embedding_propose IS NOT NULL)
    )
  ),
  scored AS (
    SELECT
      source_listing_id,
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
      source_listing_id,
      matched_listing_id,
      score,
      score_propose_to_wanted,
      score_wanted_to_propose,
      ROW_NUMBER() OVER (
        PARTITION BY source_listing_id
        ORDER BY score DESC, matched_listing_id
      ) AS rn
    FROM scored
    WHERE score >= 0.25
  )
  INSERT INTO listing_semantic_matches (
    source_listing_id,
    matched_listing_id,
    score,
    score_propose_to_wanted,
    score_wanted_to_propose,
    computed_at
  )
  SELECT
    source_listing_id,
    matched_listing_id,
    score,
    score_propose_to_wanted,
    score_wanted_to_propose,
    NOW()
  FROM ranked
  WHERE rn <= GREATEST(p_top_k, 1);

  GET DIAGNOSTICS inserted_count = ROW_COUNT;
  RETURN inserted_count;
END;
$$;
