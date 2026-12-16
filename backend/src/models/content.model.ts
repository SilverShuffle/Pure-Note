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
    /** Collections this item belongs to. Empty means it lives in "General". */
    collections: [{ type: mongoose.Types.ObjectId, ref: "Collection" }],
    userId: { type: mongoose.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

contentSchema.index({ userId: 1, collections: 1 });

export const ContentModel = model("Content", contentSchema);
