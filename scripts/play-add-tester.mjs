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
const testerEmail = "mika13daniels@gmail.com";

async function token() {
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

const accessToken = await token();
const edit = await (
  await fetch(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits`,
    { method: "POST", headers: { Authorization: `Bearer ${accessToken}` } }
  )
).json();

const editId = edit.id;
console.log("editId:", editId);

// Google Play API ne supporte PAS les e-mails individuels — seulement googleGroups
const attempt = await fetch(
  `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${editId}/testers/internal`,
  {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ googleGroups: [testerEmail] }),
  }
);
console.log("testers PUT", attempt.status, await attempt.text());

await fetch(
  `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${editId}`,
  { method: "DELETE", headers: { Authorization: `Bearer ${accessToken}` } }
);
