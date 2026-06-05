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
