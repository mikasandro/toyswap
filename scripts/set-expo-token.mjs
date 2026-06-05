/**
 * Enregistre EXPO_TOKEN dans .env.local, vérifie la connexion, lance expo:link
 *
 * Usage :
 *   npm run expo:set-token
 *   npm run expo:set-token -- VOTRE_TOKEN
 */
import { spawnSync } from "child_process";
import { readFileSync, writeFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import readline from "readline/promises";
import { stdin as input, stdout as output } from "process";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const envPath = join(root, ".env.local");
const mobile = join(root, "apps/mobile");

function upsertEnvKey(content, key, value) {
  const line = `${key}=${value}`;
  const pattern = new RegExp(`^${key}=.*$`, "m");
  if (pattern.test(content)) {
    return content.replace(pattern, line);
  }
  const header = content.trimEnd() ? "\n" : "";
  return `${content.trimEnd()}${header}\n# Expo — liaison EAS\n${line}\n`;
}

function verifyToken(token) {
  const who = spawnSync("npx", ["expo", "whoami"], {
    cwd: mobile,
    encoding: "utf8",
    shell: true,
    env: { ...process.env, EXPO_TOKEN: token },
  });
  const account = who.stdout?.trim().split("\n").filter(Boolean).pop();
  if (who.status !== 0 || !account) {
    const err = (who.stderr || who.stdout || "").trim();
    throw new Error(err || "Token Expo invalide ou expiré.");
  }
  return account;
}

async function main() {
  let token = process.argv[2]?.trim();

  if (!token) {
    console.log("Ouvre https://expo.dev/settings/access-tokens");
    console.log('Crée un token « Loopi » (Read + Write), puis colle-le ci-dessous.\n');
    const rl = readline.createInterface({ input, output });
    token = (await rl.question("EXPO_TOKEN : ")).trim();
    rl.close();
  }

  if (!token || token.length < 20) {
    console.error("Token invalide (trop court).");
    process.exit(1);
  }

  let env = "";
  try {
    env = readFileSync(envPath, "utf8");
  } catch {
    env = "";
  }

  process.stdout.write("Vérification Expo… ");
  const account = verifyToken(token);
  console.log(`OK (${account})`);

  writeFileSync(envPath, upsertEnvKey(env, "EXPO_TOKEN", token), "utf8");
  console.log("EXPO_TOKEN enregistré dans .env.local\n");

  console.log("Liaison projet EAS…\n");
  const link = spawnSync("node", ["scripts/link-expo-auto.mjs"], {
    cwd: root,
    encoding: "utf8",
    stdio: "inherit",
    env: { ...process.env, EXPO_TOKEN: token },
  });

  if (link.status !== 0) process.exit(link.status ?? 1);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
