import { pipeline } from "@xenova/transformers";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let extractor: any;

/** Must be called once at startup, before any request that needs embeddings. */
export async function loadEmbeddingModel(): Promise<void> {
  extractor = await pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2");
}

export async function getEmbedding(text: string): Promise<number[]> {
  if (!extractor) {
    throw new Error("Embedding model not loaded.");
  }
  const output = await extractor(text, { pooling: "mean", normalize: true });
  return Array.from(output.data as ArrayLike<number>);
}
