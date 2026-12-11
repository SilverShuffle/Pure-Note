import mongoose, { model, Schema } from "mongoose";
import { getEmbedding } from "../services/embedding.service";

/** Single source of truth for allowed types. Adding a type = add it here + in frontend/src/lib/contentTypes.tsx */
export const CONTENT_TYPES = ["Notes", "Twitter", "Youtube", "Instagram", "Music", "Link"] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];

const contentSchema = new Schema(
  {
    title: String,
    link: String,
    tags: [{ type: mongoose.Types.ObjectId, ref: "Tag" }],
    type: String,
    description: String,
    userId: { type: mongoose.Types.ObjectId, ref: "User", required: true },
    embedding: { type: [Number] },
  },
  { timestamps: true },
);

// Re-embed only when the searchable text actually changed (create, or an edit of title/description).
contentSchema.pre("save", async function (next) {
  if (!this.isNew && !this.isModified("title") && !this.isModified("description")) return next();
  try {
    this.set("embedding", await getEmbedding(`${this.title ?? ""} ${this.description ?? ""}`));
    next();
  } catch (err) {
    console.error("Embedding failed:", err);
    next(err as Error);
  }
});

export const ContentModel = model("Content", contentSchema);
