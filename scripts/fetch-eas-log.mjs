import { execSync } from "node:child_process";
import fs from "node:fs";
import zlib from "node:zlib";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const token = fs
  .readFileSync(path.join(root, ".env.local"), "utf8")
  .match(/EXPO_TOKEN=(.+)/)?.[1]
  ?.trim();

if (!token) {
  console.error("EXPO_TOKEN missing");
  process.exit(1);
}

const buildId = process.argv[2] ?? "bdd641a7-5592-474e-b5f8-b147a1e57a6c";
const mobileDir = path.join(root, "apps/mobile");

const json = JSON.parse(
  execSync(`npx eas build:view ${buildId} --json`, {
    cwd: mobileDir,
    env: { ...process.env, EXPO_TOKEN: token },
    stdio: ["ignore", "pipe", "ignore"],
  }).toString()
);

const url = json.logFiles?.[0];
if (!url) {
  console.error("No log URL");
  process.exit(1);
}

const buf = execSync(`curl.exe -sL "${url}"`, {
  encoding: "buffer",
  maxBuffer: 50 * 1024 * 1024,
});

console.log("downloaded", buf.length, "magic", buf.slice(0, 4).toString("hex"));

const attempts = [
  ["utf8", () => buf.toString("utf8")],
  ["gunzip", () => zlib.gunzipSync(buf).toString("utf8")],
  ["inflate", () => zlib.inflateSync(buf).toString("utf8")],
  ["inflateRaw", () => zlib.inflateRawSync(buf).toString("utf8")],
  ["brotli", () => zlib.brotliDecompressSync(buf).toString("utf8")],
];

for (const [name, fn] of attempts) {
  try {
    const text = fn();
    if (text.length < 100 || !/[\x20-\x7E\n]/.test(text.slice(0, 200))) {
      console.log(name, "skipped (binary?)");
      continue;
    }
    const outPath = path.join(root, "eas-build-log-decompressed.txt");
    fs.writeFileSync(outPath, text);
    console.log(name, "OK", text.length, "chars ->", outPath);
    const hits = text
      .split("\n")
      .filter((l) => /error|failed|Unable|Bundle|OTEL|SyntaxError|ENOENT/i.test(l));
    console.log("--- error lines ---");
    console.log(hits.slice(-40).join("\n"));
    break;
  } catch (e) {
    console.log(name, "fail", e.message);
  }
}
