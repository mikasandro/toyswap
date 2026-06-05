-- TOYSWAP — Policies abonnements Stripe

ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "subscriptions_select_own"
  ON subscriptions FOR SELECT
  USING (auth.uid() = user_id);

-- subscription_status sur profiles : mis à jour uniquement via Edge Functions (service role)
