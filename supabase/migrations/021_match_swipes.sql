-- Swipes Match (style Tinder) — likes et passes par utilisateur
CREATE TABLE IF NOT EXISTS match_swipes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  action text NOT NULL CHECK (action IN ('like', 'pass')),
  swiped_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, listing_id)
);

CREATE INDEX IF NOT EXISTS idx_match_swipes_user_date ON match_swipes(user_id, swiped_at DESC);
CREATE INDEX IF NOT EXISTS idx_match_swipes_listing ON match_swipes(listing_id);

ALTER TABLE match_swipes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "match_swipes_select_own"
  ON match_swipes FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "match_swipes_insert_own"
  ON match_swipes FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "match_swipes_update_own"
  ON match_swipes FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "match_swipes_delete_own"
  ON match_swipes FOR DELETE
  USING (auth.uid() = user_id);
