/**
 * Applique l'icône Loopi (1024²) — iOS fond blanc, Android foreground transparent.
 * Usage: node scripts/apply-user-app-icon.mjs [chemin-source.png|jpg]
 */
import sharp from "sharp";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { copyFileSync, mkdirSync } from "node:fs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const defaultSrc = path.join(root, "assets/loopi-official-app-icon-source.png");
const src = process.argv[2] ? path.resolve(process.argv[2]) : defaultSrc;
const assets = path.join(root, "apps/mobile/assets");
const mobilePublic = path.join(root, "apps/mobile/public/assets");
const siteIcon = path.join(root, "src/app/icon.png");
const sitePublic = path.join(root, "public/icon.png");

const SIZE = 1024;
const IOS_LOGO_SCALE = 0.88;
const ANDROID_FOREGROUND_SCALE = 0.72;
const ANDROID_ADAPTIVE_BG = "#E8C8FF";

async function writePng(pipeline, dest) {
  mkdirSync(path.dirname(dest), { recursive: true });
  await pipeline.png({ compressionLevel: 9 }).toFile(dest);
  console.log("->", path.relative(root, dest));
}

async function resizedLogo(input, scale) {
  const px = Math.round(SIZE * scale);
  return sharp(input).resize(px, px, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png();
}

async function buildIosIconBuffer(input) {
  const logo = await resizedLogo(input, IOS_LOGO_SCALE);
  return sharp({
    create: { width: SIZE, height: SIZE, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 1 } },
  })
    .composite([{ input: await logo.toBuffer(), gravity: "centre" }])
    .png()
    .toBuffer();
}

async function buildAndroidForegroundBuffer(input) {
  const logo = await resizedLogo(input, ANDROID_FOREGROUND_SCALE);
  return sharp({
    create: { width: SIZE, height: SIZE, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([{ input: await logo.toBuffer(), gravity: "centre" }])
    .png()
    .toBuffer();
}

async function buildAndroidBackgroundBuffer() {
  return sharp({
    create: { width: SIZE, height: SIZE, channels: 3, background: ANDROID_ADAPTIVE_BG },
  })
    .png()
    .toBuffer();
}

const baseBuffer = await buildIosIconBuffer(src);
const androidFgBuffer = await buildAndroidForegroundBuffer(src);
const androidBgBuffer = await buildAndroidBackgroundBuffer();

await writePng(sharp(baseBuffer), path.join(assets, "icon-1024.png"));
await writePng(sharp(baseBuffer), path.join(assets, "icon.png"));
await writePng(sharp(baseBuffer), path.join(assets, "icon-source-user.png"));
await writePng(sharp(baseBuffer).resize(512, 512), path.join(assets, "splash-icon.png"));
await writePng(sharp(baseBuffer).resize(48, 48), path.join(assets, "favicon.png"));
await writePng(sharp(androidFgBuffer), path.join(assets, "android-icon-foreground.png"));
await writePng(sharp(androidBgBuffer), path.join(assets, "android-icon-background.png"));
await writePng(
  sharp(baseBuffer).resize(432, 432).grayscale().normalize(),
  path.join(assets, "android-icon-monochrome.png")
);

await writePng(sharp(baseBuffer).resize(512, 512), path.join(mobilePublic, "icon.png"));

for (const dest of [siteIcon, sitePublic]) {
  if (path.dirname(dest)) {
    mkdirSync(path.dirname(dest), { recursive: true });
  }
  await writePng(sharp(baseBuffer).resize(512, 512), dest);
}

mkdirSync(path.dirname(defaultSrc), { recursive: true });
copyFileSync(src, defaultSrc);
console.log("OK — lancez: npm run icons:generate -w mobile");
