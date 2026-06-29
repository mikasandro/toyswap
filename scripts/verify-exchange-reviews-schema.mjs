/**
 * Vérifie que le schéma avis (migration 060) est appliqué sur Supabase.
 * Usage: node scripts/verify-exchange-reviews-schema.mjs
 */
import { readFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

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
  for (const rel of [".env.local", ".env", "apps/mobile/.env"]) {
    const path = join(root, rel);
    if (!existsSync(path)) continue;
    const parsed = parseEnv(readFileSync(path, "utf8"));
    const url = parsed.SUPABASE_URL ?? parsed.EXPO_PUBLIC_SUPABASE_URL;
    const key =
      parsed.SUPABASE_SERVICE_ROLE_KEY ??
      parsed.SUPABASE_ANON_KEY ??
      parsed.EXPO_PUBLIC_SUPABASE_ANON_KEY;
    if (url && key) return { url: url.replace(/\/$/, ""), key };
  }
  return null;
}

const env = loadEnv();
if (!env) {
  console.error("❌ Config Supabase introuvable (.env.local ou apps/mobile/.env).");
  process.exit(1);
}

const headers = {
  apikey: env.key,
  Authorization: `Bearer ${env.key}`,
};

async function probe(name, url, options = {}) {
  const response = await fetch(url, { headers, ...options });
  const body = await response.text();
  return { name, ok: response.ok, status: response.status, body };
}

const tableCheck = await probe(
  "exchange_reviews",
  `${env.url}/rest/v1/exchange_reviews?select=id&limit=1`
);

const profileCheck = await probe(
  "profiles.rating_average",
  `${env.url}/rest/v1/profiles?select=rating_average,rating_count&limit=1`
);

const rpcResponse = await fetch(`${env.url}/rest/v1/rpc/submit_exchange_review`, {
  method: "POST",
  headers: { ...headers, "Content-Type": "application/json", Prefer: "return=minimal" },
  body: JSON.stringify({
    p_exchange_id: "00000000-0000-0000-0000-000000000000",
    p_rating: 5,
    p_comment: null,
  }),
});
const rpcBody = await rpcResponse.text();
const rpcMissing =
  rpcResponse.status === 404 ||
  rpcBody.includes("PGRST202") ||
  rpcBody.includes("Could not find the function");
const rpcCheck = {
  name: "submit_exchange_review",
  ok: !rpcMissing,
  status: rpcResponse.status,
  body: rpcBody,
};

const results = [tableCheck, profileCheck, rpcCheck];
let allOk = true;

for (const r of results) {
  if (r.ok) {
    console.log(`✅ ${r.name}`);
  } else {
    allOk = false;
    console.log(`❌ ${r.name} (HTTP ${r.status})`);
    if (r.body) console.log(`   ${r.body.slice(0, 180)}`);
  }
}

if (!allOk) {
  console.error("\nMigration 060 non appliquée sur le projet distant.");
  console.error("Appliquer : node scripts/run-single-migration.mjs 060_exchange_reviews.sql");
  process.exit(1);
}

console.log("\n✅ Schéma avis (060) opérationnel.");
