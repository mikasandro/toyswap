-- Loopi — permettre à l'utilisateur de supprimer ses notifications in-app

CREATE POLICY "notifications_delete_own"
  ON notifications FOR DELETE
  USING (auth.uid() = user_id);
