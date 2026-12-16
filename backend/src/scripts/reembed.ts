import mongoose from "mongoose";
import { connectDatabase } from "../config/database";
import { ContentModel } from "../models";
import { loadEmbeddingModel } from "../services/embedding.service";
import { combineDescription, indexContent } from "../services/vector.service";

async function main() {
  await connectDatabase();
  await loadEmbeddingModel();
  for await (const doc of ContentModel.find()) {
    const user = String(doc.userDescription ?? doc.description ?? "");
    doc.userDescription = user;
    doc.description = combineDescription(
      user,
      (doc.metadata as { description?: string } | undefined)?.description,
    );
    await doc.save();
    await indexContent(doc);
  }
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
