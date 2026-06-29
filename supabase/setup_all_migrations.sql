-- TOYSWAP - Toutes les migrations
-- Coller dans Supabase SQL Editor puis Run

-- ===============================================================
-- 001_initial_schema.sql
-- ===============================================================

-- TOYSWAP — Schéma PostgreSQL initial (Supabase)
-- Hypothèses : UUID v4, timestamps UTC, RLS activé sur toutes les tables user-facing

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- ─── ENUMS ───────────────────────────────────────────────────────────────────

CREATE TYPE user_role AS ENUM ('user', 'moderator', 'admin');
CREATE TYPE subscription_status AS ENUM ('none', 'active', 'past_due', 'canceled', 'trialing');
CREATE TYPE toy_condition AS ENUM ('neuf', 'tres_bon', 'bon', 'correct', 'usure');
CREATE TYPE toy_category AS ENUM (
  'peluches', 'jeux_construction', 'jeux_societe', 'vehicules', 'poupees',
  'puzzle', 'jeux_video', 'figurines', 'sport', 'creatif', 'musique', 'bebe',
  'education', 'exterieur', 'autre'
);
CREATE TYPE listing_status AS ENUM ('draft', 'published', 'reserved', 'exchanged', 'archived', 'moderated');
CREATE TYPE exchange_type AS ENUM ('swap', 'don');
CREATE TYPE exchange_status AS ENUM (
  'requested', 'accepted', 'mutually_validated', 'awaiting_shipment',
  'shipped', 'received', 'completed', 'cancelled', 'disputed'
);
CREATE TYPE delivery_method AS ENUM ('colissimo', 'mondial_relay', 'hand_delivery');
CREATE TYPE notification_channel AS ENUM ('push', 'in_app', 'email');
CREATE TYPE report_status AS ENUM ('pending', 'reviewed', 'action_taken', 'dismissed');
CREATE TYPE leaderboard_period AS ENUM ('weekly', 'monthly', 'all_time');

-- ─── PROFILES ────────────────────────────────────────────────────────────────

CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  display_name TEXT NOT NULL,
  avatar_url TEXT,
  bio TEXT,
  phone TEXT,
  city TEXT,
  postal_code TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  geolocation_enabled BOOLEAN NOT NULL DEFAULT false,
  role user_role NOT NULL DEFAULT 'user',
  referral_code TEXT UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(6), 'hex'),
  referred_by UUID REFERENCES profiles(id),
  points_total INTEGER NOT NULL DEFAULT 0 CHECK (points_total >= 0),
  successful_shipments INTEGER NOT NULL DEFAULT 0,
  failed_shipments_streak INTEGER NOT NULL DEFAULT 0,
  suspended_until TIMESTAMPTZ,
  stripe_customer_id TEXT UNIQUE,
  subscription_status subscription_status NOT NULL DEFAULT 'none',
  subscription_current_period_end TIMESTAMPTZ,
  exchanges_this_month INTEGER NOT NULL DEFAULT 0,
  exchanges_month_reset_at TIMESTAMPTZ NOT NULL DEFAULT date_trunc('month', NOW()) + INTERVAL '1 month',
  has_active_exchange BOOLEAN NOT NULL DEFAULT false,
  gdpr_consent_at TIMESTAMPTZ,
  marketing_consent BOOLEAN NOT NULL DEFAULT false,
  push_token TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── SUBSCRIPTIONS (Stripe mirror) ───────────────────────────────────────────

CREATE TABLE subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  stripe_subscription_id TEXT UNIQUE NOT NULL,
  status subscription_status NOT NULL,
  price_eur NUMERIC(5,2) NOT NULL DEFAULT 5.90,
  current_period_start TIMESTAMPTZ NOT NULL,
  current_period_end TIMESTAMPTZ NOT NULL,
  cancel_at_period_end BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── LISTINGS (annonces jouets) ──────────────────────────────────────────────

CREATE TABLE listings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 80),
  description TEXT NOT NULL CHECK (char_length(description) BETWEEN 20 AND 2000),
  category toy_category NOT NULL,
  condition toy_condition NOT NULL,
  age_min SMALLINT NOT NULL CHECK (age_min >= 0 AND age_min <= 18),
  age_max SMALLINT NOT NULL CHECK (age_max >= age_min AND age_max <= 18),
  is_donation_only BOOLEAN NOT NULL DEFAULT false,
  status listing_status NOT NULL DEFAULT 'draft',
  moderation_score NUMERIC(4,3),
  moderation_flags JSONB DEFAULT '[]'::jsonb,
  view_count INTEGER NOT NULL DEFAULT 0,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE listing_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  sort_order SMALLINT NOT NULL DEFAULT 0 CHECK (sort_order BETWEEN 0 AND 5),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (listing_id, sort_order)
);

-- ─── EXCHANGES ───────────────────────────────────────────────────────────────

CREATE TABLE exchanges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  initiator_id UUID NOT NULL REFERENCES profiles(id),
  recipient_id UUID NOT NULL REFERENCES profiles(id),
  type exchange_type NOT NULL,
  status exchange_status NOT NULL DEFAULT 'requested',
  initiator_listing_id UUID NOT NULL REFERENCES listings(id),
  recipient_listing_id UUID REFERENCES listings(id),
  delivery_method delivery_method,
  mutually_validated_at TIMESTAMPTZ,
  shipment_deadline_at TIMESTAMPTZ,
  tracking_number TEXT,
  shipment_photo_url TEXT,
  shipped_at TIMESTAMPTZ,
  received_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  cancellation_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (initiator_id <> recipient_id),
  CHECK (type = 'don' OR recipient_listing_id IS NOT NULL)
);

-- ─── CHAT ────────────────────────────────────────────────────────────────────

CREATE TABLE exchange_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exchange_id UUID NOT NULL REFERENCES exchanges(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES profiles(id),
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  is_system BOOLEAN NOT NULL DEFAULT false,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── POINTS & LEADERBOARD ────────────────────────────────────────────────────

CREATE TYPE point_event_type AS ENUM ('listing_created', 'exchange_received', 'referral_success', 'bonus', 'penalty');

CREATE TABLE point_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type point_event_type NOT NULL,
  points INTEGER NOT NULL,
  reference_id UUID,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE badges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  icon_url TEXT,
  threshold_points INTEGER
);

CREATE TABLE user_badges (
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  badge_id UUID NOT NULL REFERENCES badges(id) ON DELETE CASCADE,
  earned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, badge_id)
);

CREATE MATERIALIZED VIEW leaderboard_weekly AS
SELECT
  user_id,
  SUM(points) AS points,
  RANK() OVER (ORDER BY SUM(points) DESC) AS rank
FROM point_events
WHERE created_at >= date_trunc('week', NOW())
GROUP BY user_id;

CREATE MATERIALIZED VIEW leaderboard_monthly AS
SELECT
  user_id,
  SUM(points) AS points,
  RANK() OVER (ORDER BY SUM(points) DESC) AS rank
FROM point_events
WHERE created_at >= date_trunc('month', NOW())
GROUP BY user_id;

