/**
 * Vérifie que Google OAuth est activé côté Supabase pour le projet mobile.
 * Usage: node scripts/verify-google-oauth.mjs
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
    if (m) out[m[1].trim()] = m[2].trim();
  }
  return out;
}

function loadEnv() {
  const paths = [
    join(root, "apps/mobile/.env"),
    join(root, ".env.local"),
    join(root, ".env"),
  ];
  for (const path of paths) {
    if (!existsSync(path)) continue;
    const parsed = parseEnv(readFileSync(path, "utf8"));
    if (parsed.EXPO_PUBLIC_SUPABASE_URL && parsed.EXPO_PUBLIC_SUPABASE_ANON_KEY) {
      return { ...parsed, source: path };
    }
  }

  const easPath = join(root, "apps/mobile/eas.json");
  if (existsSync(easPath)) {
    const eas = JSON.parse(readFileSync(easPath, "utf8"));
    const env = eas?.build?.preview?.env ?? eas?.build?.production?.env ?? {};
    if (env.EXPO_PUBLIC_SUPABASE_URL && env.EXPO_PUBLIC_SUPABASE_ANON_KEY) {
      return { ...env, source: easPath + " (preview env)" };
    }
  }

  return null;
}

function projectRef(url) {
  try {
    return new URL(url).hostname.split(".")[0];
  } catch {
    return "?";
  }
}

function printSetupSteps(supabaseUrl) {
  console.error("Actions dashboard :");
  console.error("1. Supabase → Authentication → Providers → Google → Enable + Client ID/Secret → Save");
  console.error("2. Google Cloud → OAuth Web client → redirect URI :");
  console.error(`   ${supabaseUrl.replace(/\/$/, "")}/auth/v1/callback`);
  console.error("3. Supabase → Authentication → URL Configuration → Redirect URLs :");
  console.error("   loopi://**");
  console.error("   loopi://auth/callback");
  console.error("   exp://**");
}

const env = loadEnv();
if (!env) {
  console.error("❌ Aucune config Supabase trouvée (apps/mobile/.env ou .env.local).");
  process.exit(1);
}

const supabaseUrl = env.EXPO_PUBLIC_SUPABASE_URL.replace(/\/$/, "");
const supabaseAnonKey = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const ref = projectRef(supabaseUrl);

console.log(`Projet Supabase : ${ref}`);
console.log(`Source env       : ${env.source}`);
console.log("");

const redirectTo = "loopi://auth/callback";
const authorizeUrl = new URL(`${supabaseUrl}/auth/v1/authorize`);
authorizeUrl.searchParams.set("provider", "google");
authorizeUrl.searchParams.set("redirect_to", redirectTo);

const response = await fetch(authorizeUrl, {
  method: "GET",
  headers: {
    apikey: supabaseAnonKey,
    Authorization: `Bearer ${supabaseAnonKey}`,
  },
  redirect: "manual",
});

const location = response.headers.get("location") ?? "";

if (response.status === 400) {
  let message = "Unsupported provider: provider is not enabled";
  try {
    const body = await response.json();
    message = body.msg ?? body.error_description ?? body.message ?? message;
  } catch {
    // ignore parse errors
  }
  console.error("❌ Google OAuth non disponible :");
  console.error(`   ${message}`);
  console.error("");
  printSetupSteps(supabaseUrl);
  process.exit(1);
}

const isGoogleRedirect =
  response.status >= 300 && response.status < 400 && location.includes("accounts.google.com");

if (!isGoogleRedirect) {
  let detail = `HTTP ${response.status}`;
  if (location) detail += ` → ${location}`;
  console.error(`❌ Réponse OAuth inattendue (${detail}).`);
  console.error("");
  printSetupSteps(supabaseUrl);
  process.exit(1);
}

console.log("✅ Google OAuth activé — Supabase redirige vers Google.");
console.log(`   Redirect mobile testé : ${redirectTo}`);
console.log("");
console.log("Prochaine étape : npm start dans apps/mobile, puis « Continuer avec Google ».");
