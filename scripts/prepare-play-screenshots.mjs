#!/usr/bin/env node
/**
 * Prépare les captures d'écran pour Play Console :
 * - PNG ou JPEG, max 8 Mo
 * - ratio 9:16 (portrait) ou 16:9 (paysage)
 * - chaque côté entre 320 px et 3 840 px
 * - promotion Play : min. 4 captures, chaque côté ≥ 1 080 px
 *
 * Usage :
 *   node scripts/prepare-play-screenshots.mjs [fichier.png ...]
 *   node scripts/prepare-play-screenshots.mjs --from-cursor
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "apps/mobile/play-store/screenshots");
const cursorAssetsDir =
  "C:/Users/mika_/.cursor/projects/c-Users-mika-OneDrive-Bureau-toyswap/assets";

const TARGET_W = 1080;
const TARGET_H = 1920;
const MAX_BYTES = 8 * 1024 * 1024;
const MIN_SIDE = 320;
const MAX_SIDE = 3840;
/** Promotion Play Store : au moins 4 captures, min. 1080×1080 px chacune */
const PROMO_MIN_SIDE = 1080;
const PROMO_MIN_COUNT = 4;

const LABELS = {
  "content-6980ee6d": "01-recherche-accueil",
  "preview-image-63f37c33": "02-badges-loopiz",
  "preview-image-0a9dad52": "03-match-buzz",
  "preview-image-23a244c3": "04-premium",
  "0-4a996b1b": "05-profil",
};

function isPortraitRatio(w, h) {
  const r = w / h;
  const nineSixteen = 9 / 16;
  const sixteenNine = 16 / 9;
  return Math.abs(r - nineSixteen) < 0.08 || Math.abs(r - sixteenNine) < 0.08 || r < 1;
}

function validateMeta(w, h, bytes) {
  const issues = [];
  if (w < MIN_SIDE || h < MIN_SIDE) issues.push(`côté trop petit (${w}×${h}, min ${MIN_SIDE})`);
  if (w > MAX_SIDE || h > MAX_SIDE) issues.push(`côté trop grand (${w}×${h}, max ${MAX_SIDE})`);
  if (bytes > MAX_BYTES) issues.push(`fichier > 8 Mo (${(bytes / 1024 / 1024).toFixed(2)} Mo)`);
  const r = w / h;
  const okRatio =
    Math.abs(r - 9 / 16) < 0.08 ||
    Math.abs(r - 16 / 9) < 0.08 ||
    Math.abs(r - 2 / 3) < 0.06;
  if (!okRatio && !isPortraitRatio(w, h)) {
    issues.push(`ratio ${r.toFixed(3)} — sera recadré en 9:16`);
  }
  return issues;
}

async function sampleEdgeColor(inputPath) {
  const { data } = await sharp(inputPath)
    .extract({ left: 0, top: 0, width: 1, height: 1 })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const [r, g, b] = data;
  return { r, g, b, alpha: 1 };
}

async function prepareScreenshot(inputPath, outputName) {
  const meta = await sharp(inputPath).metadata();
  const bytes = statSync(inputPath).size;
  const issues = validateMeta(meta.width, meta.height, bytes);

  if (meta.width < 320 || meta.height < 320) {
    return {
      ok: false,
      outputName,
      issues: [
        `résolution insuffisante (${meta.width}×${meta.height}) — min. 320 px par côté (1080 px recommandé pour la promotion)`,
      ],
    };
  }

  const edge = await sampleEdgeColor(inputPath);
  const bg = { ...edge, alpha: 1 };

  const resized = await sharp(inputPath)
    .resize(TARGET_W, TARGET_H, {
      fit: "contain",
      background: bg,
      kernel: sharp.kernel.lanczos3,
    })
    .png({ compressionLevel: 9 })
    .toBuffer();

  let quality = 92;
  let final = resized;
  while (final.length > MAX_BYTES && quality > 50) {
    final = await sharp(resized).jpeg({ quality, mozjpeg: true }).toBuffer();
    quality -= 5;
  }

  const ext = final.length <= MAX_BYTES && final !== resized ? "jpg" : "png";
  const outPath = path.join(outDir, `${outputName}.${ext}`);
  await sharp(final).toFile(outPath);

  const outMeta = await sharp(outPath).metadata();
  const outBytes = statSync(outPath).size;

  return {
    ok: true,
    inputPath,
    outPath,
    outputName,
    from: `${meta.width}×${meta.height}`,
    to: `${outMeta.width}×${outMeta.height}`,
    sizeMB: (outBytes / 1024 / 1024).toFixed(2),
    issues,
  };
}

function resolveCursorSources() {
  if (!existsSync(cursorAssetsDir)) return [];
  const files = readdirSync(cursorAssetsDir).filter((f) => f.endsWith(".png"));
  const picked = [];
  for (const [needle, label] of Object.entries(LABELS)) {
    const match = files.find((f) => f.includes(needle));
    if (match) picked.push({ input: path.join(cursorAssetsDir, match), label });
  }
  return picked;
}

function resolveCliSources(argv) {
  return argv
    .filter((a) => !a.startsWith("--"))
    .map((p, i) => ({
      input: path.isAbsolute(p) ? p : path.join(process.cwd(), p),
      label: String(i + 1).padStart(2, "0") + "-capture",
    }));
}

mkdirSync(outDir, { recursive: true });

