#!/usr/bin/env node
/**
 * Crée la fiche Play Store Loopi (com.loopi.app) — guide + assets + AAB.
 * La création initiale de l'app reste manuelle dans Play Console (limitation Google).
 */
import { spawnSync } from "node:child_process";
import { createWriteStream, existsSync, mkdirSync, copyFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pipeline } from "node:stream/promises";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const mobileDir = path.join(root, "apps/mobile");
const buildDir = path.join(mobileDir, "build");
const assetsDir = path.join(mobileDir, "assets");

const DEV_ID = "5307970092118725578";
const PACKAGE = "com.loopi.app";
const APP_NAME = "Loopi";
const PRIVACY_URL = "https://toyswap.vercel.app/privacy";
const SERVICE_ACCOUNT = "eas-play-submit@toyswap-play.iam.gserviceaccount.com";
const AAB_URL =
  process.env.LOOPI_AAB_URL ??
  "https://expo.dev/artifacts/eas/fyAsrA4tXzazASKPa3eM8w.aab";
const AAB_PATH = path.join(buildDir, "Loopi-v0.2.0-code2.aab");
const ICON_512 = path.join(buildDir, "play-store-icon-512.png");

const SHORT_DESCRIPTION =
  "Échange et don de jouets entre parents — zéro euro entre particuliers.";

const FULL_DESCRIPTION = `Loopi est l'app qui permet aux parents d'échanger ou de donner des jouets entre eux, sans aucun paiement entre particuliers.

Pourquoi Loopi ?
• Zéro euro entre parents : pas de prix, pas de négociation
• Économie circulaire : donnez une seconde vie aux jouets
• Communauté de confiance : profils, validation mutuelle, suivi colis
• Points et badges : gagnez des Loopiz à chaque échange réussi

Comment ça marche ?
1. Inscrivez-vous et publiez vos jouets en quelques photos
2. Parcourez le catalogue près de chez vous (filtres âge, catégorie, distance)
3. Proposez un échange ou un don en toute simplicité

Loopi s'adresse aux parents et tuteurs légaux. L'application n'est pas destinée à être utilisée directement par des enfants sans supervision d'un adulte.

Politique de confidentialité : ${PRIVACY_URL}
Contact : contact.loopi13@gmail.com`;

const URLS = {
  createApp: `https://play.google.com/console/u/0/developers/${DEV_ID}/app/create`,
  appList: `https://play.google.com/console/u/0/developers/${DEV_ID}/app/list`,
  inviteUser: "https://play.google.com/console/users-and-permissions",
  privacyPolicy: "https://play.google.com/console/app/app-content/privacy-policy",
  storeListing: "https://play.google.com/console/app/store-presence/main-store-listing",
  internalTest: "https://play.google.com/console/app/tracks/internal-testing",
};

async function downloadAab() {
  mkdirSync(buildDir, { recursive: true });
  if (existsSync(AAB_PATH)) {
    console.log("✅ AAB déjà présent :", AAB_PATH);
    return;
  }
  console.log("⬇️  Téléchargement AAB Expo…");
  const res = await fetch(AAB_URL, { redirect: "follow" });
  if (!res.ok) {
    throw new Error(`Téléchargement AAB échoué (${res.status}) : ${AAB_URL}`);
  }
  await pipeline(res.body, createWriteStream(AAB_PATH));
  console.log("✅ AAB enregistré :", AAB_PATH);
}

function prepareIcon() {
  mkdirSync(buildDir, { recursive: true });
  const source = path.join(assetsDir, "icon-1024.png");
  if (!existsSync(source)) {
    console.warn("⚠️  icon-1024.png introuvable — uploadez l'icône manuellement.");
    return;
  }
  copyFileSync(source, ICON_512);
  console.log("✅ Icône Play (512+) copiée :", ICON_512);
}

function writeListingFile() {
  const out = path.join(buildDir, "play-store-listing.txt");
  writeFileSync(
    out,
    [
      `Nom de l'application : ${APP_NAME}`,
      `Package Android : ${PACKAGE}`,
      `Politique de confidentialité : ${PRIVACY_URL}`,
      "",
      "— Description courte (max 80 car.) —",
      SHORT_DESCRIPTION,
      "",
      "— Description complète —",
      FULL_DESCRIPTION,
    ].join("\n"),
    "utf8"
  );
  console.log("✅ Textes fiche Play :", out);
  return out;
}

function openUrls() {
  for (const url of [URLS.createApp, URLS.privacyPolicy, URLS.storeListing, URLS.internalTest]) {
    spawnSync("cmd", ["/c", "start", "", url], { shell: false });
  }
}

function showGuide(listingPath, aabPath) {
  const guidePath = path.join(buildDir, "play-store-guide.txt");
  const guide = [
    `${APP_NAME} — Créer la fiche Play Store (${PACKAGE})`,
    "=".repeat(60),
    "",
    "ÉTAPE 1 — Créer l'application",
    URLS.createApp,
    "• Nom : Loopi",
    "• Langue : Français (France)",
    "• Application (pas jeu) · Gratuit",
    "",
    "ÉTAPE 2 — Contenu de l'application (Tableau de bord)",
    "Complétez toutes les sections obligatoires, dont :",
    `• Politique de confidentialité : ${PRIVACY_URL}`,
    "",
    "ÉTAPE 3 — Fiche Play (Présence sur le Play Store)",
    "Textes à coller : voir play-store-listing.txt",
    `Icône 512 px : ${ICON_512}`,
    "",
    "ÉTAPE 4 — Test interne > Créer une version",
    `Importer l'AAB : ${aabPath}`,
    "",
    "ÉTAPE 5 — Utilisateurs et autorisations",
    URLS.inviteUser,
    `Inviter : ${SERVICE_ACCOUNT}`,
    "Permissions : voir infos app + publier sur pistes de test",
    "Applications : cocher Loopi",
    "",
    "ÉTAPE 6 — Soumission automatique (après étapes 1-5)",
    "  npm run play:submit",
  ].join("\n");

  writeFileSync(guidePath, guide, "utf8");
  console.log("✅ Guide pas-à-pas :", guidePath);

  spawnSync("notepad.exe", [guidePath], { shell: false });
  spawnSync(
    "powershell",
    [
      "-NoProfile",
      "-Command",
      `Set-Clipboard -Value '${SERVICE_ACCOUNT}'; Set-Clipboard -Value (Get-Content -LiteralPath '${listingPath.replace(/'/g, "''")}' -Raw)`,
    ],
    { shell: true }
  );
  console.log("📋 Description complète copiée dans le presse-papier.");
  console.log("📋 Relancez play:create pour recopier le compte de service si besoin.");
}

console.log(`\n=== ${APP_NAME} — Nouvelle fiche Google Play ===\n`);
console.log("Package :", PACKAGE);
console.log("Privacy :", PRIVACY_URL, "(loopi.vercel.app pas encore actif)\n");

await downloadAab();
prepareIcon();
const listingPath = writeListingFile();
openUrls();
showGuide(listingPath, AAB_PATH);

console.log("\nQuand la fiche est créée et l'AAB importé en test interne :");
console.log("  npm run play:submit\n");
