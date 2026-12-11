import { model, Schema } from "mongoose";

const passkeySchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    /** base64url credential id, as sent by the browser. */
    credentialId: { type: String, required: true, unique: true },
    publicKey: { type: Buffer, required: true },
    counter: { type: Number, required: true, default: 0 },
    transports: { type: [String], default: [] },
    deviceType: { type: String, enum: ["singleDevice", "multiDevice"], required: true },
    backedUp: { type: Boolean, default: false },
    name: { type: String, default: "Passkey", maxlength: 60 },
    lastUsedAt: { type: Date },
  },
  { timestamps: true },
);

export const PasskeyModel = model("Passkey", passkeySchema);
