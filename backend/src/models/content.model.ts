import mongoose, { model, Schema } from "mongoose";
import { getEmbedding } from "../services/embedding.service";

const contentSchema = new Schema({
  title: String,
  link: String,
  tags: [{ type: mongoose.Types.ObjectId, ref: "Tag" }],
  type: String,
  description: String,
  userId: { type: mongoose.Types.ObjectId, ref: "User", required: true },
  embedding: { type: [Number] },
});

// Generate the semantic-search vector whenever a content item is saved.
contentSchema.pre("save", async function (next) {
  try {
    this.set("embedding", await getEmbedding(`${this.title ?? ""} ${this.description ?? ""}`));
    next();
  } catch (err) {
    console.error("Embedding failed:", err);
    next(err as Error);
  }
});

export const ContentModel = model("Content", contentSchema);
