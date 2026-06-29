#!/usr/bin/env node
/**
 * Finalise le test interne : vérifie la version, lien d'installation, ouvre Play Console.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createSign } from "node:crypto";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const buildDir = path.join(root, "apps/mobile/build");
const keyPath = path.join(root, "apps/mobile/google-play-service-account.json");
const packageName = "com.toyswap.app";
const testerEmail = "mika13daniels@gmail.com";
const DEV_ID = "5307970092118725578";

const aabCandidates = [
  path.join(buildDir, "eas-v24.aab"),
  path.join(buildDir, "toyswap-v0.2.0-code14.aab"),
];
const aabPath = aabCandidates.find((p) => existsSync(p));

const URLS = {
  versions: `https://play.google.com/console/u/0/developers/${DEV_ID}/app/${packageName}/tracks/internal-testing?tab=releases`,
  testers: `https://play.google.com/console/u/0/developers/${DEV_ID}/app/${packageName}/tracks/internal-testing?tab=testers`,
  storeListing: `https://play.google.com/console/u/0/developers/${DEV_ID}/app/${packageName}/store-presence/main-store-listing`,
};

async function getAccessToken() {
  const key = JSON.parse(readFileSync(keyPath, "utf8"));
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const input = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({
    iss: key.client_email,
    scope: "https://www.googleapis.com/auth/androidpublisher",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  })}`;
  const sign = createSign("RSA-SHA256");
  sign.update(input);
  const jwt = `${input}.${sign.sign(key.private_key, "base64url")}`;
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(JSON.stringify(data));
  return data.access_token;
}

async function getInternalTrack() {
  const token = await getAccessToken();
  const editRes = await fetch(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits`,
    { method: "POST", headers: { Authorization: `Bearer ${token}` } }
  );
  const edit = await editRes.json();
  if (!edit.id) throw new Error(JSON.stringify(edit));
  const trackRes = await fetch(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${edit.id}/tracks/internal`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const track = await trackRes.json();
  await fetch(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${edit.id}`,
    { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }
  );
  return track;
}

async function uploadInternalSharing() {
  if (!aabPath) throw new Error("AAB introuvable");
  const key = JSON.parse(readFileSync(keyPath, "utf8"));
  const token = await getAccessToken();
  const aab = readFileSync(aabPath);
  console.log("Upload partage interne (~1 min)…", path.basename(aabPath));
  const url = `https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/internalappsharing/${packageName}/artifacts/bundle?uploadType=media`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/octet-stream",
    },
    body: aab,
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`${res.status}: ${body.slice(0, 500)}`);
  return JSON.parse(body);
}

mkdirSync(buildDir, { recursive: true });

console.log("\n=== Loopi — Test interne Play ===\n");

const track = await getInternalTrack();
const release = track.releases?.[0];
const versionCode = release?.versionCodes?.[0] ?? "?";
console.log("✅ Version sur test interne :", release?.name ?? "?", `(code ${versionCode})`, "—", release?.status);

let installUrl = "";
try {
  const sharing = await uploadInternalSharing();
  installUrl = sharing.downloadUrl ?? "";
  console.log("\n✅ Lien d'installation direct (partage interne) :\n");
  console.log(installUrl);
} catch (e) {
  console.warn("\n⚠️  Partage interne :", e.message);
  console.warn("   Utilisez le lien d'adhésion test interne dans Play Console (onglet Testeurs).\n");
}

const outPath = path.join(buildDir, "play-install-instructions.txt");
const instructions = [
  "Loopi (com.toyswap.app) — Installer en test interne",
  "=".repeat(50),
  "",
  `Version Play : ${release?.name ?? "?"} (code ${versionCode}) — déjà publiée.`,
  "",
  "MÉTHODE A — Lien direct (le plus rapide)",
  installUrl || "(voir Play Console → Partage interne d'apps)",
  "→ Ouvrir sur le téléphone Android (Chrome), compte : " + testerEmail,
  "",
  "MÉTHODE B — Test interne classique",
  "1. " + URLS.testers,
  "2. Liste « Loopi testeurs » → ajouter : " + testerEmail,
  "3. Copier le lien d'adhésion → ouvrir sur le téléphone",
  "4. Accepter → Installer depuis le Play Store",
  "",
  "Renommer TOYSWAP → Loopi (fiche Play) :",
  URLS.storeListing,
  "",
].join("\n");

writeFileSync(outPath, instructions, "utf8");
console.log("\nInstructions enregistrées :", outPath);

for (const url of [URLS.testers, URLS.versions]) {
  spawnSync("cmd", ["/c", "start", "", url], { shell: false });
}

const csvPath = path.join(buildDir, "testers-loopi.csv");
writeFileSync(csvPath, `${testerEmail}\n`, "utf8");
spawnSync(
  "powershell",
  [
    "-NoProfile",
    "-Command",
    `Set-Clipboard -Value '${testerEmail.replace(/'/g, "''")}'`,
  ],
  { stdio: "inherit", shell: true }
);
spawnSync("explorer", [`/select,${csvPath}`], { shell: false });
console.log("\n→ E-mail copié dans le presse-papier :", testerEmail);
console.log("→ CSV généré, dossier ouvert dans l'explorateur :", csvPath);
console.log("\nDans la fenêtre Play (Testeurs) :");
console.log("  1. Nom : Loopi testeurs");
console.log("  2. « Importer un fichier CSV » → testers-loopi.csv");
console.log("     (ou Coller l'e-mail depuis le presse-papier)");
console.log("  3. Enregistrer → copier le lien d'adhésion");
