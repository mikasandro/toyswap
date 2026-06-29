#!/usr/bin/env node
/**
 * Invite des admins Play Console via l'API users.create.
 * Usage: node scripts/play-invite-admins.mjs [email...]
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createSign } from "node:crypto";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const keyPath = path.join(root, "apps/mobile/google-play-service-account.json");
const DEVELOPER_ID = "5307970092118725578";
const PACKAGE_NAME = "com.toyswap.app";

const DEFAULT_ADMINS = [
  "mika13daniels@gmail.com",
  "michael.winna13@gmail.com",
];

const ADMIN_PERMISSIONS = ["CAN_MANAGE_PERMISSIONS_GLOBAL"];

const emails = process.argv.slice(2).filter((a) => a.includes("@"));
const targets = emails.length > 0 ? emails : DEFAULT_ADMINS;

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

async function inviteAdmin(token, email) {
  const url = `https://androidpublisher.googleapis.com/androidpublisher/v3/developers/${DEVELOPER_ID}/users`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email,
      developerAccountPermissions: ADMIN_PERMISSIONS,
    }),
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

console.log("\n=== Loopi — Invitation admins Play Console ===\n");

const token = await getAccessToken();
let okCount = 0;

for (const email of targets) {
  const result = await inviteAdmin(token, email);
  if (result.ok) {
    okCount += 1;
    const state = result.json.accessState ?? "?";
    console.log(`✅ ${email} — ${state}`);
  } else {
    console.log(`❌ ${email} (${result.status})`);
    console.log("   ", result.text.slice(0, 400));
  }
}

console.log(`\n${okCount}/${targets.length} invitation(s) envoyée(s).`);
console.log("\nChaque personne doit accepter l'e-mail Google Play Console.");

if (okCount < targets.length) {
  console.log("\n→ Invitation manuelle : https://play.google.com/console/users-and-permissions");
  spawnSync("cmd", ["/c", "start", "", "https://play.google.com/console/users-and-permissions"], {
    shell: false,
  });
  process.exit(1);
}

spawnSync("cmd", ["/c", "start", "", "https://play.google.com/console/users-and-permissions"], {
  shell: false,
});
