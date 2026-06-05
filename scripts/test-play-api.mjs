#!/usr/bin/env node
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createSign } from "node:crypto";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const keyPath = path.join(root, "apps/mobile/google-play-service-account.json");
const key = JSON.parse(readFileSync(keyPath, "utf8"));
const packageName = "com.toyswap.app";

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
  if (!res.ok) throw new Error(`Token: ${JSON.stringify(data)}`);
  return data.access_token;
}

const token = await getAccessToken();
const editRes = await fetch(
  `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits`,
  { method: "POST", headers: { Authorization: `Bearer ${token}` } }
);
const edit = await editRes.json();
if (!edit.id) {
  console.error("Edit failed:", edit);
  process.exit(1);
}
const editId = edit.id;
console.log("Edit OK:", editId);

for (const track of ["internal", "alpha", "beta", "production"]) {
  const res = await fetch(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${editId}/tracks/${track}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const body = await res.text();
  console.log(`\n=== ${track} (${res.status}) ===`);
  console.log(body.slice(0, 1500));
}

await fetch(
  `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${editId}`,
  { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }
);
