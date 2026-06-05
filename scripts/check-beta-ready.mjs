/**
 * Vérifie que la config beta est prête avant un build EAS.
 */
import { readFileSync, existsSync } from "fs";
import { resolve, join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const mobileDir = join(root, "apps/mobile");

function loadEnv(file) {
  const path = join(mobileDir, file);
  if (!existsSync(path)) return {};
  const out = {};
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const m = trimmed.match(/^([^=]+)=(.*)$/);
    if (m) out[m[1].trim()] = m[2].trim();
  }
  return out;
}

const env = { ...loadEnv(".env"), ...process.env };
const checks = [];

function ok(label) {
  checks.push({ label, pass: true });
}
function fail(label, hint) {
  checks.push({ label, pass: false, hint });
}

if (existsSync(join(mobileDir, "app.config.ts"))) ok("app.config.ts présent");
else fail("app.config.ts présent", "Créer apps/mobile/app.config.ts");

if (existsSync(join(mobileDir, "eas.json"))) ok("eas.json présent");
else fail("eas.json présent", "Créer apps/mobile/eas.json");

if (existsSync(join(mobileDir, "assets/icon.png"))) ok("Icône app (icon.png)");
else fail("Icône app", "Ajouter apps/mobile/assets/icon.png");

const supabaseUrl = env.EXPO_PUBLIC_SUPABASE_URL ?? "";
if (supabaseUrl.startsWith("https://") && supabaseUrl.includes("supabase.co")) {
  ok("EXPO_PUBLIC_SUPABASE_URL");
} else {
  fail("EXPO_PUBLIC_SUPABASE_URL", "URL Supabase HTTPS dans apps/mobile/.env");
}

const anonKey = env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";
if (anonKey.length > 20) ok("EXPO_PUBLIC_SUPABASE_ANON_KEY");
else fail("EXPO_PUBLIC_SUPABASE_ANON_KEY", "Clé anon dans apps/mobile/.env");

const apiUrl = env.EXPO_PUBLIC_API_URL ?? "";
if (apiUrl.startsWith("https://")) {
  ok("EXPO_PUBLIC_API_URL (HTTPS — OK pour beta)");
} else if (apiUrl.startsWith("http://")) {
  fail(
    "EXPO_PUBLIC_API_URL (HTTPS requis pour beta)",
    `Actuellement ${apiUrl} — déploie Next.js sur Vercel puis configure le secret EAS`
  );
} else {
  fail("EXPO_PUBLIC_API_URL", "Configurer une URL API publique HTTPS");
}

const easId = env.EXPO_PUBLIC_EAS_PROJECT_ID ?? "";
if (easId.match(/^[0-9a-f-]{36}$/i)) ok("EXPO_PUBLIC_EAS_PROJECT_ID (push distant)");
else {
  fail(
    "EXPO_PUBLIC_EAS_PROJECT_ID",
    "Lancer : cd apps/mobile && npx eas init"
  );
}

const stripe = env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "";
if (stripe.startsWith("pk_")) ok("EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY");
else fail("EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY", "Clé pk_test_ ou pk_live_");

console.log("=== Checklist beta Loopi ===\n");
for (const c of checks) {
  console.log(`${c.pass ? "✓" : "✗"} ${c.label}`);
  if (!c.pass && c.hint) console.log(`    → ${c.hint}`);
}

const passed = checks.filter((c) => c.pass).length;
const total = checks.length;
console.log(`\n${passed}/${total} OK`);

if (passed < total) {
  console.log("\nVoir docs/PHASE4_BETA.md pour les étapes détaillées.");
  process.exitCode = 1;
} else {
  console.log("\n✅ Prêt pour : cd apps/mobile && npx eas build --profile preview --platform ios");
}
