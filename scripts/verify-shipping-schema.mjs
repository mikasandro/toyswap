/**
 * Vérifie que la table shipping_addresses existe sur le projet Supabase.
 * Usage: node scripts/verify-shipping-schema.mjs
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

const response = await fetch(`${env.url}/rest/v1/shipping_addresses?select=id&limit=1`, {
  headers: {
    apikey: env.key,
    Authorization: `Bearer ${env.key}`,
  },
});

const body = await response.text();

if (response.ok) {
  console.log("✅ Table shipping_addresses disponible.");
  process.exit(0);
}

if (response.status === 404 || body.includes("shipping_addresses")) {
  console.error("❌ Table shipping_addresses absente.");
  console.error("   Appliquez les migrations 048 et 050 :");
  console.error("   supabase db push");
  console.error("   Guide : docs/SHIPPING_SETUP.md");
  process.exit(1);
}

console.error(`❌ Réponse inattendue (HTTP ${response.status}) :`);
console.error(body.slice(0, 200));
process.exit(1);
