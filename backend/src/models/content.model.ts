import mongoose, { model, Schema } from "mongoose";

/** Single source of truth for allowed types. Adding a type = add it here + in frontend/src/lib/contentTypes.tsx */
export const CONTENT_TYPES = [
  "Notes",
  "Twitter",
  "Youtube",
  "Instagram",
  "Music",
  "LinkedIn",
  "Threads",
  "Snapchat",
  "Link",
] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];

/** What the scraper found at the link. Kept apart from what the user typed. */
const metadataSchema = new Schema(
  {
    title: String,
    description: String,
    author: String,
    siteName: String,
    image: String,
    publishedAt: String,
    hashtags: { type: [String], default: undefined },
  },
  { _id: false },
);

const contentSchema = new Schema(
  {
    title: String,
    link: String,
    tags: [{ type: mongoose.Types.ObjectId, ref: "Tag" }],
    type: String,
    /** What the user typed (optional). */
    userDescription: String,
    /** userDescription + scraped description. */
    description: String,
    metadata: { type: metadataSchema },
    /** True when the title was filled in for the user, so it can be refreshed if the link changes. */
    titleIsAuto: { type: Boolean, default: false },
    /** Which of the user's brains this item lives in. Rows from before brains existed get one from `migrate:brains`. */
    brainId: { type: mongoose.Types.ObjectId, ref: "Brain" },
    /**
     * What makes two items "the same" inside one brain: the canonical link, or for a note its title
     * and text (see utils/dedupe.ts). Unique per brain, so the same thing can't be saved twice.
     */
    dedupeKey: String,
    /** Collections this item belongs to. Empty means it lives in "General". */
    collections: [{ type: mongoose.Types.ObjectId, ref: "Collection" }],
    userId: { type: mongoose.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

contentSchema.index({ userId: 1, collections: 1 });
contentSchema.index({ brainId: 1, createdAt: -1 });
// The database has the final say on duplicates, so two saves racing each other can't both get in.
contentSchema.index(
  { brainId: 1, dedupeKey: 1 },
  {
    unique: true,
    partialFilterExpression: { brainId: { $type: "objectId" }, dedupeKey: { $type: "string" } },
  },
);

export const ContentModel = model("Content", contentSchema);
