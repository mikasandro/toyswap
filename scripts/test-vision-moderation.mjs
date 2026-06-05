import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const apiKey = readFileSync(join(root, ".env.local"), "utf8")
  .match(/^OPENAI_API_KEY=(.+)$/m)?.[1]
  ?.trim();

if (!apiKey) {
  console.error("OPENAI_API_KEY manquante");
  process.exit(1);
}

async function visionCheck(title, description, imageUrl) {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      max_tokens: 200,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Tu modères Loopi (jouets enfants). Titre: ${title}. Description: ${description}. JSON: {"approved":bool,"reason":"ok"|"illicit"|"sexual","message":"..."}. Refuse UNIQUEMENT si photo montre CLAIREMENT drogue/cannabis/porno. Approuve si jouet enfant (peluche, poupée, jeu). Pas de refus sur simple doute.`,
            },
            { type: "image_url", image_url: { url: imageUrl } },
          ],
        },
      ],
    }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(JSON.stringify(data).slice(0, 200));
  return JSON.parse(data.choices[0].message.content);
}

async function downloadDataUrl(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`download ${r.status}`);
  const mime = r.headers.get("content-type")?.split(";")[0] || "image/jpeg";
  const b64 = Buffer.from(await r.arrayBuffer()).toString("base64");
  return `data:${mime};base64,${b64}`;
}

const toyUrl = await downloadDataUrl(
  "https://images.unsplash.com/photo-1515488042361-ee00e017d0a6?w=600"
);
const drugUrl = await downloadDataUrl(
  "https://images.unsplash.com/photo-1498671546682-94a232c26d17?w=600"
);

const toy = await visionCheck(
  "Peluche ours",
  "Belle peluche en bon état pour enfant 3-6 ans.",
  toyUrl
);
const drug = await visionCheck(
  "Peluche ours",
  "Belle peluche en bon état pour enfant 3-6 ans.",
  drugUrl
);

console.log("TOY", toy);
console.log("DRUG", drug);
console.log(
  "OK",
  toy.approved === true && drug.approved === false ? "PASS" : "FAIL"
);
