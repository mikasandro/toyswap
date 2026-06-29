import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const mobileDir = path.resolve("apps/mobile");
const W = 1024;
const H = 500;

const bgSvg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FF8FAB"/>
      <stop offset="45%" stop-color="#FFD32A"/>
      <stop offset="100%" stop-color="#8EC5FF"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#g)"/>
</svg>`);

const textSvg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="580" height="${H}">
  <text x="0" y="210" font-family="Arial, Helvetica, sans-serif" font-size="72" font-weight="800" fill="#FFFFFF" stroke="#2D3436" stroke-width="2">Loopi</text>
  <text x="0" y="280" font-family="Arial, Helvetica, sans-serif" font-size="34" font-weight="600" fill="#2D3436">Échange et don de jouets</text>
  <text x="0" y="330" font-family="Arial, Helvetica, sans-serif" font-size="34" font-weight="600" fill="#2D3436">entre parents</text>
  <text x="0" y="390" font-family="Arial, Helvetica, sans-serif" font-size="26" font-weight="700" fill="#FFFFFF">Zéro euro entre particuliers</text>
</svg>`);

const icon = await sharp(path.join(mobileDir, "assets/icon-1024.png"))
  .resize(340, 340)
  .png()
  .toBuffer();
const bg = await sharp(bgSvg).png().toBuffer();
const text = await sharp(textSvg).png().toBuffer();

const out = await sharp(bg)
  .composite([
    { input: icon, left: 70, top: 80 },
    { input: text, left: 430, top: 0 },
  ])
  .png()
  .toBuffer();

const targets = [
  path.join(mobileDir, "play-store/graphique-1024x500.png"),
  path.join(mobileDir, "build/play-store-feature-1024x500.png"),
];

for (const target of targets) {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  await sharp(out).toFile(target);
  console.log("✅", target);
}