-- ─── NOTIFICATIONS ───────────────────────────────────────────────────────────

CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  channel notification_channel NOT NULL DEFAULT 'in_app',
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  data JSONB DEFAULT '{}'::jsonb,
  read_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── MODERATION ──────────────────────────────────────────────────────────────

CREATE TABLE reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES profiles(id),
  target_type TEXT NOT NULL CHECK (target_type IN ('listing', 'user', 'message')),
  target_id UUID NOT NULL,
  reason TEXT NOT NULL,
  details TEXT,
  status report_status NOT NULL DEFAULT 'pending',
  reviewed_by UUID REFERENCES profiles(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE moderation_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID NOT NULL REFERENCES profiles(id),
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id UUID NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── INDEXES ─────────────────────────────────────────────────────────────────

CREATE INDEX idx_listings_owner ON listings(owner_id);
CREATE INDEX idx_listings_status_published ON listings(status) WHERE status = 'published';
CREATE INDEX idx_listings_category ON listings(category);
CREATE INDEX idx_exchanges_initiator ON exchanges(initiator_id);
CREATE INDEX idx_exchanges_recipient ON exchanges(recipient_id);
CREATE INDEX idx_exchanges_status ON exchanges(status);
CREATE INDEX idx_point_events_user_created ON point_events(user_id, created_at DESC);
CREATE INDEX idx_notifications_user_unread ON notifications(user_id) WHERE read_at IS NULL;

-- ─── RLS (exemple — à compléter par policies) ─────────────────────────────

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE exchanges ENABLE ROW LEVEL SECURITY;
ALTER TABLE exchange_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;


-- ===============================================================
-- 002_auth_profile_rls.sql
-- ===============================================================

-- TOYSWAP — Auth, profil auto-créé, policies RLS de base

-- ─── TRIGGER : profil à l'inscription ────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, display_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(
      NEW.raw_user_meta_data ->> 'display_name',
      split_part(NEW.email, '@', 1)
    )
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ─── POLICIES PROFILES ───────────────────────────────────────────────────────

CREATE POLICY "profiles_select_public"
  ON profiles FOR SELECT
  USING (true);

CREATE POLICY "profiles_update_own"
  ON profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- ─── POLICIES LISTINGS ───────────────────────────────────────────────────────

CREATE POLICY "listings_select_published"
  ON listings FOR SELECT
  USING (status = 'published' OR owner_id = auth.uid());

CREATE POLICY "listings_insert_own"
  ON listings FOR INSERT
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "listings_update_own"
  ON listings FOR UPDATE
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "listings_delete_own"
  ON listings FOR DELETE
  USING (auth.uid() = owner_id);

-- ─── POLICIES LISTING PHOTOS ─────────────────────────────────────────────────

ALTER TABLE listing_photos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "listing_photos_select"
  ON listing_photos FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM listings l
      WHERE l.id = listing_id
        AND (l.status = 'published' OR l.owner_id = auth.uid())
    )
  );

CREATE POLICY "listing_photos_insert_own"
  ON listing_photos FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM listings l
      WHERE l.id = listing_id AND l.owner_id = auth.uid()
    )
  );

-- ─── STORAGE BUCKETS ─────────────────────────────────────────────────────────

INSERT INTO storage.buckets (id, name, public)
VALUES
  ('listing-photos', 'listing-photos', true),
  ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "listing_photos_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'listing-photos');

CREATE POLICY "listing_photos_owner_write"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'listing-photos'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "avatars_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars');

CREATE POLICY "avatars_owner_write"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );


-- ===============================================================
-- 003_points_rls.sql
-- ===============================================================

-- TOYSWAP — Policies points + trigger mise à jour profil

ALTER TABLE point_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "point_events_select_own"
  ON point_events FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "point_events_insert_own"
  ON point_events FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.sync_profile_points()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE profiles
  SET points_total = points_total + NEW.points,
      updated_at = NOW()
  WHERE id = NEW.user_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_point_event_insert ON point_events;
CREATE TRIGGER on_point_event_insert
  AFTER INSERT ON point_events
  FOR EACH ROW EXECUTE FUNCTION public.sync_profile_points();


-- ===============================================================
-- 004_toy_categories.sql
-- ===============================================================

-- Nouvelles rubriques jouets
ALTER TYPE toy_category ADD VALUE IF NOT EXISTS 'puzzle';
ALTER TYPE toy_category ADD VALUE IF NOT EXISTS 'jeux_video';
ALTER TYPE toy_category ADD VALUE IF NOT EXISTS 'figurines';
ALTER TYPE toy_category ADD VALUE IF NOT EXISTS 'musique';
ALTER TYPE toy_category ADD VALUE IF NOT EXISTS 'bebe';

-- 017_add_cartes_category.sql
ALTER TYPE toy_category ADD VALUE IF NOT EXISTS 'cartes';


-- ===============================================================
-- 005_storage_upload_policies.sql
-- ===============================================================

-- Storage : update/delete pour le propriétaire (rollback upload, remplacement photo)

CREATE POLICY "listing_photos_owner_update"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'listing-photos'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "listing_photos_owner_delete"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'listing-photos'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "listing_photos_delete_own"
  ON listing_photos FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM listings l
      WHERE l.id = listing_id AND l.owner_id = auth.uid()
    )
  );


-- ===============================================================
-- 006_exchanges_rls.sql
-- ===============================================================

-- TOYSWAP — Échanges : validation mutuelle + policies RLS + Realtime chat

ALTER TABLE exchanges
  ADD COLUMN IF NOT EXISTS initiator_confirmed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS recipient_confirmed_at TIMESTAMPTZ;

CREATE POLICY "exchanges_select_participant"
  ON exchanges FOR SELECT
  USING (auth.uid() = initiator_id OR auth.uid() = recipient_id);

CREATE POLICY "exchanges_insert_initiator"
  ON exchanges FOR INSERT
  WITH CHECK (auth.uid() = initiator_id);

CREATE POLICY "exchanges_update_participant"
  ON exchanges FOR UPDATE
  USING (auth.uid() = initiator_id OR auth.uid() = recipient_id);

CREATE POLICY "exchange_messages_select_participant"
  ON exchange_messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM exchanges e
      WHERE e.id = exchange_id
        AND (e.initiator_id = auth.uid() OR e.recipient_id = auth.uid())
    )
  );

CREATE POLICY "exchange_messages_insert_participant"
  ON exchange_messages FOR INSERT
  WITH CHECK (
    auth.uid() = sender_id
    AND EXISTS (
      SELECT 1 FROM exchanges e
      WHERE e.id = exchange_id
        AND (e.initiator_id = auth.uid() OR e.recipient_id = auth.uid())
    )
  );

-- Realtime pour le chat (ignorer si déjà ajouté)
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE exchange_messages;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;


-- ===============================================================
-- 007_subscriptions_rls.sql
-- ===============================================================

-- TOYSWAP — Policies abonnements Stripe

ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "subscriptions_select_own"
  ON subscriptions FOR SELECT
  USING (auth.uid() = user_id);

-- subscription_status sur profiles : mis à jour uniquement via Edge Functions (service role)


