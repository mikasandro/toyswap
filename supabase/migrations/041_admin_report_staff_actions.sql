-- Loopi — notifications admin sur signalement + message staff via Supabase

CREATE OR REPLACE FUNCTION public.notify_staff_of_report()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  staff_row RECORD;
  listing_title TEXT;
  notif_body TEXT;
  notif_data JSONB;
BEGIN
  IF NEW.target_type = 'listing' THEN
    SELECT title INTO listing_title FROM listings WHERE id = NEW.target_id;
  END IF;

  notif_body := CASE
    WHEN listing_title IS NOT NULL THEN NEW.reason || ' — ' || listing_title
    ELSE NEW.reason || ' — annonce signalée'
  END;

  notif_data := jsonb_build_object(
    'type', 'listing_report',
    'reportId', NEW.id::text,
    'listingId', NEW.target_id::text
  );

  FOR staff_row IN
    SELECT id FROM profiles WHERE role IN ('admin', 'moderator')
  LOOP
    PERFORM insert_notification(
      staff_row.id,
      'Nouveau signalement',
      notif_body,
      notif_data
    );
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_report_notify_staff ON reports;
CREATE TRIGGER trg_report_notify_staff
  AFTER INSERT ON reports
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_staff_of_report();

CREATE OR REPLACE FUNCTION public.staff_send_user_message(
  p_target_user_id UUID,
  p_title TEXT,
  p_body TEXT,
  p_report_id UUID DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_staff() THEN
    RAISE EXCEPTION 'Accès réservé à l''équipe Loopi.';
  END IF;

  IF p_target_user_id IS NULL
     OR char_length(trim(p_title)) < 1
     OR char_length(trim(p_body)) < 1 THEN
    RAISE EXCEPTION 'Paramètres manquants.';
  END IF;

  PERFORM insert_notification(
    p_target_user_id,
    trim(p_title),
    trim(p_body),
    jsonb_build_object('type', 'admin_message')
      || CASE
        WHEN p_report_id IS NOT NULL THEN jsonb_build_object('reportId', p_report_id::text)
        ELSE '{}'::jsonb
      END
  );

  IF p_report_id IS NOT NULL THEN
    UPDATE reports
    SET status = 'reviewed',
        reviewed_by = auth.uid(),
        reviewed_at = NOW()
    WHERE id = p_report_id;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.staff_send_user_message(UUID, TEXT, TEXT, UUID) TO authenticated;
