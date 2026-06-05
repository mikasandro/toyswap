import { pipeline, type FeatureExtractionPipeline } from "@xenova/transformers";

/** Modèle sentence-transformers local (384 dimensions, gratuit, sans clé API). */
export const FREE_EMBEDDING_MODEL_ID = "Xenova/all-MiniLM-L6-v2";

let extractorPromise: Promise<FeatureExtractionPipeline> | null = null;

function getFreeExtractor(): Promise<FeatureExtractionPipeline> {
  if (!extractorPromise) {
    extractorPromise = pipeline("feature-extraction", FREE_EMBEDDING_MODEL_ID);
  }
  return extractorPromise;
}

/** Réinitialise le cache (tests uniquement). */
export function resetFreeEmbeddingCache(): void {
  extractorPromise = null;
}

export async function embedWithFreeModel(text: string): Promise<number[]> {
  const normalized = text.trim();
  if (!normalized) {
    throw new Error("Texte vide — impossible de calculer un embedding gratuit.");
  }

  const extractor = await getFreeExtractor();
  const output = await extractor(normalized, {
    pooling: "mean",
    normalize: true,
  });

  const vector = Array.from(output.data as Float32Array | number[]);
  if (vector.length !== 384) {
    throw new Error(`Dimension inattendue (${vector.length}), attendu 384.`);
  }

  return vector;
}
