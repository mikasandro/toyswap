#!/usr/bin/env node
/**
 * Upload un .aab sur la piste test interne (com.toyswap.app).
 * Usage: node scripts/upload-play-internal.mjs [chemin-vers.aab]
 */
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createSign } from "node:crypto";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const keyPath = path.join(root, "apps/mobile/google-play-service-account.json");
const packageName = "com.toyswap.app";
const defaultAab = path.join(root, "apps/mobile/build/Loopi-v0.2.0-code2.aab");
const aabPath = path.resolve(process.argv[2] ?? defaultAab);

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

async function apiJson(method, url, token, body) {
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
    json = { raw: text.slice(0, 500) };
  }
  if (!res.ok) {
    const err = new Error(`${method} ${url} → ${res.status}: ${text.slice(0, 800)}`);
    err.status = res.status;
    err.body = json;
    throw err;
  }
  return json;
}

function uploadBundle(token, editId, aabPath) {
  const size = statSync(aabPath).size;
  const url = `https://www.googleapis.com/upload/androidpublisher/v3/applications/${packageName}/edits/${editId}/bundles?uploadType=media`;
  return new Promise((resolve, reject) => {
    const stream = createReadStream(aabPath);
    const chunks = [];
    stream.on("data", (c) => chunks.push(c));
    stream.on("error", reject);
    stream.on("end", async () => {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/octet-stream",
            "Content-Length": String(size),
          },
          body: Buffer.concat(chunks),
        });
        const text = await res.text();
        if (!res.ok) {
          reject(new Error(`Upload bundle ${res.status}: ${text.slice(0, 800)}`));
          return;
        }
        resolve(JSON.parse(text));
      } catch (e) {
        reject(e);
      }
    });
  });
}

if (!existsSync(aabPath)) {
  console.error("AAB introuvable:", aabPath);
  process.exit(1);
}

console.log("Package:", packageName);
console.log("AAB:", aabPath);
console.log("Taille:", (statSync(aabPath).size / 1024 / 1024).toFixed(1), "Mo");
console.log("Compte:", key.client_email);
console.log("");

const token = await getAccessToken();
const edit = await apiJson(
  "POST",
  `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits`,
  token
);
const editId = edit.id;
console.log("Edit créé:", editId);

console.log("Upload du bundle… (peut prendre 1–3 min)");
const bundle = await uploadBundle(token, editId, aabPath);
const versionCode = String(bundle.versionCode);
console.log("Bundle uploadé — versionCode:", versionCode);

await apiJson(
  "PUT",
  `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${editId}/tracks/internal`,
  token,
  {
    track: "internal",
    releases: [
      {
        name: "0.2.0",
        status: "completed",
        versionCodes: [versionCode],
      },
    ],
  }
);
console.log("Piste internal mise à jour");

const commit = await apiJson(
  "POST",
  `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${editId}:commit`,
  token
);
console.log("\n✅ Version publiée sur test interne");
console.log(JSON.stringify(commit, null, 2));
