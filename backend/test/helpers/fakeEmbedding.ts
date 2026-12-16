/**
 * `import "../helpers/fakeEmbedding"` BEFORE importing any src/ code that (indirectly) pulls in
 * embedding.service. Static imports are hoisted, so this must be an import, not a function call.
 * Swaps the ML model for a deterministic fake so nothing is downloaded or loaded in tests.
 */
import { fakeModule } from "./http";

fakeModule("services/embedding.service", {
  loadEmbeddingModel: async () => {},
  getEmbedding: async (text: string) => [text.length, 0, 1],
});
