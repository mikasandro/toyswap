import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const envPath = join(root, ".env.local");

function upsertEnvKey(content, key, value) {
  const line = `${key}=${value}`;
  const pattern = new RegExp(`^${key}=.*$`, "m");
  if (pattern.test(content)) {
    return content.replace(pattern, line);
  }
  return `${content.trimEnd()}\n\n# OpenAI — modération annonces\n${line}\n`;
}

async function verifyKey(apiKey) {
  const response = await fetch("https://api.openai.com/v1/moderations", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "omni-moderation-latest",
      input: [{ type: "text", text: "test jouet peluche" }],
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Clé refusée par OpenAI (${response.status}): ${detail.slice(0, 200)}`);
  }
}

async function main() {
  let apiKey = process.argv[2]?.trim();

  if (!apiKey) {
    const rl = readline.createInterface({ input, output });
    apiKey = (await rl.question("Collez votre clé OpenAI (sk-...) : ")).trim();
    rl.close();
  }

  if (!apiKey.startsWith("sk-") || apiKey.length < 20) {
    console.error("Clé invalide. Elle doit commencer par sk-");
    process.exit(1);
  }

  let env = "";
  try {
    env = readFileSync(envPath, "utf8");
  } catch {
    env = "";
  }

  writeFileSync(envPath, upsertEnvKey(env, "OPENAI_API_KEY", apiKey), "utf8");
  console.log("OPENAI_API_KEY enregistrée dans .env.local");

  process.stdout.write("Vérification OpenAI… ");
  await verifyKey(apiKey);
  console.log("OK");
  console.log("\nRelancez Next.js : npm run dev");
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
