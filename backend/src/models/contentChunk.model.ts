import mongoose, { model, Schema } from "mongoose";

const chunkSchema = new Schema({
  contentId: { type: mongoose.Types.ObjectId, ref: "Content", required: true, index: true },
  userId: { type: mongoose.Types.ObjectId, ref: "User", required: true },
  index: { type: Number, required: true },
  text: { type: String, required: true },
  embedding: { type: [Number], required: true },
});

export const ContentChunkModel = model("ContentChunk", chunkSchema);
