-- Modèle économique Loopi Plus : 5 échanges/mois (abonnés), notifications à jour

CREATE OR REPLACE FUNCTION public.notify_free_exchange_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.exchanges_this_month >= 5
     AND (OLD.exchanges_this_month IS NULL OR OLD.exchanges_this_month < 5)
     AND NEW.subscription_status IN ('active', 'trialing') THEN
    PERFORM insert_notification(
      NEW.id,
      'Quota mensuel atteint',
      'Vous avez utilisé vos 5 échanges ce mois. Renouvellement le 1er du mois.',
      jsonb_build_object('type', 'monthly_exchange_limit_reached')
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_free_donation_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.donations_received_count >= 5
     AND (OLD.donations_received_count IS NULL OR OLD.donations_received_count < 5)
     AND NEW.subscription_status NOT IN ('active', 'trialing') THEN
    PERFORM insert_notification(
      NEW.id,
      'Passez à Loopi Plus',
      'Abonnez-vous pour demander jusqu''à 5 dons par mois.',
      jsonb_build_object('type', 'subscription_upsell')
    );
  END IF;
  RETURN NEW;
END;
$$;

ALTER TABLE subscriptions ALTER COLUMN price_eur SET DEFAULT 2.99;
