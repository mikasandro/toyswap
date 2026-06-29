#!/usr/bin/env node
/**
 * Finalise la fiche Play Store via API + tente publication production (v33).
 */
import {
  copyFileSync,
  createReadStream,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createSign } from "node:crypto";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const mobileDir = path.join(root, "apps/mobile");
const buildDir = path.join(mobileDir, "build");
const keyPath = path.join(mobileDir, "google-play-service-account.json");
const packageName = "com.toyswap.app";
const versionCode = 37;
const versionName = "0.2.5";
const language = "fr-FR";

const SHORT_DESCRIPTION =
  "Échange et don de jouets entre parents — zéro euro entre particuliers.";
const FULL_DESCRIPTION = `Loopi est l'app qui permet aux parents d'échanger ou de donner des jouets entre eux, sans aucun paiement entre particuliers.

Pourquoi Loopi ?
• Zéro euro entre parents : pas de prix, pas de négociation
• Économie circulaire : donnez une seconde vie aux jouets
• Communauté de confiance : profils, validation mutuelle, suivi colis
• Points et badges : gagnez des Loopiz à chaque échange réussi

Comment ça marche ?
1. Inscrivez-vous et publiez vos jouets en quelques photos
2. Parcourez le catalogue près de chez vous
3. Proposez un échange ou un don en toute simplicité

Loopi s'adresse aux parents et tuteurs légaux.

Politique de confidentialité : https://toyswap.vercel.app/privacy
Contact : contact.loopi13@gmail.com`;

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

function uploadImage(token, editId, imageType, filePath) {
  const size = statSync(filePath).size;
  const ext = path.extname(filePath).toLowerCase();
  const mime =
    ext === ".png" ? "image/png" : ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" : "image/png";
  const url = `https://www.googleapis.com/upload/androidpublisher/v3/applications/${packageName}/edits/${editId}/listings/${language}/${imageType}?uploadType=media`;
  return new Promise((resolve, reject) => {
    const stream = createReadStream(filePath);
    const chunks = [];
    stream.on("data", (c) => chunks.push(c));
    stream.on("error", reject);
    stream.on("end", async () => {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": mime,
            "Content-Length": String(size),
          },
          body: Buffer.concat(chunks),
        });
        const text = await res.text();
        if (!res.ok) {
          reject(new Error(`${imageType} upload ${res.status}: ${text.slice(0, 600)}`));
          return;
        }
        resolve(JSON.parse(text));
      } catch (e) {
        reject(e);
      }
    });
  });
}

function prepareAssets() {
  mkdirSync(buildDir, { recursive: true });
  const iconSrc = path.join(mobileDir, "assets/icon-1024.png");
  const icon512 = path.join(buildDir, "play-store-icon-512.png");
  if (existsSync(iconSrc)) copyFileSync(iconSrc, icon512);
  const screenshotDir = path.join(mobileDir, "play-store/screenshots");
  const screenshots = existsSync(screenshotDir)
    ? readdirSync(screenshotDir)
        .filter((f) => /\.(png|jpe?g)$/i.test(f))
        .sort()
        .map((f) => path.join(screenshotDir, f))
    : [];
  if (screenshots.length === 0) {
    screenshots.push(
      ...[
        path.join(mobileDir, "play-store/capture-ecran-1.png"),
        path.join(mobileDir, "play-store/capture-ecran-2.png"),
      ].filter((p) => existsSync(p))
    );
  }
  return { icon512, screenshots };
}

const token = await getAccessToken();
const { icon512, screenshots } = prepareAssets();

console.log("=== Loopi — Finalisation Play Store (API) ===\n");
console.log("Compte :", key.client_email);
console.log("Package :", packageName);
console.log("");

const editRes = await api(
  "POST",
  `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits`,
  token
);
if (!editRes.ok) throw new Error(`Edit: ${editRes.text}`);
const editId = editRes.json.id;
console.log("Edit créé :", editId);

