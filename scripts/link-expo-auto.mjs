/**
 * Lie Loopi à expo.dev via EXPO_TOKEN (recommandé Windows)
 * ou login email/mot de passe (EXPO_EMAIL + EXPO_PASSWORD dans .env.local)
 */
import { spawnSync } from "child_process";
import { readFileSync, writeFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const mobile = join(root, "apps/mobile");
const envFile = join(mobile, ".env");

function loadEnvFile(path) {
  if (!existsSync(path)) return {};
  const out = {};
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const m = t.match(/^([^=]+)=(.*)$/);
    if (m) out[m[1].trim()] = m[2].trim();
  }
  return out;
}

const rootEnv = loadEnvFile(join(root, ".env.local"));
const mergedEnv = { ...process.env, ...rootEnv };

function run(args, extraEnv = {}) {
  return spawnSync("npx", args, {
    cwd: mobile,
    encoding: "utf8",
    shell: true,
    env: { ...mergedEnv, ...extraEnv },
  });
}

function ensureLoggedIn() {
  if (mergedEnv.EXPO_TOKEN) {
    const who = run(["expo", "whoami"]);
    if (who.stdout?.trim() || who.status === 0) return true;
    console.error("EXPO_TOKEN invalide ou expiré.");
    return false;
  }

  const email = mergedEnv.EXPO_EMAIL;
  const password = mergedEnv.EXPO_PASSWORD;
  if (email && password) {
    console.log("Connexion Expo (email)...");
    const login = run(["expo", "login", "-u", email, "-p", password]);
    if (login.status === 0) return true;
    console.error(login.stderr || login.stdout);
    return false;
  }

  console.log(`
Impossible de se connecter automatiquement (bug login navigateur Windows).

👉 Méthode rapide (2 min) :
1. Ouvre https://expo.dev/settings/access-tokens
2. Crée un token « Loopi » → Copier
3. Ajoute dans .env.local à la racine :
   EXPO_TOKEN=ton_token_ici
4. Relance : npm run expo:link

Alternative : ajoute aussi EXPO_EMAIL et EXPO_PASSWORD dans .env.local
`);
  return false;
}

function upsertProjectId(projectId) {
  let content = existsSync(envFile) ? readFileSync(envFile, "utf8") : "";
  if (/EXPO_PUBLIC_EAS_PROJECT_ID=/.test(content)) {
    content = content.replace(/EXPO_PUBLIC_EAS_PROJECT_ID=.*(\r?\n)?/, `EXPO_PUBLIC_EAS_PROJECT_ID=${projectId}\n`);
  } else {
    if (content && !content.endsWith("\n")) content += "\n";
    content += `EXPO_PUBLIC_EAS_PROJECT_ID=${projectId}\n`;
  }
  writeFileSync(envFile, content.trimEnd() + "\n");
}

async function main() {
  console.log("=== Liaison Expo Loopi ===\n");

  if (!ensureLoggedIn()) process.exit(1);

  const who = run(["expo", "whoami"]);
  const account = who.stdout?.trim().split("\n").filter(Boolean).pop();
  console.log(`✓ Connecté : ${account}\n`);

  console.log("Création / liaison projet EAS...");
  const init = run(["eas", "init", "--force", "--non-interactive"]);
  const initOut = `${init.stdout || ""}\n${init.stderr || ""}`;
  const initProjectId = initOut.match(
    /"projectId":\s*"([0-9a-f-]{36})"/i
  )?.[1];

  if (init.status !== 0 && !initProjectId) {
    console.error(init.stderr || init.stdout);
    process.exit(1);
  }
  if (initProjectId) {
    upsertProjectId(initProjectId);
  }

  const info = run(["eas", "project:info", "--json"]);
  let projectId = "";
  try {
    projectId = JSON.parse(info.stdout.trim()).projectId;
  } catch {
    /* ignore */
  }
  if (!projectId) {
    console.error("Project ID introuvable.");
    process.exit(1);
  }

  upsertProjectId(projectId);

  console.log("\n✅ Projet Expo lié !");
  console.log(`   Project ID : ${projectId}`);
  if (account) console.log(`   Dashboard  : https://expo.dev/accounts/${account}/projects/loopi`);
  console.log("\nRedémarre Expo : cd apps/mobile && npx expo start -c");
}

main();
