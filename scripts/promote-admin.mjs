/**
 * Promouvoir un compte admin après inscription.
 * Usage: node scripts/promote-admin.mjs --email vous@example.com
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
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
const emailArg = process.argv.find((a) => a.startsWith("--email="));
const email = emailArg?.slice("--email=".length) ?? process.argv[process.argv.indexOf("--email") + 1];

if (!email?.includes("@")) {
  console.error("Usage: node scripts/promote-admin.mjs --email vous@example.com");
  process.exit(1);
}

const supabaseUrl = env.SUPABASE_URL ?? "";
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY ?? "";

if (!supabaseUrl || !serviceKey) {
  console.error("SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY requis dans .env.local");
  process.exit(1);
}

const admin = createClient(supabaseUrl, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
  realtime: { transport: ws },
});

const { data, error } = await admin
  .from("profiles")
  .update({ role: "admin" })
  .eq("email", email.trim())
  .select("id, email, display_name, role");

if (error) {
  console.error(error.message);
  process.exit(1);
}

if (!data?.length) {
  console.error(`Aucun profil trouvé pour ${email}. Créez d'abord le compte dans l'app.`);
  process.exit(1);
}

console.log("Admin promu :", data[0]);
