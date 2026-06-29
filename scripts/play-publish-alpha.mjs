#!/usr/bin/env node
/** Publie la release Alpha (test fermé) — tente completed puis halts avec instructions. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createSign } from "node:crypto";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const keyPath = path.join(root, "apps/mobile/google-play-service-account.json");
const packageName = "com.toyswap.app";
const DEV_ID = "5307970092118725578";
const VERSION_CODE = 41;
const VERSION_NAME = "0.2.5";
const RELEASE_NOTES =
  "Stripe mode TEST : paiements fictifs (carte 4242…). Barre navigation, Top Loopiz, alertes jouets sur Profil.";

const key = JSON.parse(readFileSync(keyPath, "utf8"));

async function getAccessToken() {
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
  if (!res.ok) throw new Error(`Token: ${JSON.stringify(data)}`);
  return data.access_token;
}

async function api(method, url, token, body) {
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text.slice(0, 800) };
  }
  return { ok: res.ok, status: res.status, json, text };
}

async function getAlphaTrack(token) {
  const editRes = await api(
    "POST",
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits`,
    token
  );
  const editId = editRes.json.id;
  const trackRes = await api(
    "GET",
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${editId}/tracks/alpha`,
    token
  );
  await api(
    "DELETE",
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${editId}`,
    token
  );
  return trackRes.json;
}

async function publishAlpha(token, status) {
  const editRes = await api(
    "POST",
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits`,
    token
  );
  if (!editRes.ok) throw new Error(`Edit: ${editRes.text}`);
  const editId = editRes.json.id;

  const trackRes = await api(
    "PUT",
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${editId}/tracks/alpha`,
    token,
    {
      track: "alpha",
      releases: [
        {
          name: VERSION_NAME,
          status,
          versionCodes: [VERSION_CODE],
          releaseNotes: [{ language: "fr-FR", text: RELEASE_NOTES }],
        },
      ],
    }
  );

  if (!trackRes.ok) {
    await api(
      "DELETE",
      `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${editId}`,
      token
    );
    return { ok: false, stage: "track", response: trackRes };
  }

  const commitRes = await api(
    "POST",
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${editId}:commit`,
    token
  );

  return { ok: commitRes.ok, stage: "commit", status, response: commitRes };
}

console.log("\n=== Loopi — Publication Alpha (test fermé) ===\n");

const token = await getAccessToken();
const before = await getAlphaTrack(token);
const currentStatus = before.releases?.[0]?.status ?? "absent";
console.log("Statut actuel Alpha :", currentStatus, `(v${VERSION_NAME} / ${VERSION_CODE})`);

if (currentStatus === "completed") {
  console.log("✅ Déjà publiée — rien à faire.");
  process.exit(0);
}

for (const status of ["completed", "inProgress"]) {
  console.log(`\nTentative publication (status: ${status})…`);
  const result = await publishAlpha(token, status);
  if (result.ok) {
    const after = await getAlphaTrack(token);
    console.log(`✅ Release Alpha publiée (${status})`);
    console.log("Nouveau statut :", after.releases?.[0]?.status);
    console.log("\nLien testeurs (actif après approbation Google) :");
    console.log(`https://play.google.com/apps/testing/${packageName}`);
    process.exit(0);
  }
  console.log(`❌ ${result.stage} ${result.response.status}:`, result.response.text.slice(0, 300));
}

console.log("\n⚠️  L'API ne peut pas finaliser la publication (app Play Console en brouillon).");
console.log("→ Action manuelle requise dans le navigateur :\n");
console.log("   1. Tests fermés → Alpha → Versions");
console.log("   2. Release 0.2.5 (37) → Examiner la release");
console.log("   3. Démarrer le déploiement / Envoyer pour examen\n");

const url = `https://play.google.com/console/u/0/developers/${DEV_ID}/app/${packageName}/tracks/closed-testing?tab=releases`;
spawnSync("cmd", ["/c", "start", "", url], { shell: false });
process.exit(1);
