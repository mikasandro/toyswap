-- Une seule adresse par défaut par utilisateur
CREATE UNIQUE INDEX IF NOT EXISTS shipping_addresses_one_default_per_user_idx
  ON shipping_addresses (user_id)
  WHERE is_default = true;
