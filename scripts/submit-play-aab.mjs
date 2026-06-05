#!/usr/bin/env node
/**
 * Envoie un .aab sur Google Play (test interne) via EAS Submit.
 * Usage: node scripts/submit-play-aab.mjs [chemin-vers.aab]
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const mobileDir = path.join(root, "apps/mobile");
const keyPath = path.join(mobileDir, "google-play-service-account.json");
const defaultAab = path.join(mobileDir, "build/Loopi-v0.2.0-code2.aab");

const aabPath = path.resolve(process.argv[2] ?? defaultAab);

function loadEnvToken() {
  const envLocal = path.join(root, ".env.local");
  if (!existsSync(envLocal)) return;
  for (const line of readFileSync(envLocal, "utf8").split(/\r?\n/)) {
    const m = line.match(/^EXPO_TOKEN=(.+)$/);
    if (m) process.env.EXPO_TOKEN = m[1].trim();
  }
}

if (!existsSync(keyPath)) {
  console.error("❌ Manque apps/mobile/google-play-service-account.json");
  console.error("   Lance : node scripts/setup-play-submit.mjs");
  process.exit(1);
}

if (!existsSync(aabPath)) {
  console.error("❌ AAB introuvable :", aabPath);
  process.exit(1);
}

loadEnvToken();

console.log("Envoi Play Store → test interne");
console.log("AAB :", aabPath);

const result = spawnSync(
  "npx",
  [
    "eas",
    "submit",
    "--platform",
    "android",
    "--profile",
    "production",
    "--path",
    aabPath,
    "--non-interactive",
  ],
  {
    cwd: mobileDir,
    stdio: "inherit",
    env: process.env,
    shell: true,
  }
);

process.exit(result.status ?? 1);
