/**
 * Test E2E quota 3.7 : limite 3/mois, reset mensuel, sanctions 3 strikes
 */
import pg from "pg";
import { readFileSync } from "fs";
import { resolve } from "path";

function loadEnvLocal() {
  try {
    const raw = readFileSync(resolve(process.cwd(), ".env.local"), "utf8");
    for (const line of raw.split("\n")) {
      const m = line.match(/^([^#=]+)=(.*)$/);
      if (!m) continue;
      const key = m[1].trim();
      const val = m[2].trim();
      if (!process.env[key]) process.env[key] = val;
    }
  } catch {
    /* optional */
  }
}

loadEnvLocal();

const FREE_EXCHANGES = 3;

const projectRef = process.env.SUPABASE_PROJECT_REF ?? "dfmhntsehnocdzdjrmew";
const client = new pg.Client({
  host: process.env.SUPABASE_DB_HOST ?? "aws-0-eu-west-1.pooler.supabase.com",
  port: Number(process.env.SUPABASE_DB_PORT ?? 5432),
  user: `postgres.${projectRef}`,
  password: process.env.SUPABASE_DB_PASSWORD,
  database: "postgres",
  ssl: { rejectUnauthorized: false },
});

function simulateCanInitiate(profile) {
  if (profile.suspended_until && new Date(profile.suspended_until) > new Date()) {
    return { allowed: false, reason: "suspended" };
  }
  if (!["active", "trialing"].includes(profile.subscription_status) && profile.exchanges_this_month >= FREE_EXCHANGES) {
    return { allowed: false, reason: "quota" };
  }
  if (profile.has_active_exchange) {
    return { allowed: false, reason: "active_exchange" };
  }
  return { allowed: true };
}

async function getProfile(id) {
  const { rows } = await client.query(
    `SELECT id, display_name, subscription_status, exchanges_this_month,
            exchanges_month_reset_at, failed_shipments_streak, suspended_until,
            has_active_exchange
     FROM profiles WHERE id = $1`,
    [id]
  );
  return rows[0];
}

async function main() {
  await client.connect();
  console.log("=== Test quota 3.7 Loopi ===\n");

  const fns = await client.query(`
    SELECT proname FROM pg_proc
    WHERE proname IN (
      'ensure_my_monthly_quota_reset',
      'reset_monthly_exchange_quotas',
      'penalize_failed_shipment',
      'process_exchange_shipment_deadlines'
    )
    ORDER BY proname
  `);
  const expectedFns = [
    "ensure_my_monthly_quota_reset",
    "penalize_failed_shipment",
    "process_exchange_shipment_deadlines",
    "reset_monthly_exchange_quotas",
  ];
  const found = fns.rows.map((r) => r.proname);
  for (const fn of expectedFns) {
    if (!found.includes(fn)) {
      throw new Error(`Migration 016 manquante : fonction ${fn} introuvable.`);
    }
  }
  console.log("✓ Fonctions migration 016 présentes");

  const cols = await client.query(`
    SELECT column_name FROM information_schema.columns
    WHERE table_name = 'profiles'
      AND column_name IN ('failed_shipments_streak', 'suspended_until', 'exchanges_month_reset_at')
  `);
  if (cols.rows.length < 3) {
    throw new Error("Colonnes quota/sanctions manquantes sur profiles.");
  }
  console.log("✓ Colonnes profiles OK");

  const { rows: users } = await client.query(
    `SELECT id, display_name FROM profiles ORDER BY created_at ASC LIMIT 1`
  );
  if (users.length === 0) throw new Error("Aucun profil.");
  const userId = users[0].id;
  const label = users[0].display_name ?? userId.slice(0, 8);

  const snapshot = await getProfile(userId);
  console.log(`\nProfil test : ${label}`);
  console.log(`  exchanges_this_month : ${snapshot.exchanges_this_month}`);
  console.log(`  failed_streak        : ${snapshot.failed_shipments_streak}`);
  console.log(`  suspended_until      : ${snapshot.suspended_until ?? "—"}`);

  let passed = 0;
  let failed = 0;

  function assert(name, ok) {
    if (ok) {
      console.log(`✓ ${name}`);
      passed++;
    } else {
      console.error(`✗ ${name}`);
      failed++;
    }
  }

  await client.query(
    `UPDATE profiles SET
       exchanges_this_month = $2,
       has_active_exchange = false,
       subscription_status = 'none',
       suspended_until = NULL,
       failed_shipments_streak = 0,
       updated_at = NOW()
     WHERE id = $1`,
    [userId, FREE_EXCHANGES - 1]
  );
  let p = await getProfile(userId);
  assert("Sous la limite (2/3) → échange autorisé", simulateCanInitiate(p).allowed);

  await client.query(
    `UPDATE profiles SET exchanges_this_month = $2 WHERE id = $1`,
    [userId, FREE_EXCHANGES]
  );
  p = await getProfile(userId);
  const atLimit = simulateCanInitiate(p);
  assert("À la limite (3/3) → échange refusé (quota)", !atLimit.allowed && atLimit.reason === "quota");

  await client.query(
    `UPDATE profiles SET subscription_status = 'active', exchanges_this_month = 5 WHERE id = $1`,
    [userId]
  );
  p = await getProfile(userId);
  assert("Abonné premium → échange autorisé malgré 5/mois", simulateCanInitiate(p).allowed);

  await client.query(
    `UPDATE profiles SET subscription_status = 'none', exchanges_this_month = 0 WHERE id = $1`,
    [userId]
  );

  await client.query(
    `UPDATE profiles SET exchanges_month_reset_at = NOW() - INTERVAL '1 day' WHERE id = $1`,
    [userId]
  );
  await client.query(
    `UPDATE profiles SET exchanges_this_month = 3 WHERE id = $1`,
    [userId]
  );
  const { rows: resetRpc } = await client.query("SELECT reset_monthly_exchange_quotas() AS n");
  p = await getProfile(userId);
  assert(
    "Reset mensuel cron → compteur remis à 0",
    p.exchanges_this_month === 0 && (resetRpc[0]?.n ?? 0) >= 1
  );

  await client.query(`SELECT penalize_failed_shipment($1)`, [userId]);
  p = await getProfile(userId);
  assert("1er envoi manqué → streak = 1", p.failed_shipments_streak === 1);

  await client.query(`SELECT penalize_failed_shipment($1)`, [userId]);
  await client.query(`SELECT penalize_failed_shipment($1)`, [userId]);
  p = await getProfile(userId);
  assert("3e envoi manqué → streak = 3 + suspension", p.failed_shipments_streak === 3);
  assert(
    "Compte suspendu 14 jours",
    p.suspended_until && new Date(p.suspended_until) > new Date()
  );
  assert("Échange bloqué si suspendu", !simulateCanInitiate(p).allowed);

  const { rows: notifs } = await client.query(
    `SELECT title, data FROM notifications
     WHERE user_id = $1
     ORDER BY created_at DESC LIMIT 5`,
    [userId]
  );
  const hasWarning = notifs.some((n) => n.data?.type === "shipment_warning");
  const hasSuspended = notifs.some((n) => n.data?.type === "account_suspended");
  assert("Notification avertissement envoyée", hasWarning);
  assert("Notification suspension envoyée", hasSuspended);

  await client.query(
    `UPDATE profiles SET
       exchanges_this_month = $2,
       has_active_exchange = $3,
       subscription_status = $4,
       suspended_until = $5,
       failed_shipments_streak = $6,
       exchanges_month_reset_at = $7,
       updated_at = NOW()
     WHERE id = $1`,
    [
      userId,
      snapshot.exchanges_this_month,
      snapshot.has_active_exchange,
      snapshot.subscription_status,
      snapshot.suspended_until,
      snapshot.failed_shipments_streak,
      snapshot.exchanges_month_reset_at,
    ]
  );
  console.log("\nNettoyage : profil restauré à l'état initial.");

  console.log(`\n--- Bilan : ${passed} OK, ${failed} échec(s) ---`);
  if (failed > 0) process.exitCode = 1;
  else console.log("✅ TEST QUOTA 3.7 RÉUSSI");

  await client.end();
}

main().catch(async (err) => {
  console.error("Erreur:", err.message);
  try {
    await client.end();
  } catch {
    /* ignore */
  }
  process.exit(1);
});
