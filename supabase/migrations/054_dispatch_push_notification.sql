-- Pointe le trigger push vers dispatch-push-notification (payload webhook)

CREATE OR REPLACE FUNCTION public.queue_notification_push(
  p_user_id UUID,
  p_title TEXT,
  p_body TEXT,
  p_data JSONB,
  p_notification_id UUID DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_url TEXT := 'https://dfmhntsehnocdzdjrmew.supabase.co/functions/v1/dispatch-push-notification';
  v_anon TEXT := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRmbWhudHNlaG5vY2R6ZGpybWV3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk5NTg3MDcsImV4cCI6MjA5NTUzNDcwN30.BsjTuZvIBpG_-ARfLNz3D_0UW2bPNm9iDor6RvDO0z4';
BEGIN
  PERFORM net.http_post(
    url := v_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_anon
    ),
    body := jsonb_build_object(
      'userId', p_user_id,
      'title', p_title,
      'body', p_body,
      'data', COALESCE(p_data, '{}'::jsonb),
      'notificationId', p_notification_id
    )
  );
EXCEPTION
  WHEN OTHERS THEN
    NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.on_notification_insert_push()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM queue_notification_push(NEW.user_id, NEW.title, NEW.body, NEW.data, NEW.id);
  RETURN NEW;
END;
$$;