async function auditExisting() {
  const files = readdirSync(outDir)
    .filter((f) => /\.(png|jpe?g)$/i.test(f))
    .sort();
  const rows = [];
  for (const f of files) {
    const p = path.join(outDir, f);
    const m = await sharp(p).metadata();
    const bytes = statSync(p).size;
    const promoOk = m.width >= PROMO_MIN_SIDE && m.height >= PROMO_MIN_SIDE;
    rows.push({ f, w: m.width, h: m.height, mb: (bytes / 1024 / 1024).toFixed(2), promoOk });
  }
  return rows;
}

const checkOnly = process.argv.includes("--check");
if (checkOnly) {
  const rows = await auditExisting();
  console.log("=== Loopi — Audit captures Play Store ===\n");
  for (const r of rows) {
    console.log(
      r.promoOk ? "✅" : "⚠️",
      r.f,
      `${r.w}×${r.h}`,
      `(${r.mb} Mo)`,
      r.promoOk ? "promotion OK" : `promotion : côté < ${PROMO_MIN_SIDE} px`
    );
  }
  const promoReady = rows.filter((r) => r.promoOk);
  console.log(`\nFiche Play (min. 2) : ${rows.length >= 2 ? "✅" : "❌"} ${rows.length}/2`);
  console.log(
    `Promotion (min. 4 × ${PROMO_MIN_SIDE}px) : ${promoReady.length >= PROMO_MIN_COUNT ? "✅" : "❌"} ${promoReady.length}/${PROMO_MIN_COUNT}`
  );
  process.exit(promoReady.length >= PROMO_MIN_COUNT && rows.length >= 2 ? 0 : 1);
}

const fromCursor = process.argv.includes("--from-cursor");
const sources = fromCursor ? resolveCursorSources() : resolveCliSources(process.argv.slice(2));

if (sources.length === 0) {
  console.error("Aucune source. Exemples :");
  console.error("  node scripts/prepare-play-screenshots.mjs --from-cursor");
  console.error("  node scripts/prepare-play-screenshots.mjs apps/mobile/play-store/mes-captures/*.png");
  process.exit(1);
}

console.log("=== Loopi — Préparation captures Play Store ===\n");
console.log("Cible :", `${TARGET_W}×${TARGET_H} (9:16), max 8 Mo\n`);

const results = [];
for (const { input, label } of sources) {
  if (!existsSync(input)) {
    results.push({ ok: false, outputName: label, issues: [`fichier absent : ${input}`] });
    continue;
  }
  results.push(await prepareScreenshot(input, label));
}

const ok = results.filter((r) => r.ok);
const ko = results.filter((r) => !r.ok);

for (const r of ok) {
  console.log(`✅ ${path.basename(r.outPath)}  ${r.from} → ${r.to}  (${r.sizeMB} Mo)`);
  if (r.issues.length) console.log("   Note :", r.issues.join("; "));
}
for (const r of ko) {
  console.log(`❌ ${r.outputName} :`, r.issues.join("; "));
}

const allRows = await auditExisting();
const promoReady = allRows.filter((r) => r.promoOk);

const manifestPath = path.join(outDir, "README.txt");
const lines = [
  "Captures prêtes pour Play Console (téléphone)",
  "================================================",
  "",
  "Exigences fiche Play :",
  "- 2 à 8 captures PNG ou JPEG, max 8 Mo",
  "- ratio 9:16 ou 16:9, chaque côté 320–3 840 px",
  "",
  "Exigences PROMOTION (Google Play) :",
  `- au moins ${PROMO_MIN_COUNT} captures`,
  `- résolution minimale ${PROMO_MIN_SIDE}×${PROMO_MIN_SIDE} px chacune`,
  "- ce script produit du 1080×1920 (9:16) → compatible promotion",
  "",
  `Dossier : ${outDir}`,
  "",
  "Fichiers dans le dossier :",
  ...allRows.map(
    (r) =>
      `- ${r.f} (${r.w}×${r.h}, ${r.mb} Mo)${r.promoOk ? " ✅ promotion" : " ⚠️ trop petit pour promotion"}`
  ),
  "",
  allRows.length < 2
    ? "⚠️  Fiche Play : il faut au moins 2 captures."
    : `✅ Fiche Play : ${allRows.length} capture(s) prête(s).`,
  promoReady.length < PROMO_MIN_COUNT
    ? `⚠️  Promotion : il manque ${PROMO_MIN_COUNT - promoReady.length} capture(s) ( ${promoReady.length}/${PROMO_MIN_COUNT} ).`
    : `✅ Promotion : ${promoReady.length} captures éligibles.`,
  "",
  "Écrans à capturer sur le téléphone (Power + Volume bas) :",
  "1. Accueil / Recherche ✅",
  "2. Match / swipe",
  "3. Détail annonce (Character)",
  "4. Badges Loopiz ou Premium",
  "",
  "Puis : npm run play:screenshots -- apps/mobile/play-store/screenshots/*.png",
  "Vérifier : npm run play:screenshots:check",
];

writeFileSync(manifestPath, lines.join("\n"), "utf8");
console.log("\nGuide :", manifestPath);
console.log(`\n${allRows.length} capture(s) dans le dossier (${promoReady.length}/${PROMO_MIN_COUNT} pour promotion).`);

if (ok.length === 0) process.exitCode = 1;
else if (promoReady.length < PROMO_MIN_COUNT) process.exitCode = 1;
