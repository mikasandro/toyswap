/**
 * Vérifie le schéma listing_alerts (table, grants, policies, trigger).
 * Usage: node --env-file=.env.local scripts/test-listing-alerts-schema.mjs
 */
import { readFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import pg from "pg";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function parseEnv(text) {
  const out = {};
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const m = t.match(/^([^=]+)=(.*)$/);
    if (m) out[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, "");
  }
  return out;
}

function loadEnv() {
  for (const rel of [".env.local", ".env"]) {
    const path = join(root, rel);
    if (!existsSync(path)) continue;
    return parseEnv(readFileSync(path, "utf8"));
  }
  return {};
}

const env = { ...loadEnv(), ...process.env };
const projectRef = env.SUPABASE_PROJECT_REF ?? "dfmhntsehnocdzdjrmew";
const password = env.SUPABASE_DB_PASSWORD;

if (!password) {
  console.error("SUPABASE_DB_PASSWORD manquant.");
  process.exit(1);
}

const client = new pg.Client({
  host: env.SUPABASE_DB_HOST ?? "aws-0-eu-west-1.pooler.supabase.com",
  port: Number(env.SUPABASE_DB_PORT ?? 5432),
  user: `postgres.${projectRef}`,
  password,
  database: "postgres",
  ssl: { rejectUnauthorized: false },
});

await client.connect();

const table = await client.query(
  `SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'listing_alerts'`
);

const grants = await client.query(
  `SELECT privilege_type FROM information_schema.role_table_grants
   WHERE table_schema = 'public' AND table_name = 'listing_alerts' AND grantee = 'authenticated'`
);

const policies = await client.query(
  `SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'listing_alerts'`
);

const trigger = await client.query(
  `SELECT 1 FROM pg_trigger WHERE tgname = 'trg_listing_alert_match'`
);

await client.end();

const grantTypes = grants.rows.map((r) => r.privilege_type);
const required = ["SELECT", "INSERT", "UPDATE", "DELETE"];
const missingGrants = required.filter((g) => !grantTypes.includes(g));

const ok =
  table.rowCount === 1 &&
  missingGrants.length === 0 &&
  policies.rowCount >= 4 &&
  trigger.rowCount === 1;

console.log(
  JSON.stringify(
    {
      ok,
      table: table.rowCount === 1,
      grants: grantTypes,
      missingGrants,
      policies: policies.rows.map((r) => r.policyname),
      trigger: trigger.rowCount === 1,
    },
    null,
    2
  )
);

process.exit(ok ? 0 : 1);
