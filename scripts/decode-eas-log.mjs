import { execSync } from "node:child_process";
import fs from "node:fs";
import zlib from "node:zlib";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const buildId = process.argv[2] ?? "62024e3b-a217-4ebc-b32b-42b3cb2aa3fa";
const token = fs.readFileSync(path.join(root, ".env.local"), "utf8").match(/EXPO_TOKEN=(.+)/)?.[1]?.trim();
const mobileDir = path.join(root, "apps/mobile");

const json = JSON.parse(
  execSync(`npx eas build:view ${buildId} --json`, {
    cwd: mobileDir,
    env: { ...process.env, EXPO_TOKEN: token, EAS_NO_VCS: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  }).toString()
);

const url = json.logFiles?.[0];
const buf = execSync(`curl.exe -sL "${url}"`, { encoding: "buffer", maxBuffer: 50 * 1024 * 1024 });

function extractStrings(buffer, minLen = 8) {
  const out = [];
  let cur = "";
  for (const byte of buffer) {
    if (byte >= 32 && byte <= 126) cur += String.fromCharCode(byte);
    else {
      if (cur.length >= minLen) out.push(cur);
      cur = "";
    }
  }
  if (cur.length >= minLen) out.push(cur);
  return out;
}

for (const [name, fn] of [
  ["raw-strings", () => extractStrings(buf).join("\n")],
  ["gunzip", () => extractStrings(zlib.gunzipSync(buf)).join("\n")],
  ["brotli", () => extractStrings(zlib.brotliDecompressSync(buf)).join("\n")],
]) {
  try {
    const text = fn();
    const hits = text.split("\n").filter((l) => /error|Error|fail|Unable|Bundle|export:embed|Metro|Syntax|ENOENT|shared|npm ERR|pre-install/i.test(l));
    if (hits.length) {
      console.log(`=== ${name} (${hits.length} hits) ===`);
      console.log(hits.slice(-50).join("\n"));
      break;
    }
  } catch {
    /* try next */
  }
}
