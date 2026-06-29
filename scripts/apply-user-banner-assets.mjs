import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const mobileDir = path.resolve("apps/mobile");
const userSource =
  "C:/Users/mika_/.cursor/projects/c-Users-mika-OneDrive-Bureau-toyswap/assets/c__Users_mika__AppData_Roaming_Cursor_User_workspaceStorage_4565728a0059a95950ef2128b5a61aaa_images_eKOpi__1_-5252dfd5-24ab-4168-bd1e-9769ee13a79b.png";

const assetsDir = path.join(mobileDir, "assets");
const buildDir = path.join(mobileDir, "build");
const playStoreDir = path.join(mobileDir, "play-store");

fs.mkdirSync(buildDir, { recursive: true });
fs.mkdirSync(playStoreDir, { recursive: true });

const savedSource = path.join(assetsDir, "loopi-banner-source.jpg");
fs.copyFileSync(userSource, savedSource);

const meta = await sharp(savedSource).metadata();
const { width = 1024, height = 489 } = meta;

const icon1024 = path.join(assetsDir, "icon-1024.png");
const iconBackup = path.join(assetsDir, "icon-1024.before-banner.bak.png");
if (!fs.existsSync(iconBackup) && fs.existsSync(icon1024)) {
  fs.copyFileSync(icon1024, iconBackup);
}

await sharp(savedSource)
  .resize(1024, 1024, { fit: "cover", position: "left" })
  .png()
  .toFile(icon1024);

await sharp(icon1024)
  .resize(512, 512)
  .png()
  .toFile(path.join(buildDir, "play-store-icon-512.png"));

// Image de présentation : bannière complète redimensionnée 1024×500.
const featurePath = path.join(buildDir, "play-store-feature-1024x500.png");
const featureLegacy = path.join(playStoreDir, "graphique-1024x500.png");

await sharp(savedSource)
  .resize(1024, 500, { fit: "fill" })
  .png()
  .toFile(featurePath);

fs.copyFileSync(featurePath, featureLegacy);

console.log("✅ Icône:", icon1024);
console.log("✅ Icône 512:", path.join(buildDir, "play-store-icon-512.png"));
console.log("✅ Feature:", featurePath);
console.log("   icon crop: cover left 1024x1024");
