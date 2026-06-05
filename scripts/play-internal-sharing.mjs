#!/usr/bin/env node
/**
 * Upload AAB → lien d'installation direct (partage interne Google Play).
 */
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createSign } from "node:crypto";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const aabPath = path.join(root, "apps/mobile/build/Loopi-v0.2.0-code11.aab");
const key = JSON.parse(
  readFileSync(path.join(root, "apps/mobile/google-play-service-account.json"), "utf8")
);
const packageName = "com.toyswap.app";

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
  if (!res.ok) throw new Error(JSON.stringify(data));
  return data.access_token;
}

if (!existsSync(aabPath)) {
  console.error("AAB introuvable:", aabPath);
  process.exit(1);
}

console.log("Upload partage interne Play… (~1 min)");
const token = await getAccessToken();
const aab = readFileSync(aabPath);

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
if (!res.ok) {
  console.error("Erreur", res.status, body);
  process.exit(1);
}

const json = JSON.parse(body);
console.log("\n✅ Lien d'installation :\n");
console.log(json.downloadUrl);
console.log("\nOuvre ce lien sur ton telephone (Chrome), connecte avec ton Gmail Play Console.");
