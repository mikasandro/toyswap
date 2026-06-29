#!/usr/bin/env node
/**
 * Publier Loopi sur la fiche Play existante (com.toyswap.app).
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const mobileDir = path.join(root, "apps/mobile");
const buildDir = path.join(mobileDir, "build");
const assetsDir = path.join(mobileDir, "assets");

const DEV_ID = "5307970092118725578";
const PACKAGE = "com.toyswap.app";
const STORE_NAME = "Loopi";
const PRIVACY_URL = "https://toyswap.vercel.app/privacy";
const SERVICE_ACCOUNT = "eas-play-submit@toyswap-play.iam.gserviceaccount.com";
const ICON_512 = path.join(buildDir, "play-store-icon-512.png");

const SHORT_DESCRIPTION =
  "Échange et don de jouets entre parents — zéro euro entre particuliers.";

const FULL_DESCRIPTION = `Loopi est l'app qui permet aux parents d'échanger ou de donner des jouets entre eux, sans aucun paiement entre particuliers.

Pourquoi Loopi ?
• Zéro euro entre parents : pas de prix, pas de négociation
• Économie circulaire : donnez une seconde vie aux jouets
• Communauté de confiance : profils, validation mutuelle, suivi colis
• Points et badges : gagnez des Loopiz à chaque échange réussi

Politique de confidentialité : ${PRIVACY_URL}
Contact : contact.loopi13@gmail.com`;

const URLS = {
  dashboard: `https://play.google.com/console/u/0/developers/${DEV_ID}/app/${PACKAGE}/app-dashboard`,
  storeListing: `https://play.google.com/console/u/0/developers/${DEV_ID}/app/${PACKAGE}/store-presence/main-store-listing`,
  internalTest: `https://play.google.com/console/u/0/developers/${DEV_ID}/app/${PACKAGE}/tracks/internal-testing`,
};

function prepareAssets() {
  mkdirSync(buildDir, { recursive: true });
  const source = path.join(assetsDir, "icon-1024.png");
  if (existsSync(source)) copyFileSync(source, ICON_512);
  const listingPath = path.join(buildDir, "play-store-listing.txt");
  writeFileSync(
    listingPath,
    [
      `Nom affiché Play Store : ${STORE_NAME}`,
      `Package Android (fixe) : ${PACKAGE}`,
      `Politique de confidentialité : ${PRIVACY_URL}`,
      "",
      "— Description courte —",
      SHORT_DESCRIPTION,
      "",
      "— Description complète —",
      FULL_DESCRIPTION,
    ].join("\n"),
    "utf8"
  );
  return listingPath;
}

function openUrls() {
  for (const url of Object.values(URLS)) {
    spawnSync("cmd", ["/c", "start", "", url], { shell: false });
  }
}

const listingPath = prepareAssets();
openUrls();

const guidePath = path.join(buildDir, "play-store-guide.txt");
writeFileSync(
  guidePath,
  [
    `${STORE_NAME} sur fiche Play existante (${PACKAGE})`,
    "=".repeat(55),
    "",
    "1. Fiche Play → renommer en « Loopi », coller les textes",
    `   ${listingPath}`,
    `   Icône : ${ICON_512}`,
    "",
    "2. Test interne → importer le nouvel AAB (com.toyswap.app)",
    "   apps/mobile/build/Loopi-v0.2.0-*.aab",
    "",
    "3. Soumission auto : npm run play:submit",
    "",
    `Compte de service : ${SERVICE_ACCOUNT}`,
  ].join("\n"),
  "utf8"
);

spawnSync("notepad.exe", [guidePath], { shell: false });
spawnSync(
  "powershell",
  ["-NoProfile", "-Command", `Set-Clipboard -Value (Get-Content -LiteralPath '${listingPath.replace(/'/g, "''")}' -Raw)`],
  { shell: true }
);

console.log("\n=== Loopi → fiche Play existante (com.toyswap.app) ===\n");
console.log("Guide :", guidePath);
console.log("Textes copiés dans le presse-papier.\n");