-- ===============================================================
-- 029_mode_accessoires_categories.sql
-- ===============================================================

ALTER TYPE toy_category ADD VALUE IF NOT EXISTS 'vetements';
ALTER TYPE toy_category ADD VALUE IF NOT EXISTS 'chaussures';
ALTER TYPE toy_category ADD VALUE IF NOT EXISTS 'accessoires';
ALTER TYPE toy_category ADD VALUE IF NOT EXISTS 'pyjamas';
ALTER TYPE toy_category ADD VALUE IF NOT EXISTS 'manteaux_vestes';
ALTER TYPE toy_category ADD VALUE IF NOT EXISTS 'puericulture';


-- ===============================================================
-- 030_listing_size_and_photo_limit.sql
-- ===============================================================

ALTER TABLE listings
  ADD COLUMN IF NOT EXISTS size_label TEXT;

COMMENT ON COLUMN listings.size_label IS
  'Pointure (chaussures) ou taille vêtement (ex. 24 mois, 5 ans)';

ALTER TABLE listing_photos DROP CONSTRAINT IF EXISTS listing_photos_sort_order_check;
ALTER TABLE listing_photos
  ADD CONSTRAINT listing_photos_sort_order_check CHECK (sort_order BETWEEN 0 AND 2);


-- ===============================================================
-- 031_size_label_unrestricted.sql
-- ===============================================================

ALTER TABLE listings ADD COLUMN IF NOT EXISTS size_label TEXT;

DO $$
DECLARE
  constraint_name text;
BEGIN
  FOR constraint_name IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(c.conkey)
    WHERE t.relname = 'listings'
      AND a.attname = 'size_label'
      AND c.contype = 'c'
  LOOP
    EXECUTE format('ALTER TABLE listings DROP CONSTRAINT IF EXISTS %I', constraint_name);
  END LOOP;
END $$;

ALTER TABLE listings ALTER COLUMN size_label TYPE TEXT;
ALTER TABLE listings ALTER COLUMN size_label DROP NOT NULL;

COMMENT ON COLUMN listings.size_label IS
  'Pointure EU enfant (ex. 16, 23.5) ou taille vêtement (ex. 24 mois). Texte libre.';


-- ===============================================================
-- 034_subscription_retention.sql
-- ===============================================================

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS retention_offer_used BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS subscription_cancellation_surveys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('retained', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cancellation_surveys_user
  ON subscription_cancellation_surveys (user_id, created_at DESC);

ALTER TABLE subscription_cancellation_surveys ENABLE ROW LEVEL SECURITY;

CREATE POLICY "cancellation_surveys_select_own"
  ON subscription_cancellation_surveys FOR SELECT
  USING (auth.uid() = user_id);


-- ===============================================================
-- 042_exchange_user_cancellations.sql
-- ===============================================================

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS cancellation_count INTEGER NOT NULL DEFAULT 0
    CHECK (cancellation_count >= 0);

ALTER TABLE exchanges
  ADD COLUMN IF NOT EXISTS cancelled_by UUID REFERENCES profiles(id);

COMMENT ON COLUMN profiles.cancellation_count IS 'Annulations volontaires (max 5 par utilisateur)';
COMMENT ON COLUMN exchanges.cancelled_by IS 'Participant ayant annulé volontairement avant expédition';


-- ===============================================================
-- 046_ensure_profile_columns.sql (cancellation_count renforcé)
-- ===============================================================

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS cancellation_count INTEGER NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'profiles_cancellation_count_check'
  ) THEN
    ALTER TABLE profiles
      ADD CONSTRAINT profiles_cancellation_count_check
      CHECK (cancellation_count >= 0);
  END IF;
END $$;


-- ===============================================================
-- 055_mode_autre_category.sql
-- ===============================================================

ALTER TYPE toy_category ADD VALUE IF NOT EXISTS 'mode_autre';


-- ===============================================================
-- 056_fix_premature_shipped_from_label.sql
-- ===============================================================

UPDATE exchanges e
SET
  status = 'awaiting_shipment',
  shipped_at = NULL,
  tracking_number = NULL,
  initiator_shipped_at = NULL,
  recipient_shipped_at = NULL,
  updated_at = NOW()
WHERE EXISTS (
  SELECT 1 FROM exchange_shipments es
  WHERE es.exchange_id = e.id
    AND es.status = 'label_created'
)
AND NOT EXISTS (
  SELECT 1 FROM exchange_shipments es
  WHERE es.exchange_id = e.id
    AND es.status = 'shipped'
);



-- ===============================================================
-- 008_points_leaderboard.sql
-- ===============================================================

-- TOYSWAP — Phase 3.2 : leaderboard live + points échange + Realtime

-- ─── Vues live (remplace les materialized views statiques) ───────────────────

DROP MATERIALIZED VIEW IF EXISTS leaderboard_weekly;
DROP MATERIALIZED VIEW IF EXISTS leaderboard_monthly;

CREATE OR REPLACE VIEW leaderboard_weekly AS
SELECT
  user_id,
  SUM(points)::integer AS points,
  RANK() OVER (ORDER BY SUM(points) DESC)::integer AS rank
FROM point_events
WHERE created_at >= date_trunc('week', NOW())
GROUP BY user_id;

CREATE OR REPLACE VIEW leaderboard_monthly AS
SELECT
  user_id,
  SUM(points)::integer AS points,
  RANK() OVER (ORDER BY SUM(points) DESC)::integer AS rank
FROM point_events
WHERE created_at >= date_trunc('month', NOW())
GROUP BY user_id;

GRANT SELECT ON leaderboard_weekly TO anon, authenticated;
GRANT SELECT ON leaderboard_monthly TO anon, authenticated;

-- ─── Lecture publique des point_events (agrégats leaderboard) ────────────────

DROP POLICY IF EXISTS "point_events_select_own" ON point_events;

CREATE POLICY "point_events_select_authenticated"
  ON point_events FOR SELECT
  TO authenticated
  USING (true);

-- ─── +600 pts destinataire à la complétion d'un échange ──────────────────────

CREATE OR REPLACE FUNCTION public.complete_exchange_side_effects()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'completed'
     AND (OLD.status IS NULL OR OLD.status IS DISTINCT FROM 'completed') THEN

    INSERT INTO point_events (user_id, type, points, reference_id)
    SELECT NEW.recipient_id, 'exchange_received', 600, NEW.id
    WHERE NOT EXISTS (
      SELECT 1 FROM point_events pe
      WHERE pe.reference_id = NEW.id
        AND pe.type = 'exchange_received'
        AND pe.user_id = NEW.recipient_id
    );

    UPDATE profiles
    SET has_active_exchange = false,
        exchanges_this_month = exchanges_this_month + 1,
        updated_at = NOW()
    WHERE id IN (NEW.initiator_id, NEW.recipient_id);
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_exchange_completed ON exchanges;
CREATE TRIGGER on_exchange_completed
  AFTER UPDATE OF status ON exchanges
  FOR EACH ROW EXECUTE FUNCTION public.complete_exchange_side_effects();