const detailsRes = await api(
  "PUT",
  `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${editId}/details`,
  token,
  {
    defaultLanguage: language,
    contactEmail: "contact.loopi13@gmail.com",
    contactWebsite: "https://toyswap.vercel.app",
  }
);
console.log(
  detailsRes.ok ? "✅ Détails app (email, site, langue)" : "⚠️ Détails app",
  detailsRes.status,
  detailsRes.ok ? "" : detailsRes.text.slice(0, 300)
);

const listingRes = await api(
  "PUT",
  `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${editId}/listings/${language}`,
  token,
  {
    language,
    title: "Loopi",
    shortDescription: SHORT_DESCRIPTION,
    fullDescription: FULL_DESCRIPTION,
  }
);
console.log(
  listingRes.ok ? "✅ Fiche Play Store (fr-FR)" : "⚠️ Fiche Play Store",
  listingRes.status,
  listingRes.ok ? "" : listingRes.text.slice(0, 300)
);

if (existsSync(icon512)) {
  try {
    await uploadImage(token, editId, "icon", icon512);
    console.log("✅ Icône 512 uploadée");
  } catch (e) {
    console.log("⚠️ Icône :", e.message);
  }
} else {
  console.log("⚠️ Icône 512 absente");
}

for (const shot of screenshots.slice(0, 4)) {
  try {
    await uploadImage(token, editId, "phoneScreenshots", shot);
    console.log("✅ Capture :", path.basename(shot));
  } catch (e) {
    console.log("⚠️ Capture", path.basename(shot), ":", e.message.slice(0, 120));
  }
}

const commitListingRes = await api(
  "POST",
  `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${editId}:commit`,
  token
);
if (commitListingRes.ok) {
  console.log("\n✅ Fiche Play Store commitée (textes + visuels)");
} else {
  console.log("\n❌ Commit fiche échoué :", commitListingRes.status, commitListingRes.text.slice(0, 600));
  await api(
    "DELETE",
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${editId}`,
    token
  );
  process.exit(1);
}

// Piste production dans un edit séparé
const edit2Res = await api(
  "POST",
  `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits`,
  token
);
const edit2Id = edit2Res.json.id;
const prodRes = await api(
  "PUT",
  `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${edit2Id}/tracks/production`,
  token,
  {
    track: "production",
    releases: [
      {
        name: versionName,
        status: "draft",
        versionCodes: [versionCode],
        releaseNotes: [
          {
            language: "fr-FR",
            text: "Conformité Play Store : sélecteur photo Android (sans accès étendu à la galerie).",
          },
        ],
      },
    ],
  }
);
let productionOk = false;
if (prodRes.ok) {
  const commitProdRes = await api(
    "POST",
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${edit2Id}:commit`,
    token
  );
  productionOk = commitProdRes.ok;
  console.log(
    productionOk ? `✅ Production brouillon v${versionCode} commité` : "⚠️ Commit production",
    commitProdRes.status,
    productionOk ? "" : commitProdRes.text.slice(0, 400)
  );
} else {
  console.log("⚠️ Piste production bloquée :", prodRes.status, prodRes.text.slice(0, 400));
  await api(
    "DELETE",
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${edit2Id}`,
    token
  );
}

// Vérification finale
const verifyEdit = await api(
  "POST",
  `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits`,
  token
);
const verifyId = verifyEdit.json.id;
const listingGet = await api(
  "GET",
  `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${verifyId}/listings/${language}`,
  token
);
const prodGet = await api(
  "GET",
  `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${verifyId}/tracks/production`,
  token
);
await api(
  "DELETE",
  `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${verifyId}`,
  token
);

console.log("\n=== Vérification ===");
console.log("Titre fiche :", listingGet.json?.title ?? "—");
console.log("Production :", productionOk ? `brouillon v${versionCode}` : "bloquée (Play Console requis)");
console.log("Track production :", JSON.stringify(prodGet.json, null, 2));
