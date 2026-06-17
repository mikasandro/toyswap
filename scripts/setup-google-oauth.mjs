/**
 * Active Google OAuth sur le projet Supabase cloud via la Management API.
 *
 * Prérequis dans .env.local (racine) :
 *   SUPABASE_ACCESS_TOKEN=sbp_...   (https://supabase.com/dashboard/account/tokens)
 *   GOOGLE_OAUTH_CLIENT_ID=...        (Google Cloud → OAuth Web client)
 *   GOOGLE_OAUTH_CLIENT_SECRET=...    (même client)
 *
 * Usage: node scripts/setup-google-oauth.mjs
 */
import { readFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { spawnSync } from "child_process";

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

function loadMergedEnv() {
  const merged = {};
  for (const rel of [".env.local", ".env", "apps/mobile/.env"]) {
    const path = join(root, rel);
    if (!existsSync(path)) continue;
    Object.assign(merged, parseEnv(readFileSync(path, "utf8")));
  }
  return merged;
}

function projectRef(url) {
  return new URL(url).hostname.split(".")[0];
}

function missingKeys(env) {
  const required = [
    "SUPABASE_ACCESS_TOKEN",
    "GOOGLE_OAUTH_CLIENT_ID",
    "GOOGLE_OAUTH_CLIENT_SECRET",
  ];
  const missing = required.filter((key) => !env[key]?.trim());
  const supabaseUrl = env.SUPABASE_URL ?? env.EXPO_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl?.trim()) missing.push("SUPABASE_URL ou EXPO_PUBLIC_SUPABASE_URL");
  return missing;
}

const env = loadMergedEnv();
const missing = missingKeys(env);
if (missing.length > 0) {
  console.error("❌ Variables manquantes dans .env.local :");
  for (const key of missing) console.error(`   - ${key}`);
  console.error("");
  console.error("Ajoutez-les puis relancez : npm run oauth:setup-google");
  console.error("Guide : docs/GOOGLE_OAUTH_SETUP.md");
  process.exit(1);
}

const accessToken = env.SUPABASE_ACCESS_TOKEN;
const clientId = env.GOOGLE_OAUTH_CLIENT_ID;
const clientSecret = env.GOOGLE_OAUTH_CLIENT_SECRET;
const supabaseUrl = (env.SUPABASE_URL ?? env.EXPO_PUBLIC_SUPABASE_URL).replace(/\/$/, "");
const ref = projectRef(supabaseUrl);

const redirectAllowList = [
  "loopi://**",
  "loopi://auth/callback",
  "exp://**",
].join(",");

const payload = {
  site_url: "loopi://",
  uri_allow_list: redirectAllowList,
  external_google_enabled: true,
  external_google_client_id: clientId,
  external_google_secret: clientSecret,
};

console.log(`Configuration Google OAuth pour le projet ${ref}...`);

const response = await fetch(`https://api.supabase.com/v1/projects/${ref}/config/auth`, {
  method: "PATCH",
  headers: {
    Authorization: `Bearer ${accessToken}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify(payload),
});

if (!response.ok) {
  let detail = `HTTP ${response.status}`;
  try {
    const body = await response.json();
    detail = body.message ?? body.error ?? JSON.stringify(body);
  } catch {
    detail = await response.text();
  }
  console.error("❌ Échec Management API Supabase :");
  console.error(`   ${detail}`);
  if (response.status === 401) {
    console.error("   Token invalide — regénérez SUPABASE_ACCESS_TOKEN sur supabase.com/dashboard/account/tokens");
  }
  process.exit(1);
}

console.log("✅ Google OAuth activé via Management API.");
console.log(`   Redirect URLs : ${redirectAllowList}`);
console.log("");
console.log("Vérification…");

const verify = spawnSync(process.execPath, ["scripts/verify-google-oauth.mjs"], {
  cwd: root,
  stdio: "inherit",
});

process.exit(verify.status ?? 1);
