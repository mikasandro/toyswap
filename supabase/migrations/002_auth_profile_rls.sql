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
