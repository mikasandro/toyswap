#!/usr/bin/env node
/**
 * Crée ou met à jour une release Play Store à partir d'un bundle déjà uploadé.
 * Usage:
 *   node scripts/play-create-release.mjs internal
 *   node scripts/play-create-release.mjs alpha
 *   node scripts/play-create-release.mjs production
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createSign } from "node:crypto";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const keyPath = path.join(root, "apps/mobile/google-play-service-account.json");
const packageName = "com.toyswap.app";
const DEV_ID = "5307970092118725578";

const VERSION_CODE = 43;
const VERSION_NAME = "0.2.5";
const RELEASE_NOTES =
  "Modèle don uniquement (MR + main propre), quota 5 dons gratuits, abonnement 2,99 €/mois, avis et notes.";

const trackArg = (process.argv[2] ?? "internal").toLowerCase();
const draftArg = process.argv.includes("--draft");
const TRACKS = new Set(["internal", "alpha", "beta", "production"]);
const track = TRACKS.has(trackArg) ? trackArg : "internal";
const preferredStatus = draftArg
  ? "draft"
  : track === "production"
    ? "draft"
    : "completed";

async function commitTrackRelease(token, editId, status) {
  const trackRes = await api(
    "PUT",
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${editId}/tracks/${track}`,
    token,
    {
      track,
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
    return { ok: false, stage: "track", trackRes };
  }

  const commitRes = await api(
    "POST",
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${editId}:commit`,
    token
  );

  return { ok: commitRes.ok, stage: "commit", trackRes, commitRes, status };
}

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

console.log(`\n=== Loopi — Release ${track} (v${VERSION_NAME} / code ${VERSION_CODE}) ===\n`);

const token = await getAccessToken();
const editRes = await api(
  "POST",
  `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits`,
  token
);
if (!editRes.ok) throw new Error(`Edit: ${editRes.text}`);
const editId = editRes.json.id;
console.log("Edit:", editId);

const bundlesRes = await api(
  "GET",
  `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${editId}/bundles`,
  token
);
const hasBundle = bundlesRes.json.bundles?.some(
  (b) => Number(b.versionCode) === VERSION_CODE
);
console.log(
  hasBundle
    ? `✅ Bundle ${VERSION_CODE} disponible`
    : `⚠️ Bundle ${VERSION_CODE} absent de l'edit (utilisation du code déjà uploadé)`
);

const trackRes = await commitTrackRelease(token, editId, preferredStatus);

let finalStatus = preferredStatus;
let result = trackRes;

if (
  !result.ok &&
  result.stage === "commit" &&
  preferredStatus === "completed" &&
  result.commitRes?.text?.includes("draft app")
) {
  console.log("⚠️ App en brouillon Play Console → release en statut draft");
  const editRetry = await api(
    "POST",
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits`,
    token
  );
  if (!editRetry.ok) throw new Error(`Edit: ${editRetry.text}`);
  result = await commitTrackRelease(token, editRetry.json.id, "draft");
  finalStatus = "draft";
}

if (!result.ok) {
  const failed = result.stage === "track" ? result.trackRes : result.commitRes;
  console.error(`❌ Release ${track} refusée (${failed.status})`);
  console.error(failed.text.slice(0, 1000));
  process.exit(1);
}

console.log(`✅ Release ${track} ${finalStatus} — v${VERSION_NAME} (code ${VERSION_CODE})`);

const verifyEdit = await api(
  "POST",
  `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits`,
  token
);
const verifyId = verifyEdit.json.id;
const verifyTrack = await api(
  "GET",
  `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${verifyId}/tracks/${track}`,
  token
);
await api(
  "DELETE",
  `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${verifyId}`,
  token
);
console.log("\nVérification:", JSON.stringify(verifyTrack.json, null, 2));

const trackConsolePath =
  track === "production"
    ? "tracks/production"
    : track === "alpha"
      ? "tracks/closed-testing"
      : track === "beta"
        ? "tracks/open-testing"
        : "tracks/internal-testing?tab=releases";

const urls = [
  `https://play.google.com/console/u/0/developers/${DEV_ID}/app/${packageName}/${trackConsolePath}`,
  `https://play.google.com/console/u/0/developers/${DEV_ID}/app/${packageName}/tracks/closed-testing?tab=testers`,
];

for (const url of urls) {
  spawnSync("cmd", ["/c", "start", "", url], { shell: false });
}

console.log("\n→ Play Console ouvert dans le navigateur.");
