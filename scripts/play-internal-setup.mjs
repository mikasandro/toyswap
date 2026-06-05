#!/usr/bin/env node
/**
 * Ouvre Play Console + presse-papier pour finaliser test interne Loopi.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createSign } from "node:crypto";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const devId = "5307970092118725578";
const privacyUrl = "https://loopi.vercel.app/privacy";
const testerEmail = "mika13daniels@gmail.com";
const packageName = "com.toyswap.app";

const urls = [
  `https://play.google.com/console/u/0/developers/${devId}/app/list`,
  "https://play.google.com/console/app/app-content/privacy-policy",
  "https://play.google.com/console/app/users-and-permissions/test-users",
];

async function getAccessToken() {
  const key = JSON.parse(
    readFileSync(path.join(root, "apps/mobile/google-play-service-account.json"), "utf8")
  );
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const claim = Buffer.from(
    JSON.stringify({
      iss: key.client_email,
      scope: "https://www.googleapis.com/auth/androidpublisher",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    })
  ).toString("base64url");
  const input = `${header}.${claim}`;
  const sign = createSign("RSA-SHA256");
  sign.update(input);
  const signature = sign.sign(key.private_key, "base64url");
  const jwt = `${input}.${signature}`;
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

let trackInfo = "";
try {
  const token = await getAccessToken();
  const editRes = await fetch(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits`,
    { method: "POST", headers: { Authorization: `Bearer ${token}` } }
  );
  const edit = await editRes.json();
  if (edit.id) {
    const trackRes = await fetch(
      `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${edit.id}/tracks/internal`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    trackInfo = (await trackRes.text()).slice(0, 600);
    await fetch(
      `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${edit.id}`,
      { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }
    );
  }
} catch (e) {
  trackInfo = String(e);
}

for (const url of urls) {
  spawnSync("cmd", ["/c", "start", "", url], { shell: false });
}

const ps = `
Set-Clipboard -Value '${privacyUrl}'
Add-Type -AssemblyName Microsoft.VisualBasic
$msg = @"
Loopi — 3 etapes (connecte)

ETAPE 1 — Politique de confidentialite (page ouverte)
Ctrl+V puis Enregistrer :
${privacyUrl}

ETAPE 2 — Ouvre Loopi > Test interne > Testeurs
Ajoute : ${testerEmail}

ETAPE 3 — Test interne > onglet Releases
Publie la version code 11 si pas encore fait
Copie le lien de test interne

Track API (info) :
${trackInfo.replace(/"/g, "'")}

Clique OK quand termine.
"@
[void][Microsoft.VisualBasic.Interaction]::MsgBox($msg, [Microsoft.VisualBasic.MsgBoxStyle]::Information, 'Loopi Play Console')
Set-Clipboard -Value '${testerEmail}'
`;

spawnSync("powershell", ["-NoProfile", "-Command", ps], { stdio: "inherit", shell: true });
console.log("\nPrivacy URL (copie) :", privacyUrl);
console.log("Testeur (presse-papier apres OK) :", testerEmail);
