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
