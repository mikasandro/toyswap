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

