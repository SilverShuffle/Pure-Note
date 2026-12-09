import mongoose, { model, Schema } from "mongoose";

/** A public share link ("brain") for a user. One per user. */
const linkSchema = new Schema({
  hash: { type: String, unique: true },
  userId: { type: mongoose.Types.ObjectId, ref: "User", required: true, unique: true },
  brainName: { type: String, required: true },
});

export const LinkModel = model("Links", linkSchema);
