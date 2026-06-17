/**
 * Remise a zero des donnees de test Supabase (comptes, annonces, echanges, storage).
 * Usage: node scripts/reset-test-data.mjs --confirm
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import ws from "ws";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function loadEnvLocal() {
  const out = { ...process.env };
  try {
    for (const line of readFileSync(join(root, ".env.local"), "utf8").split(/\r?\n/)) {
      const t = line.trim();
      if (!t || t.startsWith("#")) continue;
      const m = t.match(/^([^=]+)=(.*)$/);
      if (m) out[m[1].trim()] = m[2].trim();
    }
  } catch {
    /* optional */
  }
  return out;
}

const env = loadEnvLocal();
const confirmed = process.argv.includes("--confirm");

const supabaseUrl = env.SUPABASE_URL ?? "";
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const projectRef = env.SUPABASE_PROJECT_REF ?? "dfmhntsehnocdzdjrmew";
const dbPassword = env.SUPABASE_DB_PASSWORD ?? "";

if (!confirmed) {
  console.error("Refusé : ajoutez --confirm pour exécuter la remise à zéro.");
  process.exit(1);
}

if (!supabaseUrl || !serviceKey) {
  console.error("SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY requis dans .env.local");
  process.exit(1);
}

if (!dbPassword) {
  console.error("SUPABASE_DB_PASSWORD requis dans .env.local");
  process.exit(1);
}

const admin = createClient(supabaseUrl, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
  realtime: { transport: ws },
});

const pgClient = new pg.Client({
  host: env.SUPABASE_DB_HOST ?? "aws-0-eu-west-1.pooler.supabase.com",
  port: Number(env.SUPABASE_DB_PORT ?? 5432),
  user: `postgres.${projectRef}`,
  password: dbPassword,
  database: "postgres",
  ssl: { rejectUnauthorized: false },
});

const DELETE_STEPS = [
  "UPDATE profiles SET referred_by = NULL WHERE referred_by IS NOT NULL",
  "DELETE FROM exchange_messages",
  "DELETE FROM exchange_shipments",
  "DELETE FROM shipping_addresses",
  "DELETE FROM exchanges",
  "DELETE FROM listing_semantic_matches",
  "DELETE FROM listing_photos",
  "DELETE FROM listings",
  "DELETE FROM match_swipes",
  "DELETE FROM listing_alerts",
  "DELETE FROM subscription_cancellation_surveys",
  "DELETE FROM subscriptions",
  "DELETE FROM leaderboard_reward_grants",
  "DELETE FROM point_events",
  "DELETE FROM user_badges",
  "DELETE FROM notifications",
  "DELETE FROM reports",
  "DELETE FROM moderation_logs",
  "DELETE FROM auth.users",
];

async function runDeleteSteps(client) {
  for (const sql of DELETE_STEPS) {
    try {
      await client.query(sql);
    } catch (err) {
      if (err?.code === "42P01") continue;
      throw err;
    }
  }
}

async function listAllStoragePaths(bucket) {
  const paths = [];
  async function walk(prefix = "") {
    const { data, error } = await admin.storage.from(bucket).list(prefix, { limit: 1000 });
    if (error) throw error;
    for (const item of data ?? []) {
      const full = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.id) paths.push(full);
      else await walk(full);
    }
  }
  await walk();
  return paths;
}

async function emptyBucket(bucket) {
  const paths = await listAllStoragePaths(bucket);
  if (paths.length === 0) return 0;
  const batchSize = 100;
  for (let i = 0; i < paths.length; i += batchSize) {
    const batch = paths.slice(i, i + batchSize);
    const { error } = await admin.storage.from(bucket).remove(batch);
    if (error) throw error;
  }
  return paths.length;
}

async function main() {
  console.log(`Projet Supabase : ${supabaseUrl}`);
  const { count: profileCount } = await admin.from("profiles").select("*", { count: "exact", head: true });
  const { count: listingCount } = await admin.from("listings").select("*", { count: "exact", head: true });
  const { data: usersData } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const userCount = usersData?.users?.length ?? 0;
  console.log(`Avant reset : ${userCount} comptes auth, ${profileCount ?? 0} profils, ${listingCount ?? 0} annonces`);

  for (const bucket of ["listing-photos", "avatars"]) {
    const removed = await emptyBucket(bucket);
    console.log(`Storage ${bucket} : ${removed} fichier(s) supprimé(s)`);
  }

  await pgClient.connect();
  await runDeleteSteps(pgClient);
  try {
    await pgClient.query("REFRESH MATERIALIZED VIEW leaderboard_weekly");
    await pgClient.query("REFRESH MATERIALIZED VIEW leaderboard_monthly");
  } catch {
    /* vues optionnelles */
  }
  await pgClient.end();

  const { count: afterProfiles } = await admin.from("profiles").select("*", { count: "exact", head: true });
  const { data: afterUsers } = await admin.auth.admin.listUsers({ perPage: 10 });
  console.log(`Après reset : ${afterUsers?.users?.length ?? 0} comptes auth, ${afterProfiles ?? 0} profils`);
  console.log("OK — base remise à zéro. Déconnectez-vous de l'app mobile puis recréez vos comptes.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
