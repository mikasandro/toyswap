/**
 * Affiche les variables à copier dans Vercel (sans valeurs sensibles en clair dans le terminal si absentes).
 */
import { readFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const envPath = join(root, ".env.local");

const KEYS = [
  "SUPABASE_URL",
  "SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "STRIPE_SECRET_KEY",
  "STRIPE_PRICE_ID",
  "STRIPE_WEBHOOK_SECRET",
  "OPENAI_API_KEY",
  "CRON_SECRET",
];

function loadEnv() {
  if (!existsSync(envPath)) return {};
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

console.log("=== Variables pour Vercel (Production) ===\n");
console.log("Copie chaque paire nom=valeur dans vercel.com → Project → Settings → Environment Variables\n");

for (const key of KEYS) {
  const val = env[key];
  if (val) {
    const masked =
      val.length > 12 ? `${val.slice(0, 6)}…${val.slice(-4)}` : "(définie)";
    console.log(`✓ ${key} = ${masked}`);
  } else {
    console.log(`✗ ${key} — MANQUANTE`);
    if (key === "CRON_SECRET") {
      console.log("    Générer : node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\"");
    }
    if (key === "STRIPE_WEBHOOK_SECRET") {
      console.log("    À créer après deploy : Stripe → Webhooks → endpoint /api/stripe/webhook");
    }
  }
}

console.log("\nGuide complet : docs/VERCEL_DEPLOY.md");
