import mongoose, { model, Schema } from "mongoose";

/**
 * Content with no collection lives in "General". General is virtual (no document),
 * so the name is reserved to avoid two different "General"s in the UI.
 */
export const RESERVED_COLLECTION_NAME = "general";

const collectionSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 50 },
    /** Lower-cased name, so names stay unique per user regardless of case. */
    nameKey: { type: String, required: true },
    userId: { type: mongoose.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

collectionSchema.index({ userId: 1, nameKey: 1 }, { unique: true });

export const CollectionModel = model("Collection", collectionSchema);
