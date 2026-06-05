import sharp from "sharp";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const input = path.join(root, "apps/mobile/assets/loopi-wordmark.jpg");
const output = path.join(root, "apps/mobile/assets/loopi-wordmark.png");

function isBackground(r, g, b) {
  if (r >= 245 && g >= 245 && b >= 245) return true;
  if (r <= 28 && g <= 28 && b <= 28) return true;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max - min < 12 && max >= 230) return true;
  return false;
}

const trimmed = await sharp(input)
  .trim({ threshold: 22, background: "#ffffff" })
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

const { data, info } = trimmed;
const { width, height, channels } = info;

for (let i = 0; i < data.length; i += channels) {
  const r = data[i];
  const g = data[i + 1];
  const b = data[i + 2];
  if (isBackground(r, g, b)) {
    data[i + 3] = 0;
  }
}

const meta = await sharp(data, { raw: { width, height, channels } })
  .trim({ threshold: 1 })
  .png({ compressionLevel: 9 })
  .toFile(output);

console.log(`OK ${meta.width}x${meta.height} -> ${output}`);

const SIZE = 1024;
const PADDING = 72;
const out1024 = path.join(root, "apps/mobile/assets/loopi-wordmark-1024.png");
const maxW = SIZE - PADDING * 2;
const maxH = SIZE - PADDING * 2;
const scale = Math.min(maxW / meta.width, maxH / meta.height);
const w = Math.round(meta.width * scale);
const h = Math.round(meta.height * scale);
const left = Math.floor((SIZE - w) / 2);
const top = Math.floor((SIZE - h) / 2);

await sharp(output)
  .resize(w, h)
  .extend({
    top,
    left,
    right: SIZE - w - left,
    bottom: SIZE - h - top,
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  })
  .png()
  .toFile(out1024);

console.log(`OK ${SIZE}x${SIZE} -> ${out1024}`);
