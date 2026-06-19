/**
 * Déploie l'Edge Function dispatch-push-notification.
 * Le push est déclenché automatiquement par le trigger SQL (pg_net) sur INSERT notifications.
 *
 * Optionnel — Database Webhook Supabase (dashboard) :
 *   Table: notifications | Event: INSERT
 *   URL: https://dfmhntsehnocdzdjrmew.supabase.co/functions/v1/dispatch-push-notification
 *   Payload: record (user_id, title, body, data, id)
 *
 * Usage: node scripts/deploy-push-notification.mjs
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const envPath = join(root, ".env.local");
const projectRef = "dfmhntsehnocdzdjrmew";

function loadEnv() {
  const env = {};
  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const m = t.match(/^([^=]+)=(.*)$/);
    if (m) env[m[1].trim()] = m[2].trim();
  }
  return env;
}

const env = loadEnv();
const token = env.SUPABASE_ACCESS_TOKEN;
if (!token) {
  console.error("SUPABASE_ACCESS_TOKEN manquant dans .env.local");
  process.exit(1);
}

console.log("=== Déploiement push notifications ===\n");

const login = spawnSync("npx", ["supabase", "login", "--token", token, "--yes"], {
  cwd: root,
  stdio: "inherit",
  shell: true,
});
if (login.status !== 0) process.exit(login.status ?? 1);

const deploy = spawnSync(
  "npx",
  [
    "supabase",
    "functions",
    "deploy",
    "dispatch-push-notification",
    "--project-ref",
    projectRef,
    "--use-api",
    "--yes",
  ],
  { cwd: root, stdio: "inherit", shell: true }
);
if (deploy.status !== 0) process.exit(deploy.status ?? 1);

console.log("\nOK — Edge Function dispatch-push-notification déployée.");
console.log(
  "Push automatique : trigger SQL on_notification_push (migration 053/054)."
);
console.log(
  "Webhook optionnel : Supabase Dashboard → Database → Webhooks → notifications INSERT"
);
console.log(
  "  → https://dfmhntsehnocdzdjrmew.supabase.co/functions/v1/dispatch-push-notification"
);