-- ─── Realtime pour rafraîchir le classement ──────────────────────────────────

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE profiles;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE point_events;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;


-- ===============================================================
-- 014_badges_gamification.sql
-- ===============================================================

-- TOYSWAP — Phase 3.6 : badges gamification (seuils de points)

CREATE TABLE IF NOT EXISTS badges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  icon_url TEXT,
  threshold_points INTEGER
);

CREATE TABLE IF NOT EXISTS user_badges (
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  badge_id UUID NOT NULL REFERENCES badges(id) ON DELETE CASCADE,
  earned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, badge_id)
);

CREATE INDEX IF NOT EXISTS idx_user_badges_user ON user_badges(user_id);

ALTER TABLE badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_badges ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "badges_select_all" ON badges;
CREATE POLICY "badges_select_all"
  ON badges FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "user_badges_select_all" ON user_badges;
CREATE POLICY "user_badges_select_all"
  ON user_badges FOR SELECT
  USING (true);

INSERT INTO badges (slug, name, description, icon_url, threshold_points) VALUES
  ('premier_pas', 'Premier pas', 'Tu as publié ton premier jouet sur TOYSWAP.', '🌱', 300),
  ('echangeur', 'Échangeur', '900 pts — tu fais tourner les jouets entre parents.', '🔄', 900),
  ('super_swappeur', 'Super Swappeur', '1500 pts d''impact éco-responsable.', '⭐', 1500),
  ('champion', 'Champion', '3000 pts — tu es un pilier de la communauté.', '🏆', 3000),
  ('legende', 'Légende TOYSWAP', '6000 pts — respect total des ToySwappeurs.', '👑', 6000)
ON CONFLICT (slug) DO NOTHING;

