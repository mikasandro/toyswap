#!/usr/bin/env node
/**
 * Prépare l'import testeurs test fermé (Alpha) — CSV + ouverture Play Console.
 * Usage: node scripts/play-setup-closed-testers.mjs
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const csvPath = path.join(root, "apps/mobile/build/testers-closed-alpha.csv");
const packageName = "com.toyswap.app";
const DEV_ID = "5307970092118725578";

const TESTERS_URL = `https://play.google.com/console/u/0/developers/${DEV_ID}/app/${packageName}/tracks/closed-testing?tab=testers`;
const RELEASES_URL = `https://play.google.com/console/u/0/developers/${DEV_ID}/app/${packageName}/tracks/closed-testing?tab=releases`;

if (!existsSync(csvPath)) {
  console.error("❌ Fichier introuvable :", csvPath);
  process.exit(1);
}

const lines = readFileSync(csvPath, "utf8")
  .split(/\r?\n/)
  .map((l) => l.trim())
  .filter(Boolean);

console.log("\n=== Loopi — Testeurs test fermé (Alpha) ===\n");
console.log(`✅ ${lines.length} adresses dans :`);
console.log("   ", csvPath);
console.log("\nListe :");
for (const email of lines) {
  console.log("  •", email);
}

console.log("\n--- Play Console (2 min) ---");
console.log("1. Créer une liste : « Loopi testeurs alpha »");
console.log("2. Importer le CSV (1 email par ligne, sans BOM)");
console.log("3. Cocher la liste → Enregistrer");
console.log("4. Copier le lien d'adhésion → envoyer aux testeurs");
console.log("5. Publier la release Alpha si encore en brouillon");
console.log("\n⚠️  Les testeurs doivent accepter le lien avec le compte Google");
console.log("    utilisé sur leur téléphone Android (Play Store).");

for (const url of [TESTERS_URL, RELEASES_URL]) {
  spawnSync("cmd", ["/c", "start", "", url], { shell: false });
}

spawnSync("explorer", [`/select,${csvPath}`], { shell: false });

console.log("\n→ Play Console ouverte ; CSV sélectionné dans l'explorateur.\n");
