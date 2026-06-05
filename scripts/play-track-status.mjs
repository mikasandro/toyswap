#!/usr/bin/env node
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createSign } from "node:crypto";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const key = JSON.parse(
  readFileSync(path.join(root, "apps/mobile/google-play-service-account.json"), "utf8")
);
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
  if (!res.ok) throw new Error(JSON.stringify(data));
  return data.access_token;
}

const token = await getAccessToken();
const tracks = ["internal", "alpha", "beta", "production"];
for (const track of tracks) {
  const url = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/tracks/${track}?releaseStatus=completed`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  const body = await res.text();
  console.log(`\n=== ${track} (${res.status}) ===`);
  console.log(body.slice(0, 1200));
}