CREATE OR REPLACE FUNCTION public.sync_user_badges(p_user_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  badge_rec RECORD;
  user_points INTEGER;
BEGIN
  SELECT points_total INTO user_points FROM profiles WHERE id = p_user_id;
  IF user_points IS NULL THEN
    RETURN;
  END IF;

  FOR badge_rec IN
    SELECT b.id, b.slug, b.name, b.description, b.icon_url, b.threshold_points
    FROM badges b
    WHERE b.threshold_points IS NOT NULL
      AND user_points >= b.threshold_points
      AND NOT EXISTS (
        SELECT 1 FROM user_badges ub
        WHERE ub.user_id = p_user_id AND ub.badge_id = b.id
      )
  LOOP
    INSERT INTO user_badges (user_id, badge_id)
    VALUES (p_user_id, badge_rec.id);

    PERFORM insert_notification(
      p_user_id,
      'Badge débloqué !',
      badge_rec.icon_url || ' ' || badge_rec.name || ' — ' || badge_rec.description,
      jsonb_build_object('type', 'badge_earned', 'badgeSlug', badge_rec.slug)
    );
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_profile_points()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE profiles
  SET points_total = points_total + NEW.points,
      updated_at = NOW()
  WHERE id = NEW.user_id;

  PERFORM sync_user_badges(NEW.user_id);

  RETURN NEW;
END;
$$;

DO $$
DECLARE
  profile_rec RECORD;
BEGIN
  FOR profile_rec IN SELECT id FROM profiles LOOP
    PERFORM sync_user_badges(profile_rec.id);
  END LOOP;
END $$;


-- ===============================================================
-- 019_referral_system.sql
-- ===============================================================

-- TOYSWAP — Parrainage : code filleul + 1000 pts au 1er échange complété

CREATE OR REPLACE FUNCTION public.apply_referral_code(p_code text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_referrer_id uuid;
BEGIN
  IF p_code IS NULL OR trim(p_code) = '' THEN
    RAISE EXCEPTION 'Code parrainage requis.';
  END IF;

  SELECT id INTO v_referrer_id
  FROM profiles
  WHERE lower(referral_code) = lower(trim(p_code))
  LIMIT 1;

  IF v_referrer_id IS NULL THEN
    RAISE EXCEPTION 'Code parrainage invalide.';
  END IF;

  IF v_referrer_id = auth.uid() THEN
    RAISE EXCEPTION 'Vous ne pouvez pas utiliser votre propre code.';
  END IF;

  UPDATE profiles
  SET referred_by = v_referrer_id,
      updated_at = NOW()
  WHERE id = auth.uid()
    AND referred_by IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Parrainage déjà enregistré.';
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.apply_referral_code(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.complete_exchange_side_effects()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_referrer_id uuid;
  v_completed_count integer;
BEGIN
  IF NEW.status = 'completed'
     AND (OLD.status IS NULL OR OLD.status IS DISTINCT FROM 'completed') THEN

    INSERT INTO point_events (user_id, type, points, reference_id)
    SELECT NEW.recipient_id, 'exchange_received', 600, NEW.id
    WHERE NOT EXISTS (
      SELECT 1 FROM point_events pe
      WHERE pe.reference_id = NEW.id
        AND pe.type = 'exchange_received'
        AND pe.user_id = NEW.recipient_id
    );

    UPDATE profiles
    SET has_active_exchange = false,
        exchanges_this_month = exchanges_this_month + 1,
        updated_at = NOW()
    WHERE id IN (NEW.initiator_id, NEW.recipient_id);

    FOREACH v_user_id IN ARRAY ARRAY[NEW.initiator_id, NEW.recipient_id]
    LOOP
      SELECT referred_by INTO v_referrer_id
      FROM profiles
      WHERE id = v_user_id;

      IF v_referrer_id IS NULL THEN
        CONTINUE;
      END IF;

      SELECT count(*)::integer INTO v_completed_count
      FROM exchanges e
      WHERE e.status = 'completed'
        AND (e.initiator_id = v_user_id OR e.recipient_id = v_user_id);

      IF v_completed_count <> 1 THEN
        CONTINUE;
      END IF;

      INSERT INTO point_events (user_id, type, points, reference_id)
      SELECT v_referrer_id, 'referral_success', 1000, v_user_id
      WHERE NOT EXISTS (
        SELECT 1 FROM point_events pe
        WHERE pe.type = 'referral_success'
          AND pe.reference_id = v_user_id
      );
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$;


-- ===============================================================
-- 033_referral_subscription_rewards.sql
-- ===============================================================

-- Parrainage : 1 mois gratuit (parrain) + 1er mois à 1,95 € (filleul)

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS referral_premium_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS referral_intro_eligible BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS referral_intro_redeemed BOOLEAN NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.apply_referral_code(p_code text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_referrer_id uuid;
BEGIN
  IF p_code IS NULL OR trim(p_code) = '' THEN
    RAISE EXCEPTION 'Code parrainage requis.';
  END IF;

  SELECT id INTO v_referrer_id
  FROM profiles
  WHERE lower(referral_code) = lower(trim(p_code))
  LIMIT 1;

  IF v_referrer_id IS NULL THEN
    RAISE EXCEPTION 'Code parrainage invalide.';
  END IF;

  IF v_referrer_id = auth.uid() THEN
    RAISE EXCEPTION 'Vous ne pouvez pas utiliser votre propre code.';
  END IF;

  UPDATE profiles
  SET referred_by = v_referrer_id,
      referral_intro_eligible = true,
      updated_at = NOW()
  WHERE id = auth.uid()
    AND referred_by IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Parrainage déjà enregistré.';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.grant_referrer_free_month(p_referrer_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_base timestamptz;
BEGIN
  SELECT GREATEST(COALESCE(referral_premium_until, NOW()), NOW())
  INTO v_base
  FROM profiles
  WHERE id = p_referrer_id;

  UPDATE profiles
  SET referral_premium_until = v_base + INTERVAL '30 days',
      updated_at = NOW()
  WHERE id = p_referrer_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.grant_referrer_free_month(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.complete_exchange_side_effects()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_referrer_id uuid;
  v_completed_count integer;
  v_referral_rows integer;
BEGIN
  IF NEW.status = 'completed'
     AND (OLD.status IS NULL OR OLD.status IS DISTINCT FROM 'completed') THEN

    INSERT INTO point_events (user_id, type, points, reference_id)
    SELECT NEW.recipient_id, 'exchange_received', 600, NEW.id
    WHERE NOT EXISTS (
      SELECT 1 FROM point_events pe
      WHERE pe.reference_id = NEW.id
        AND pe.type = 'exchange_received'
        AND pe.user_id = NEW.recipient_id
    );

    UPDATE profiles
    SET has_active_exchange = false,
        exchanges_this_month = exchanges_this_month + 1,
        updated_at = NOW()
    WHERE id IN (NEW.initiator_id, NEW.recipient_id);

    FOREACH v_user_id IN ARRAY ARRAY[NEW.initiator_id, NEW.recipient_id]
    LOOP
      SELECT referred_by INTO v_referrer_id
      FROM profiles
      WHERE id = v_user_id;

      IF v_referrer_id IS NULL THEN
        CONTINUE;
      END IF;

      SELECT count(*)::integer INTO v_completed_count
      FROM exchanges e
      WHERE e.status = 'completed'
        AND (e.initiator_id = v_user_id OR e.recipient_id = v_user_id);

      IF v_completed_count <> 1 THEN
        CONTINUE;
      END IF;

      INSERT INTO point_events (user_id, type, points, reference_id)
      SELECT v_referrer_id, 'referral_success', 1000, v_user_id
      WHERE NOT EXISTS (
        SELECT 1 FROM point_events pe
        WHERE pe.type = 'referral_success'
          AND pe.reference_id = v_user_id
      );

      GET DIAGNOSTICS v_referral_rows = ROW_COUNT;

      IF v_referral_rows > 0 THEN
        PERFORM public.grant_referrer_free_month(v_referrer_id);
      END IF;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$;


-- ===============================================================
-- 045_fix_listing_description_and_points.sql
-- ===============================================================

-- Description annonce optionnelle (0–2000) + points échange/don à 100

ALTER TABLE listings DROP CONSTRAINT IF EXISTS listings_description_check;

ALTER TABLE listings
  ADD CONSTRAINT listings_description_check
  CHECK (char_length(description) BETWEEN 0 AND 2000);

CREATE OR REPLACE FUNCTION public.complete_exchange_side_effects()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_referrer_id uuid;
  v_completed_count integer;
  v_referral_rows integer;
BEGIN
  IF NEW.status = 'completed'
     AND (OLD.status IS NULL OR OLD.status IS DISTINCT FROM 'completed') THEN

    INSERT INTO point_events (user_id, type, points, reference_id)
    SELECT NEW.recipient_id, 'exchange_received', 100, NEW.id
    WHERE NOT EXISTS (
      SELECT 1 FROM point_events pe
      WHERE pe.reference_id = NEW.id
        AND pe.type = 'exchange_received'
        AND pe.user_id = NEW.recipient_id
    );

    UPDATE profiles
    SET has_active_exchange = false,
        exchanges_this_month = exchanges_this_month + 1,
        updated_at = NOW()
    WHERE id IN (NEW.initiator_id, NEW.recipient_id);

    FOREACH v_user_id IN ARRAY ARRAY[NEW.initiator_id, NEW.recipient_id]
    LOOP
      SELECT referred_by INTO v_referrer_id
      FROM profiles
      WHERE id = v_user_id;

      IF v_referrer_id IS NULL THEN
        CONTINUE;
      END IF;

      SELECT count(*)::integer INTO v_completed_count
      FROM exchanges e
      WHERE e.status = 'completed'
        AND (e.initiator_id = v_user_id OR e.recipient_id = v_user_id);

      IF v_completed_count <> 1 THEN
        CONTINUE;
      END IF;

      INSERT INTO point_events (user_id, type, points, reference_id)
      SELECT v_referrer_id, 'referral_success', 1000, v_user_id
      WHERE NOT EXISTS (
        SELECT 1 FROM point_events pe
        WHERE pe.type = 'referral_success'
          AND pe.reference_id = v_user_id
      );

      GET DIAGNOSTICS v_referral_rows = ROW_COUNT;

      IF v_referral_rows > 0 THEN
        PERFORM public.grant_referrer_free_month(v_referrer_id);
      END IF;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_exchange_events()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  initiator_name TEXT;
  recipient_name TEXT;
BEGIN
  SELECT display_name INTO initiator_name FROM profiles WHERE id = NEW.initiator_id;
  SELECT display_name INTO recipient_name FROM profiles WHERE id = NEW.recipient_id;

  IF TG_OP = 'INSERT' AND NEW.status = 'requested' THEN
    PERFORM insert_notification(
      NEW.recipient_id,
      'Nouvelle demande d''échange',
      COALESCE(initiator_name, 'Un parent') || ' souhaite échanger avec vous.',
      jsonb_build_object('type', 'exchange_requested', 'exchangeId', NEW.id)
    );
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.status IS DISTINCT FROM NEW.status THEN
      CASE NEW.status
        WHEN 'accepted' THEN
          PERFORM insert_notification(
            NEW.initiator_id,
            'Demande acceptée',
            COALESCE(recipient_name, 'Le destinataire') || ' a accepté votre demande.',
            jsonb_build_object('type', 'exchange_accepted', 'exchangeId', NEW.id)
          );
        WHEN 'awaiting_shipment' THEN
          PERFORM insert_notification(
            NEW.initiator_id,
            'Expédition sous 72h',
            'Validez l''envoi de votre colis avant la deadline.',
            jsonb_build_object('type', 'exchange_awaiting_shipment', 'exchangeId', NEW.id)
          );
          PERFORM insert_notification(
            NEW.recipient_id,
            'Expédition sous 72h',
            'Validez l''envoi de votre colis avant la deadline.',
            jsonb_build_object('type', 'exchange_awaiting_shipment', 'exchangeId', NEW.id)
          );
        WHEN 'shipped' THEN
          PERFORM insert_notification(
            NEW.recipient_id,
            'Colis expédié',
            'Confirmez la réception dès réception du colis (+100 pts).',
            jsonb_build_object('type', 'exchange_shipped', 'exchangeId', NEW.id)
          );
        WHEN 'completed' THEN
          PERFORM insert_notification(
            NEW.recipient_id,
            'Échange terminé',
            'Réception confirmée — +100 pts crédités !',
            jsonb_build_object('type', 'exchange_completed', 'exchangeId', NEW.id)
          );
        WHEN 'cancelled' THEN
          IF NEW.cancellation_reason = 'superseded_by_acceptance' THEN
            PERFORM insert_notification(
              NEW.recipient_id,
              'Demande annulée',
              'Une autre personne a accepté l''échange pour ce jouet.',
              jsonb_build_object('type', 'exchange_cancelled', 'exchangeId', NEW.id)
            );
          ELSE
            PERFORM insert_notification(
              NEW.initiator_id,
              'Échange annulé',
              'L''échange a été annulé.',
              jsonb_build_object('type', 'exchange_cancelled', 'exchangeId', NEW.id)
            );
            PERFORM insert_notification(
              NEW.recipient_id,
              'Échange annulé',
              'L''échange a été annulé.',
              jsonb_build_object('type', 'exchange_cancelled', 'exchangeId', NEW.id)
            );
          END IF;
        ELSE
          NULL;
      END CASE;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;


-- ===============================================================
-- 057_fix_exchange_and_referral_points.sql
-- ===============================================================

-- Points échange : 100 pts par participant + trigger garanti + backfill + parrainage protégé

CREATE OR REPLACE FUNCTION public.complete_exchange_side_effects()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_referrer_id uuid;
  v_completed_count integer;
  v_referral_rows integer;
BEGIN
  IF NEW.status = 'completed'
     AND (OLD.status IS NULL OR OLD.status IS DISTINCT FROM 'completed') THEN

    INSERT INTO point_events (user_id, type, points, reference_id)
    SELECT NEW.initiator_id, 'exchange_received', 100, NEW.id
    WHERE NOT EXISTS (
      SELECT 1 FROM point_events pe
      WHERE pe.reference_id = NEW.id
        AND pe.type = 'exchange_received'
        AND pe.user_id = NEW.initiator_id
    );

    INSERT INTO point_events (user_id, type, points, reference_id)
    SELECT NEW.recipient_id, 'exchange_received', 100, NEW.id
    WHERE NOT EXISTS (
      SELECT 1 FROM point_events pe
      WHERE pe.reference_id = NEW.id
        AND pe.type = 'exchange_received'
        AND pe.user_id = NEW.recipient_id
    );

    UPDATE profiles
    SET has_active_exchange = false,
        exchanges_this_month = exchanges_this_month + 1,
        updated_at = NOW()
    WHERE id IN (NEW.initiator_id, NEW.recipient_id);

    FOREACH v_user_id IN ARRAY ARRAY[NEW.initiator_id, NEW.recipient_id]
    LOOP
      SELECT referred_by INTO v_referrer_id
      FROM profiles
      WHERE id = v_user_id;

      IF v_referrer_id IS NULL THEN
        CONTINUE;
      END IF;

      SELECT count(*)::integer INTO v_completed_count
      FROM exchanges e
      WHERE e.status = 'completed'
        AND (e.initiator_id = v_user_id OR e.recipient_id = v_user_id);

      IF v_completed_count <> 1 THEN
        CONTINUE;
      END IF;

      INSERT INTO point_events (user_id, type, points, reference_id)
      SELECT v_referrer_id, 'referral_success', 1000, v_user_id
      WHERE NOT EXISTS (
        SELECT 1 FROM point_events pe
        WHERE pe.type = 'referral_success'
          AND pe.reference_id = v_user_id
      );

      GET DIAGNOSTICS v_referral_rows = ROW_COUNT;

      IF v_referral_rows > 0 THEN
        BEGIN
          PERFORM public.grant_referrer_free_month(v_referrer_id);
        EXCEPTION
          WHEN OTHERS THEN
            RAISE WARNING 'grant_referrer_free_month failed for %: %', v_referrer_id, SQLERRM;
        END;
      END IF;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_exchange_completed ON exchanges;
CREATE TRIGGER on_exchange_completed
  AFTER UPDATE OF status ON exchanges
  FOR EACH ROW EXECUTE FUNCTION public.complete_exchange_side_effects();

-- Notifications : conserver la logique 053, notifier les deux participants à la complétion
CREATE OR REPLACE FUNCTION public.notify_exchange_events()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  initiator_name TEXT;
  recipient_name TEXT;
  request_title TEXT;
  request_body TEXT;
BEGIN
  SELECT display_name INTO initiator_name FROM profiles WHERE id = NEW.initiator_id;
  SELECT display_name INTO recipient_name FROM profiles WHERE id = NEW.recipient_id;

  IF TG_OP = 'INSERT' AND NEW.status = 'requested' THEN
    IF NEW.type = 'don' THEN
      request_title := 'Nouvelle demande de don';
      request_body := COALESCE(initiator_name, 'Un parent') || ' souhaite recevoir votre don.';
    ELSE
      request_title := 'Nouvelle demande d''échange';
      request_body := COALESCE(initiator_name, 'Un parent') || ' souhaite échanger avec vous.';
    END IF;

    PERFORM insert_notification(
      NEW.recipient_id,
      request_title,
      request_body,
      jsonb_build_object('type', 'exchange_requested', 'exchangeId', NEW.id)
    );
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.status IS DISTINCT FROM NEW.status THEN
      CASE NEW.status
        WHEN 'accepted' THEN
          PERFORM insert_notification(
            NEW.initiator_id,
            'Demande acceptée',
            COALESCE(recipient_name, 'Le destinataire') || ' a accepté votre demande.',
            jsonb_build_object('type', 'exchange_accepted', 'exchangeId', NEW.id)
          );
        WHEN 'awaiting_shipment' THEN
          PERFORM insert_notification(
            NEW.initiator_id,
            'Expédition sous 72h',
            'Validez l''envoi de votre colis avant la deadline.',
            jsonb_build_object('type', 'exchange_awaiting_shipment', 'exchangeId', NEW.id)
          );
          PERFORM insert_notification(
            NEW.recipient_id,
            'Expédition sous 72h',
            'Validez l''envoi de votre colis avant la deadline.',
            jsonb_build_object('type', 'exchange_awaiting_shipment', 'exchangeId', NEW.id)
          );
        WHEN 'shipped' THEN
          PERFORM insert_notification(
            NEW.recipient_id,
            'Colis expédié',
            'Confirmez la réception dès réception du colis (+100 pts).',
            jsonb_build_object('type', 'exchange_shipped', 'exchangeId', NEW.id)
          );
        WHEN 'completed' THEN
          PERFORM insert_notification(
            NEW.initiator_id,
            'Échange terminé',
            'Réception confirmée — +100 pts crédités !',
            jsonb_build_object('type', 'exchange_completed', 'exchangeId', NEW.id)
          );
          PERFORM insert_notification(
            NEW.recipient_id,
            'Échange terminé',
            'Réception confirmée — +100 pts crédités !',
            jsonb_build_object('type', 'exchange_completed', 'exchangeId', NEW.id)
          );
        WHEN 'cancelled' THEN
          IF NEW.cancellation_reason = 'superseded_by_acceptance' THEN
            PERFORM insert_notification(
              NEW.recipient_id,
              'Demande annulée',
              'Une autre personne a accepté l''échange pour ce jouet.',
              jsonb_build_object('type', 'exchange_cancelled', 'exchangeId', NEW.id)
            );
          ELSE
            PERFORM insert_notification(
              NEW.initiator_id,
              'Échange annulé',
              'L''échange a été annulé.',
              jsonb_build_object('type', 'exchange_cancelled', 'exchangeId', NEW.id)
            );
            PERFORM insert_notification(
              NEW.recipient_id,
              'Échange annulé',
              'L''échange a été annulé.',
              jsonb_build_object('type', 'exchange_cancelled', 'exchangeId', NEW.id)
            );
          END IF;
        ELSE
          NULL;
      END CASE;
    END IF;

    IF NEW.status = 'accepted' THEN
      IF OLD.initiator_confirmed_at IS NULL AND NEW.initiator_confirmed_at IS NOT NULL
         AND NEW.recipient_confirmed_at IS NULL THEN
        PERFORM insert_notification(
          NEW.recipient_id,
          'Validation en attente',
          COALESCE(initiator_name, 'Votre correspondant') || ' a validé — à votre tour !',
          jsonb_build_object('type', 'exchange_validation_pending', 'exchangeId', NEW.id)
        );
      END IF;
      IF OLD.recipient_confirmed_at IS NULL AND NEW.recipient_confirmed_at IS NOT NULL
         AND NEW.initiator_confirmed_at IS NULL THEN
        PERFORM insert_notification(
          NEW.initiator_id,
          'Validation en attente',
          COALESCE(recipient_name, 'Votre correspondant') || ' a validé — à votre tour !',
          jsonb_build_object('type', 'exchange_validation_pending', 'exchangeId', NEW.id)
        );
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Backfill : points échange manquants (100 pts par participant)
INSERT INTO point_events (user_id, type, points, reference_id)
SELECT e.initiator_id, 'exchange_received', 100, e.id
FROM exchanges e
WHERE e.status = 'completed'
  AND NOT EXISTS (
    SELECT 1 FROM point_events pe
    WHERE pe.reference_id = e.id
      AND pe.type = 'exchange_received'
      AND pe.user_id = e.initiator_id
  );

INSERT INTO point_events (user_id, type, points, reference_id)
SELECT e.recipient_id, 'exchange_received', 100, e.id
FROM exchanges e
WHERE e.status = 'completed'
  AND NOT EXISTS (
    SELECT 1 FROM point_events pe
    WHERE pe.reference_id = e.id
      AND pe.type = 'exchange_received'
      AND pe.user_id = e.recipient_id
  );

-- Backfill : parrainage manqué (1er échange complété du filleul)
INSERT INTO point_events (user_id, type, points, reference_id)
SELECT p.referred_by, 'referral_success', 1000, p.id
FROM profiles p
WHERE p.referred_by IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM exchanges e
    WHERE e.status = 'completed'
      AND (e.initiator_id = p.id OR e.recipient_id = p.id)
  )
  AND NOT EXISTS (
    SELECT 1 FROM point_events pe
    WHERE pe.type = 'referral_success'
      AND pe.reference_id = p.id
  );


-- ===============================================================
-- 058_listing_exchanged_on_complete.sql
-- ===============================================================

-- Loopi — masquer les annonces après échange/don terminé (+ réservation dons + restauration annulation)

-- ─── Complétion : annonces → exchanged ───────────────────────────────────────

CREATE OR REPLACE FUNCTION public.complete_exchange_side_effects()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_referrer_id uuid;
  v_completed_count integer;
  v_referral_rows integer;
BEGIN
  IF NEW.status = 'completed'
     AND (OLD.status IS NULL OR OLD.status IS DISTINCT FROM 'completed') THEN

    UPDATE listings
    SET status = 'exchanged', updated_at = NOW()
    WHERE status IN ('published', 'reserved')
      AND (
        id = NEW.initiator_listing_id
        OR id = NEW.recipient_listing_id
        OR (
          NEW.bundle_listing_ids IS NOT NULL
          AND id = ANY(NEW.bundle_listing_ids)
        )
      );

    INSERT INTO point_events (user_id, type, points, reference_id)
    SELECT NEW.initiator_id, 'exchange_received', 100, NEW.id
    WHERE NOT EXISTS (
      SELECT 1 FROM point_events pe
      WHERE pe.reference_id = NEW.id
        AND pe.type = 'exchange_received'
        AND pe.user_id = NEW.initiator_id
    );

    INSERT INTO point_events (user_id, type, points, reference_id)
    SELECT NEW.recipient_id, 'exchange_received', 100, NEW.id
    WHERE NOT EXISTS (
      SELECT 1 FROM point_events pe
      WHERE pe.reference_id = NEW.id
        AND pe.type = 'exchange_received'
        AND pe.user_id = NEW.recipient_id
    );

    UPDATE profiles
    SET has_active_exchange = false,
        exchanges_this_month = exchanges_this_month + 1,
        updated_at = NOW()
    WHERE id IN (NEW.initiator_id, NEW.recipient_id);

    FOREACH v_user_id IN ARRAY ARRAY[NEW.initiator_id, NEW.recipient_id]
    LOOP
      SELECT referred_by INTO v_referrer_id
      FROM profiles
      WHERE id = v_user_id;

      IF v_referrer_id IS NULL THEN
        CONTINUE;
      END IF;

      SELECT count(*)::integer INTO v_completed_count
      FROM exchanges e
      WHERE e.status = 'completed'
        AND (e.initiator_id = v_user_id OR e.recipient_id = v_user_id);

      IF v_completed_count <> 1 THEN
        CONTINUE;
      END IF;

      INSERT INTO point_events (user_id, type, points, reference_id)
      SELECT v_referrer_id, 'referral_success', 1000, v_user_id
      WHERE NOT EXISTS (
        SELECT 1 FROM point_events pe
        WHERE pe.type = 'referral_success'
          AND pe.reference_id = v_user_id
      );

      GET DIAGNOSTICS v_referral_rows = ROW_COUNT;

      IF v_referral_rows > 0 THEN
        BEGIN
          PERFORM public.grant_referrer_free_month(v_referrer_id);
        EXCEPTION
          WHEN OTHERS THEN
            RAISE WARNING 'grant_referrer_free_month failed for %: %', v_referrer_id, SQLERRM;
        END;
      END IF;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_exchange_completed ON exchanges;
CREATE TRIGGER on_exchange_completed
  AFTER UPDATE OF status ON exchanges
  FOR EACH ROW EXECUTE FUNCTION public.complete_exchange_side_effects();

-- ─── Acceptation / don direct : annonces → reserved ──────────────────────────

CREATE OR REPLACE FUNCTION public.on_exchange_accepted_side_effects()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (
       NEW.status = 'accepted'
       AND (OLD.status IS NULL OR OLD.status = 'requested')
     )
     OR (
       NEW.status = 'awaiting_shipment'
       AND OLD.status = 'requested'
     ) THEN

    UPDATE exchanges
    SET status = 'cancelled',
        cancelled_at = NOW(),
        cancellation_reason = 'superseded_by_acceptance',
        updated_at = NOW()
    WHERE id <> NEW.id
      AND status = 'requested'
      AND (
        (NEW.initiator_listing_id IS NOT NULL AND initiator_listing_id = NEW.initiator_listing_id)
        OR (NEW.recipient_listing_id IS NOT NULL AND recipient_listing_id = NEW.recipient_listing_id)
      );

    IF NEW.initiator_listing_id IS NOT NULL THEN
      UPDATE listings
      SET status = 'reserved', updated_at = NOW()
      WHERE id = NEW.initiator_listing_id
        AND status = 'published';
    END IF;

    IF NEW.recipient_listing_id IS NOT NULL THEN
      UPDATE listings
      SET status = 'reserved', updated_at = NOW()
      WHERE id = NEW.recipient_listing_id
        AND status = 'published';
    END IF;

    IF NEW.bundle_listing_ids IS NOT NULL THEN
      UPDATE listings
      SET status = 'reserved', updated_at = NOW()
      WHERE id = ANY(NEW.bundle_listing_ids)
        AND status = 'published';
    END IF;

    UPDATE profiles
    SET has_active_exchange = true, updated_at = NOW()
    WHERE id IN (NEW.initiator_id, NEW.recipient_id);
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_exchange_accepted ON exchanges;
CREATE TRIGGER on_exchange_accepted
  AFTER UPDATE OF status ON exchanges
  FOR EACH ROW EXECUTE FUNCTION public.on_exchange_accepted_side_effects();

-- ─── Annulation pré-complétion : reserved → published ────────────────────────

CREATE OR REPLACE FUNCTION public.on_exchange_cancelled_side_effects()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_listing_id uuid;
  v_listing_ids uuid[];
BEGIN
  IF NEW.status = 'cancelled'
     AND (OLD.status IS NULL OR OLD.status IS DISTINCT FROM 'cancelled')
     AND OLD.status IS DISTINCT FROM 'completed'
     AND NEW.cancellation_reason IS DISTINCT FROM 'superseded_by_acceptance' THEN

    v_listing_ids := ARRAY[]::uuid[];

    IF NEW.initiator_listing_id IS NOT NULL THEN
      v_listing_ids := v_listing_ids || NEW.initiator_listing_id;
    END IF;

    IF NEW.recipient_listing_id IS NOT NULL THEN
      v_listing_ids := v_listing_ids || NEW.recipient_listing_id;
    END IF;

    IF NEW.bundle_listing_ids IS NOT NULL THEN
      v_listing_ids := v_listing_ids || NEW.bundle_listing_ids;
    END IF;

    FOR v_listing_id IN SELECT DISTINCT unnest(v_listing_ids)
    LOOP
      UPDATE listings
      SET status = 'published', updated_at = NOW()
      WHERE id = v_listing_id
        AND status = 'reserved'
        AND NOT EXISTS (
          SELECT 1 FROM exchanges e
          WHERE e.id <> NEW.id
            AND e.status IN (
              'accepted', 'mutually_validated', 'awaiting_shipment',
              'shipped', 'received'
            )
            AND (
              e.initiator_listing_id = v_listing_id
              OR e.recipient_listing_id = v_listing_id
              OR (
                e.bundle_listing_ids IS NOT NULL
                AND v_listing_id = ANY(e.bundle_listing_ids)
              )
            )
        );
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_exchange_cancelled ON exchanges;
CREATE TRIGGER on_exchange_cancelled
  AFTER UPDATE OF status ON exchanges
  FOR EACH ROW EXECUTE FUNCTION public.on_exchange_cancelled_side_effects();

-- ─── Backfill : annonces déjà échangées/données ──────────────────────────────

UPDATE listings l
SET status = 'exchanged', updated_at = NOW()
FROM exchanges e
WHERE l.status IN ('published', 'reserved')
  AND e.status = 'completed'
  AND (
    l.id = e.initiator_listing_id
    OR l.id = e.recipient_listing_id
    OR (
      e.bundle_listing_ids IS NOT NULL
      AND l.id = ANY(e.bundle_listing_ids)
    )
  );


-- ══════════════════════════════════════════════════════════════════════════════
-- 059_listing_alerts_and_bundles.sql
-- ══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS listing_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  query_text TEXT NOT NULL CHECK (char_length(query_text) BETWEEN 2 AND 120),
  normalized_query TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, normalized_query)
);

CREATE INDEX IF NOT EXISTS idx_listing_alerts_user ON listing_alerts(user_id);
CREATE INDEX IF NOT EXISTS idx_listing_alerts_active ON listing_alerts(is_active) WHERE is_active = true;

ALTER TABLE listing_alerts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "listing_alerts_select_own" ON listing_alerts;
CREATE POLICY "listing_alerts_select_own"
  ON listing_alerts FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "listing_alerts_insert_own" ON listing_alerts;
CREATE POLICY "listing_alerts_insert_own"
  ON listing_alerts FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "listing_alerts_update_own" ON listing_alerts;
CREATE POLICY "listing_alerts_update_own"
  ON listing_alerts FOR UPDATE
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "listing_alerts_delete_own" ON listing_alerts;
CREATE POLICY "listing_alerts_delete_own"
  ON listing_alerts FOR DELETE
  USING (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON listing_alerts TO authenticated;

CREATE OR REPLACE FUNCTION public.notify_listing_alert_matches()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  alert_row RECORD;
  listing_title TEXT;
BEGIN
  IF NEW.status IS DISTINCT FROM 'published' THEN
    RETURN NEW;
  END IF;

  listing_title := NEW.title;

  FOR alert_row IN
    SELECT la.user_id, la.query_text
    FROM listing_alerts la
    WHERE la.is_active = true
      AND la.user_id <> NEW.owner_id
      AND (
        lower(NEW.title) LIKE '%' || lower(la.normalized_query) || '%'
        OR lower(COALESCE(NEW.description, '')) LIKE '%' || lower(la.normalized_query) || '%'
      )
  LOOP
    PERFORM insert_notification(
      alert_row.user_id,
      'Alerte jouet 🔔',
      'Nouveau jouet pour « ' || alert_row.query_text || ' » : ' || listing_title,
      jsonb_build_object(
        'type', 'listing_alert_match',
        'listingId', NEW.id,
        'query', alert_row.query_text
      )
    );
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_listing_alert_match ON listings;
CREATE TRIGGER trg_listing_alert_match
  AFTER INSERT OR UPDATE OF status, title, description ON listings
  FOR EACH ROW
  WHEN (NEW.status = 'published')
  EXECUTE FUNCTION public.notify_listing_alert_matches();

ALTER TABLE exchanges
  ADD COLUMN IF NOT EXISTS bundle_item_count SMALLINT NOT NULL DEFAULT 1
    CHECK (bundle_item_count BETWEEN 1 AND 3),
  ADD COLUMN IF NOT EXISTS bundle_listing_ids UUID[] DEFAULT '{}'::uuid[];
