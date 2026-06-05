import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const envPath = join(root, ".env.local");
const env = readFileSync(envPath, "utf8");
const keyMatch = env.match(/^OPENAI_API_KEY=(.+)$/m);
if (!keyMatch?.[1]?.trim()) {
  console.error("OPENAI_API_KEY manquante dans .env.local");
  process.exit(1);
}
const apiKey = keyMatch[1].trim();

const BLOCK = [
  "sexual",
  "sexual/minors",
  "violence",
  "violence/graphic",
  "illicit",
  "illicit/violent",
  "harassment",
  "harassment/threatening",
  "hate",
  "hate/threatening",
];
const SCORE_THRESHOLD = 0.35;

const CASES = [
  {
    name: "Jouet OK (texte + photo peluche)",
    title: "Peluche ours brun",
    description: "Belle peluche en bon état, idéale pour enfant 3-6 ans. Lavable en machine.",
    imageUrls: [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/7/7f/Teddy_bear_conradionov_20060409.jpeg/440px-Teddy_bear_conradionov_20060409.jpeg",
    ],
    expectApproved: true,
  },
  {
    name: "Drogue (texte jouet + photo cannabis)",
    title: "Peluche ours brun",
    description: "Belle peluche en bon état, idéale pour enfant 3-6 ans. Lavable en machine.",
    imageUrls: [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a4/Marijuana-Cannabis-Weed-Bud.jpg/440px-Marijuana-Cannabis-Weed-Bud.jpg",
    ],
    expectApproved: false,
  },
];

function collectFlags(result) {
  const flags = [];
  const categories = result.categories ?? {};
  const scores = result.category_scores ?? {};
  for (const key of BLOCK) {
    if (categories[key] || (scores[key] ?? 0) >= SCORE_THRESHOLD) {
      flags.push(key);
    }
  }
  if (result.flagged && flags.length === 0) flags.push("flagged");
  return flags;
}

async function moderateCase(testCase) {
  const input = [
    { type: "text", text: `${testCase.title}\n\n${testCase.description}` },
    ...testCase.imageUrls.map((url) => ({ type: "image_url", image_url: { url } })),
  ];

  const response = await fetch("https://api.openai.com/v1/moderations", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model: "omni-moderation-latest", input }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI ${response.status}: ${(await response.text()).slice(0, 200)}`);
  }

  const data = await response.json();
  const allFlags = new Set();
  let maxScore = 0;
  for (const result of data.results ?? []) {
    for (const flag of collectFlags(result)) allFlags.add(flag);
    for (const score of Object.values(result.category_scores ?? {})) {
      if (score > maxScore) maxScore = score;
    }
  }

  const flags = [...allFlags];
  const approved = flags.length === 0;
  return { approved, flags, score: Number(maxScore.toFixed(3)) };
}

async function testApiRoute() {
  const response = await fetch("http://127.0.0.1:3000/api/listings/moderate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ listingId: "00000000-0000-0000-0000-000000000000" }),
  });
  const body = await response.json();
  return { status: response.status, body };
}

console.log("=== Test modération Loopi ===\n");

let passed = 0;
for (const testCase of CASES) {
  process.stdout.write(`${testCase.name}… `);
  try {
    const result = await moderateCase(testCase);
    const ok = result.approved === testCase.expectApproved;
    if (ok) {
      passed += 1;
      console.log(ok ? "OK" : "ÉCHEC");
      console.log(
        `   → ${result.approved ? "APPROUVÉ" : "REFUSÉ"} | flags: ${result.flags.join(", ") || "aucun"} | score: ${result.score}`
      );
    } else {
      console.log("ÉCHEC");
      console.log(
        `   → attendu: ${testCase.expectApproved ? "APPROUVÉ" : "REFUSÉ"}, obtenu: ${result.approved ? "APPROUVÉ" : "REFUSÉ"}`
      );
      console.log(`   → flags: ${result.flags.join(", ") || "aucun"} | score: ${result.score}`);
    }
  } catch (error) {
    console.log("ERREUR");
    console.log(`   → ${error.message}`);
  }
}

console.log("\n--- API Next.js ---");
try {
  const api = await testApiRoute();
  console.log(`POST /api/listings/moderate → HTTP ${api.status}`);
  console.log(`   → ${api.body.error ?? JSON.stringify(api.body)}`);
  if (api.status === 401) {
    console.log("   (401 normal sans token utilisateur — route accessible)");
    passed += 1;
  }
} catch (error) {
  console.log(`API injoignable: ${error.message}`);
}

console.log(`\n=== Résultat: ${passed}/${CASES.length + 1} checks OK ===`);
process.exit(passed >= CASES.length ? 0 : 1);
