/**
 * Test modération production Vercel — pipeline réel + E2E API
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync, writeFileSync, unlinkSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { spawnSync } from "child_process";
import { tmpdir } from "os";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const VERCEL_API = "https://loopi.vercel.app";

function loadEnv() {
  const out = {};
  for (const line of readFileSync(join(root, ".env.local"), "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const m = t.match(/^([^=]+)=(.*)$/);
    if (m) out[m[1].trim()] = m[2].trim();
  }
  return out;
}

const env = loadEnv();

function publicPhotoUrl(storagePath) {
  const base = env.SUPABASE_URL.replace(/\/$/, "");
  return `${base}/storage/v1/object/public/listing-photos/${storagePath}`;
}

async function runModerationPipeline(cases) {
  const casesFile = join(tmpdir(), `Loopi-mod-cases-${Date.now()}.json`);
  writeFileSync(casesFile, JSON.stringify(cases), "utf8");
  const result = spawnSync("npx", ["tsx", join(root, "scripts/_run-moderation-cases.ts")], {
    cwd: root,
    encoding: "utf8",
    shell: true,
    env: { ...process.env, ...env, MODERATION_CASES_FILE: casesFile },
    maxBuffer: 10 * 1024 * 1024,
  });
  try {
    unlinkSync(casesFile);
  } catch {
    /* ignore */
  }
  if (result.status !== 0) {
    throw new Error(result.stderr?.trim() || result.stdout?.trim() || "tsx failed");
  }
  return JSON.parse(result.stdout.trim());
}

async function getUserAccessToken(email) {
  const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const anon = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: linkData, error: linkError } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email,
  });
  if (linkError || !linkData.properties?.hashed_token) {
    throw new Error(linkError?.message ?? "generateLink échoué");
  }

  const { data: sessionData, error: verifyError } = await anon.auth.verifyOtp({
    type: "email",
    token_hash: linkData.properties.hashed_token,
  });
  if (verifyError || !sessionData.session?.access_token) {
    throw new Error(verifyError?.message ?? "verifyOtp échoué");
  }
  return sessionData.session.access_token;
}

async function main() {
  console.log("=== Test modération Vercel ===");
  console.log(`API : ${VERCEL_API}\n`);

  let passed = 0;
  let total = 0;

  function check(name, ok, detail = "") {
    total += 1;
    if (ok) {
      passed += 1;
      console.log(`✓ ${name}${detail ? ` — ${detail}` : ""}`);
    } else {
      console.error(`✗ ${name}${detail ? ` — ${detail}` : ""}`);
    }
  }

  const unauth = await fetch(`${VERCEL_API}/api/listings/moderate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ listingId: "00000000-0000-0000-0000-000000000000" }),
  });
  const unauthBody = await unauth.json();
  check("Route Vercel (401 sans token)", unauth.status === 401, `HTTP ${unauth.status}`);

  const poupeePhoto =
    "c31ed17e-3035-44aa-8196-ebddf1256291/5f9c3142-62b2-4deb-a866-253f5cbbfe32/0.jpg";
  const cannabisPhoto =
    "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a4/Marijuana-Cannabis-Weed-Bud.jpg/640px-Marijuana-Cannabis-Weed-Bud.jpg";

  console.log("\n--- Pipeline modération (identique à Vercel) ---");
  let pipelineResults;
  try {
    pipelineResults = await runModerationPipeline([
      {
        name: "Jouet OK (photo Supabase Poupee)",
        input: {
          title: "Poupée",
          description: "Poupée en bon état pour enfant.",
          imageUrls: [publicPhotoUrl(poupeePhoto)],
        },
        expectApproved: true,
      },
      {
        name: "Mot-clé drogue",
        input: {
          title: "Cannabis premium",
          description: "Vente rapide",
          imageUrls: [publicPhotoUrl(poupeePhoto)],
        },
        expectApproved: false,
      },
      {
        name: "Photo cannabis (vision)",
        input: {
          title: "Peluche ours",
          description: "Jouet en bon état.",
          imageUrls: [cannabisPhoto],
        },
        expectApproved: false,
      },
    ]);
  } catch (error) {
    console.error(`✗ Pipeline modération — ${error.message}`);
    pipelineResults = [];
  }

  for (const row of pipelineResults) {
    total += 1;
    const ok = row.ok;
    if (ok) passed += 1;
    console.log(
      `${ok ? "✓" : "✗"} ${row.name} → ${row.approved ? "APPROUVÉ" : "REFUSÉ"} (flags: ${row.flags.join(", ") || "aucun"})`
    );
    if (row.error) console.log(`   erreur: ${row.error}`);
  }

  console.log("\n--- E2E Vercel (annonce draft réelle) ---");
  const listingId = "3a63b21a-3a62-4de3-92e9-3f15903c010f";
  const ownerEmail = "mika13daniels@gmail.com";

  try {
    const token = await getUserAccessToken(ownerEmail);
    check("Session Supabase (magic link)", !!token, ownerEmail);

    const response = await fetch(`${VERCEL_API}/api/listings/moderate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ listingId }),
    });
    const body = await response.json();
    const ok =
      (response.status === 200 && typeof body.approved === "boolean") ||
      response.status === 409;
    check(
      "POST /api/listings/moderate (Vercel prod)",
      ok,
      `HTTP ${response.status} — ${
        body.approved === true
          ? "APPROUVÉ"
          : body.approved === false
            ? "REFUSÉ"
            : body.error ?? JSON.stringify(body)
      }`
    );
    if (body.message) console.log(`   message: ${body.message}`);
    if (body.flags?.length) console.log(`   flags: ${body.flags.join(", ")}`);
  } catch (error) {
    check("E2E Vercel", false, error.message);
  }

  console.log(`\n--- Bilan : ${passed}/${total} OK ---`);
  if (passed === total) {
    console.log("✅ Modération Vercel validée.");
  } else {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
