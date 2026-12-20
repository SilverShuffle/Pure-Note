/**
 * One-off migration for the "many brains per account" upgrade. Run it once before starting the new
 * version, and again whenever you like: it only touches what is not migrated yet.
 *   npm run migrate:brains -w backend
 *
 * What it does
 *  1. Replaces the old indexes (one share link per user, collection names unique per user) with the
 *     new ones (private brains have no hash, many brains per user, collection names unique per brain).
 *     Without this, creating a second brain fails on the old unique indexes.
 *  2. Gives every user a default brain. A user who had a share link keeps it: that link becomes
 *     their default brain (same hash, chat and recipients). Everyone else gets a private "My Brain".
 *  3. Moves each user's content, search chunks and collections into that brain, and gives content its
 *     duplicate-check key. Content that is already a duplicate of an earlier item is kept, never
 *     deleted; it just isn't protected by the new check.
 *
 * Afterwards add `brainId` as a filter field to the Atlas "chunk_vector" index (see MIGRATION_NOTES.md).
 */
import mongoose from "mongoose";
import { connectDatabase } from "../config/database";
import { BrainModel, CollectionModel, ContentModel, UserModel } from "../models";
import { ensureDefaultBrain } from "../services/brain.service";

async function main() {
  await connectDatabase();

  await BrainModel.syncIndexes();
  await CollectionModel.syncIndexes();
  await ContentModel.createIndexes();
  console.log("Indexes are up to date");

  let users = 0;
  for await (const user of UserModel.find({}).select("_id").lean()) {
    await ensureDefaultBrain(user._id);
    users++;
  }
  console.log(`Default brain ready for ${users} user(s)`);

  const unassigned = await ContentModel.countDocuments({ brainId: { $exists: false } });
  if (unassigned)
    console.warn(`${unassigned} item(s) belong to no existing user and were left alone`);

  const duplicates = await ContentModel.countDocuments({
    brainId: { $exists: true },
    dedupeKey: { $exists: false },
  });
  if (duplicates)
    console.warn(
      `${duplicates} item(s) are copies of an earlier item in their brain; kept as they are`,
    );

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
