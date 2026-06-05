import sharp from "sharp";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { copyFileSync } from "node:fs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const assets = path.join(root, "apps/mobile/assets");
const src = path.join(assets, "loopi-wordmark-1024.png");
const brandBg = "#E848A8";

const targets = [
  { file: "icon-1024.png", flatten: false },
  { file: "icon.png", flatten: true },
  { file: "splash-icon.png", flatten: false },
  { file: "android-icon-foreground.png", flatten: false },
];

for (const { file, flatten } of targets) {
  let pipeline = sharp(src).resize(1024, 1024, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } });
  if (flatten) {
    pipeline = pipeline.flatten({ background: brandBg });
  }
  await pipeline.png().toFile(path.join(assets, file));
  console.log("->", file);
}

const publicIcon = path.join(root, "apps/mobile/public/assets/icon.png");
await sharp(path.join(assets, "icon.png")).png().toFile(publicIcon);
console.log("-> public/assets/icon.png");

copyFileSync(src, path.join(assets, "loopi-wordmark-1024.png"));
console.log("OK");
