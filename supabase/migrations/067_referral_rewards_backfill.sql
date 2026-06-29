-- Rattrapage parrainage : bonus manquants pour filleuls/parrains existants (sans notifications)

-- 1) +1 don reçu à l'inscription (filleuls déjà parrainés)
WITH signup_missing AS (
  SELECT p.id AS user_id, p.id AS referee_id
  FROM profiles p
  WHERE p.referred_by IS NOT NULL
    AND NOT EXISTS (
      SELECT 1
      FROM referral_reward_grants g
      WHERE g.user_id = p.id
        AND g.reward_type = 'signup_referee'
        AND g.referee_id = p.id
    )
),
signup_inserted AS (
  INSERT INTO referral_reward_grants (user_id, referee_id, reward_type, bonus_slots)
  SELECT user_id, referee_id, 'signup_referee', 1
  FROM signup_missing
  RETURNING user_id
)
UPDATE profiles p
SET referral_bonus_received_slots = referral_bonus_received_slots + 1,
    updated_at = NOW()
WHERE p.id IN (SELECT user_id FROM signup_inserted);

-- 2) +2 dons reçus au 1er don (filleul ayant déjà reçu au moins un don)
WITH first_don_referees AS (
  SELECT p.id AS referee_id, p.referred_by AS referrer_id
  FROM profiles p
  WHERE p.referred_by IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM exchanges e
      WHERE e.initiator_id = p.id
        AND e.type = 'don'
        AND e.status = 'completed'
    )
),
referee_missing AS (
  SELECT r.referee_id AS user_id, r.referee_id
  FROM first_don_referees r
  WHERE NOT EXISTS (
    SELECT 1
    FROM referral_reward_grants g
    WHERE g.user_id = r.referee_id
      AND g.reward_type = 'first_donation_referee'
      AND g.referee_id = r.referee_id
  )
),
referrer_missing AS (
  SELECT r.referrer_id AS user_id, r.referee_id
  FROM first_don_referees r
  WHERE NOT EXISTS (
    SELECT 1
    FROM referral_reward_grants g
    WHERE g.user_id = r.referrer_id
      AND g.reward_type = 'first_donation_referrer'
      AND g.referee_id = r.referee_id
  )
),
referee_inserted AS (
  INSERT INTO referral_reward_grants (user_id, referee_id, reward_type, bonus_slots)
  SELECT user_id, referee_id, 'first_donation_referee', 2
  FROM referee_missing
  RETURNING user_id
),
referrer_inserted AS (
  INSERT INTO referral_reward_grants (user_id, referee_id, reward_type, bonus_slots)
  SELECT user_id, referee_id, 'first_donation_referrer', 2
  FROM referrer_missing
  RETURNING user_id
)
UPDATE profiles p
SET referral_bonus_received_slots = referral_bonus_received_slots + 2,
    updated_at = NOW()
WHERE p.id IN (SELECT user_id FROM referee_inserted)
   OR p.id IN (SELECT user_id FROM referrer_inserted);

-- 3) 1 mois Premium parrain si filleul déjà abonné (silencieux, sans double attribution ancien système)
DO $$
DECLARE
  r RECORD;
  v_referrer_id UUID;
  v_grant_id UUID;
BEGIN
  FOR r IN
    SELECT p.id AS referee_id, p.referred_by AS referrer_id
    FROM profiles p
    WHERE p.referred_by IS NOT NULL
      AND p.subscription_status IN ('active', 'trialing')
      AND NOT EXISTS (
        SELECT 1
        FROM referral_reward_grants g
        WHERE g.user_id = p.referred_by
          AND g.reward_type = 'referee_premium_referrer'
          AND g.referee_id = p.id
      )
      AND NOT EXISTS (
        SELECT 1
        FROM point_events pe
        WHERE pe.user_id = p.referred_by
          AND pe.reference_id = p.id
          AND pe.type = 'referral_success'
      )
  LOOP
    INSERT INTO referral_reward_grants (user_id, referee_id, reward_type, bonus_slots)
    VALUES (r.referrer_id, r.referee_id, 'referee_premium_referrer', 0)
    ON CONFLICT (user_id, reward_type, referee_id) DO NOTHING
    RETURNING id INTO v_grant_id;

    IF v_grant_id IS NOT NULL THEN
      PERFORM public.grant_referrer_free_month(r.referrer_id);
    END IF;
  END LOOP;
END;
$$;
