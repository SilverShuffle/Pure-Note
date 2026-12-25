import mongoose, { model, Schema } from "mongoose";

const chunkSchema = new Schema({
  contentId: { type: mongoose.Types.ObjectId, ref: "Content", required: true, index: true },
  userId: { type: mongoose.Types.ObjectId, ref: "User", required: true },
  /** The brain of the item. Vector search filters on it (add it as a filter field of the `chunk_vector` index). */
  brainId: { type: mongoose.Types.ObjectId, ref: "Brain" },
  index: { type: Number, required: true },
  text: { type: String, required: true },
  embedding: { type: [Number], required: true },
});

export const ContentChunkModel = model("ContentChunk", chunkSchema);
