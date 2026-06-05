/**
 * Teste les deux pipelines d'embedding (OpenAI + modèle local gratuit).
 * Usage : npm run embeddings:test
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  EMBEDDING_DIMENSIONS,
  embedText,
  generateListingEmbeddings,
  resolveEmbeddingProvider,
} from "../src/lib/embeddings";

const __dirname = dirname(fileURLToPath(import.meta.url));
const envPath = join(__dirname, "..", ".env.local");

try {
  const env = readFileSync(envPath, "utf8");
  for (const line of env.split("\n")) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (match && !process.env[match[1]]) {
      process.env[match[1]] = match[2];
    }
  }
} catch {
  console.warn(".env.local introuvable — OpenAI peut échouer si la clé n'est pas définie.");
}

const sampleListing = {
  title: "Lego Star Wars 75257",
  description: "Boîte complète avec notice, très bon état, pour enfant 8–12 ans.",
  category: "jeux_construction",
  condition: "tres_bon",
  ageMin: 8,
  ageMax: 12,
  wantedDescription: "Voiture télécommandée ou jeu de société familial",
};

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
  }
  return dot;
}

async function main() {
  console.log(`Dimension cible : ${EMBEDDING_DIMENSIONS}\n`);

  console.log("── Modèle gratuit (sentence-transformers local) ──");
  const free = await generateListingEmbeddings(sampleListing, "free");
  console.log(`  provider: ${free.model}`);
  console.log(`  propose: ${free.propose.length} dims`);
  console.log(`  souhaite: ${free.souhaite?.length ?? "null"} dims`);

  const freeSimilar = cosineSimilarity(
    await embedText("Lego Star Wars boîte complète", "free"),
    await embedText("Set de construction Star Wars", "free")
  );
  console.log(`  similarité sémantique (free): ${freeSimilar.toFixed(4)}\n`);

  console.log("── Modèle OpenAI (abonnés) ──");
  try {
    const openai = await generateListingEmbeddings(sampleListing, "openai");
    console.log(`  provider: ${openai.model}`);
    console.log(`  propose: ${openai.propose.length} dims`);
    console.log(`  souhaite: ${openai.souhaite?.length ?? "null"} dims`);

    const openaiSimilar = cosineSimilarity(
      await embedText("Lego Star Wars boîte complète", "openai"),
      await embedText("Set de construction Star Wars", "openai")
      );
    console.log(`  similarité sémantique (openai): ${openaiSimilar.toFixed(4)}\n`);
  } catch (error) {
    console.warn(
      `  OpenAI ignoré: ${error instanceof Error ? error.message : error}\n`
    );
  }

  console.log("── Routage abonnement ──");
  console.log(`  gratuit → ${resolveEmbeddingProvider("none")}`);
  console.log(`  illimité → ${resolveEmbeddingProvider("active")}`);
  console.log("\nOK");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
