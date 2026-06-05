/**
 * Pousse les variables de .env.local vers Vercel (production).
 * Usage: node scripts/push-vercel-env.mjs
 */
import { readFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { spawnSync } from "child_process";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const envPath = join(root, ".env.local");

const KEYS = [
  "SUPABASE_URL",
  "SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "STRIPE_SECRET_KEY",
  "STRIPE_PRICE_ID",
  "OPENAI_API_KEY",
  "CRON_SECRET",
];

function loadEnv() {
  if (!existsSync(envPath)) throw new Error(".env.local introuvable");
  const out = {};
  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const m = t.match(/^([^=]+)=(.*)$/);
    if (m) out[m[1].trim()] = m[2].trim();
  }
  return out;
}

const env = loadEnv();

console.log("=== Push env → Vercel (production) ===\n");

for (const key of KEYS) {
  const value = env[key];
  if (!value) {
    console.log(`⏭ ${key} — absent de .env.local`);
    continue;
  }

  const result = spawnSync(
    "npx",
    ["vercel", "env", "add", key, "production", "--force"],
    {
      cwd: root,
      input: value,
      encoding: "utf8",
      shell: true,
      stdio: ["pipe", "pipe", "pipe"],
    }
  );

  if (result.status === 0) {
    console.log(`✓ ${key}`);
  } else {
    console.error(`✗ ${key}: ${result.stderr?.trim() || result.stdout?.trim()}`);
  }
}

console.log("\n⚠ STRIPE_WEBHOOK_SECRET : à ajouter après création du webhook Stripe.");
console.log("Redéploie : npx vercel deploy --prod --yes");
