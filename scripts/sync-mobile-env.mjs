/**
 * Copie les clés Supabase/Stripe/API depuis .env.local (racine) vers apps/mobile/.env
 * Usage: node scripts/sync-mobile-env.mjs
 */
import { readFileSync, writeFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const mobileEnvPath = join(root, "apps/mobile/.env");
const rootEnvPath = join(root, ".env.local");
const easPath = join(root, "apps/mobile/eas.json");

function parseEnv(text) {
  const out = {};
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const m = t.match(/^([^=]+)=(.*)$/);
    if (m) out[m[1].trim()] = m[2].trim();
  }
  return out;
}

function pick(...keys) {
  for (const k of keys) {
    if (rootEnv[k]) return rootEnv[k];
  }
  return "";
}

const rootEnv = existsSync(rootEnvPath) ? parseEnv(readFileSync(rootEnvPath, "utf8")) : {};
let easEnv = {};
if (existsSync(easPath)) {
  const eas = JSON.parse(readFileSync(easPath, "utf8"));
  easEnv = eas?.build?.preview?.env ?? eas?.build?.production?.env ?? {};
}

const supabaseUrl = pick("SUPABASE_URL", "EXPO_PUBLIC_SUPABASE_URL") || easEnv.EXPO_PUBLIC_SUPABASE_URL || "";
const supabaseAnon =
  pick("SUPABASE_ANON_KEY", "EXPO_PUBLIC_SUPABASE_ANON_KEY") || easEnv.EXPO_PUBLIC_SUPABASE_ANON_KEY || "";

if (supabaseAnon.startsWith("sb_publishable_")) {
  console.warn(
    "⚠️  Clé sb_publishable_ détectée : préférez la clé anon JWT (eyJ...) pour l'app mobile."
  );
  console.warn("   Dashboard Supabase → Settings → API → anon / legacy anon key");
}
const stripePk = pick("EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY") || easEnv.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY || "";
const apiUrl = pick("EXPO_PUBLIC_API_URL") || easEnv.EXPO_PUBLIC_API_URL || "https://loopi.vercel.app";
const easProjectId =
  pick("EXPO_PUBLIC_EAS_PROJECT_ID") || easEnv.EXPO_PUBLIC_EAS_PROJECT_ID || "87aef285-8937-41bb-8c4f-97f68c1a09f5";

if (!supabaseUrl || !supabaseAnon) {
  console.error("Manque SUPABASE_URL / SUPABASE_ANON_KEY dans .env.local");
  process.exit(1);
}

const content = `# Généré par: node scripts/sync-mobile-env.mjs
EXPO_PUBLIC_SUPABASE_URL=${supabaseUrl}
EXPO_PUBLIC_SUPABASE_ANON_KEY=${supabaseAnon}
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=${stripePk}
EXPO_PUBLIC_API_URL=${apiUrl}
EXPO_PUBLIC_EAS_PROJECT_ID=${easProjectId}
`;

writeFileSync(mobileEnvPath, content, "utf8");
console.log(`OK → ${mobileEnvPath}`);
