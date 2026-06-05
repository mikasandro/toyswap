#!/usr/bin/env node
/**
 * Vérifie si un package Android existe côté Google Play API (compte lié au service account).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createSign } from "node:crypto";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const keyPath = path.join(root, "apps/mobile/google-play-service-account.json");
const packages = process.argv.slice(2).length
  ? process.argv.slice(2)
  : ["com.loopi.app", "com.toyswap.app"];

const key = JSON.parse(readFileSync(keyPath, "utf8"));

async function getAccessToken() {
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

function interpret(status, body) {
  if (status === 200 && body.id) {
    return "APP_EXISTS_ON_YOUR_ACCOUNT — le package est sur votre compte Play (accès API OK).";
  }
  if (status === 403) {
    return "PERMISSION_DENIED — app peut exister mais le compte de service n'y a pas accès, OU package inconnu de votre compte.";
  }
  if (status === 404) {
    return "NOT_FOUND — package absent de votre compte Play Developer.";
  }
  return `HTTP_${status} — ${JSON.stringify(body)}`;
}

const token = await getAccessToken();
console.log("Compte de service :", key.client_email);
console.log("");

for (const packageName of packages) {
  const res = await fetch(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits`,
    { method: "POST", headers: { Authorization: `Bearer ${token}` } }
  );
  const body = await res.json().catch(() => ({}));
  console.log(`=== ${packageName} ===`);
  console.log("Statut HTTP :", res.status);
  console.log("Interprétation :", interpret(res.status, body));
  if (body.id) {
    await fetch(
      `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${body.id}`,
      { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }
    );
  }
  console.log("");
}
