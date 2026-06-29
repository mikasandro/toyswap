#!/usr/bin/env node
/**
 * Ouvre Play Console + guide autofill pour finaliser la publication production Loopi.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const buildDir = path.join(root, "apps/mobile/build");
mkdirSync(buildDir, { recursive: true });

const DEV_ID = "5307970092118725578";
const PACKAGE = "com.toyswap.app";
const PRIVACY_URL = "https://toyswap.vercel.app/privacy";
const SERVICE_ACCOUNT = "eas-play-submit@toyswap-play.iam.gserviceaccount.com";

const URLS = [
  `https://play.google.com/console/u/0/developers/${DEV_ID}/app/${PACKAGE}/app-dashboard`,
  `https://play.google.com/console/u/0/developers/${DEV_ID}/app/${PACKAGE}/store-presence/main-store-listing`,
  `https://play.google.com/console/u/0/developers/${DEV_ID}/app/${PACKAGE}/app-content/privacy-policy`,
  `https://play.google.com/console/u/0/developers/${DEV_ID}/app/${PACKAGE}/app-content/data-privacy-security`,
  `https://play.google.com/console/u/0/developers/${DEV_ID}/app/${PACKAGE}/app-content/target-audience`,
  `https://play.google.com/console/u/0/developers/${DEV_ID}/app/${PACKAGE}/app-content/ratings`,
  "https://play.google.com/console/users-and-permissions",
  `https://play.google.com/console/u/0/developers/${DEV_ID}/app/${PACKAGE}/tracks/production`,
];

const AUTOFILL = `Loopi — Valeurs à coller dans Play Console
=============================================

POLITIQUE DE CONFIDENTIALITÉ
${PRIVACY_URL}

PUBLIC CIBLE
- L'app ne s'adresse PAS aux enfants seuls
- Public : parents et tuteurs légaux (18+)

SÉCURITÉ DES DONNÉES
Collecte : e-mail, nom, photos (annonces), position (ville), identifiants push
Tiers : Supabase, Stripe, transporteurs colis
Chiffrement en transit : oui
Suppression : contact.loopi13@gmail.com

PERMISSIONS COMPTE DE SERVICE
${SERVICE_ACCOUNT}
☑ Gérer les versions de production
☑ Modifier la fiche Play Store

VERSION PRÊTE : 0.2.2 (code 33) — test interne actif
`;

const autofillPath = path.join(buildDir, "play-console-autofill.txt");
writeFileSync(autofillPath, AUTOFILL, "utf8");

for (const url of URLS) {
  spawnSync("cmd", ["/c", "start", "", url], { shell: false });
}

spawnSync("powershell", ["-NoProfile", "-Command", `Set-Clipboard -Value '${PRIVACY_URL}'`], {
  shell: true,
});
spawnSync("notepad.exe", [autofillPath], { shell: false, detached: true, stdio: "ignore" });

console.log("\n=== Play Console — onglets ouverts ===");
console.log("Privacy URL copiée :", PRIVACY_URL);
console.log("Guide :", autofillPath);
