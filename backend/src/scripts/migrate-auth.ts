/**
 * One-off migration for the multi-provider auth upgrade.
 *   npm run migrate:auth -w backend                         -> lowercases emails
 *   npm run migrate:auth -w backend -- --trust-existing     -> also marks every existing user's email as verified
 *
 * Only use --trust-existing if you are happy that existing emails really belong to their owners.
 * Without it, a legacy account that was never OTP-verified loses its password the first time its
 * real owner signs in with Google/GitHub (that is the intended anti-hijack behaviour).
 */
import mongoose from "mongoose";
import { connectDatabase } from "../config/database";
import { UserModel } from "../models";

async function main() {
  await connectDatabase();
  const trust = process.argv.includes("--trust-existing");

  let lowered = 0;
  for await (const user of UserModel.find({}).lean()) {
    const email = user.email.toLowerCase().trim();
    if (email === user.email) continue;
    const clash = await UserModel.exists({ email, _id: { $ne: user._id } });
    if (clash) {
      console.warn(`Skipped ${user.email}: another account already uses ${email}`);
      continue;
    }
    await UserModel.updateOne({ _id: user._id }, { email });
    lowered++;
  }
  console.log(`Lowercased ${lowered} email(s)`);

  if (trust) {
    const res = await UserModel.updateMany(
      { emailVerified: { $ne: true } },
      { emailVerified: true },
    );
    console.log(`Marked ${res.modifiedCount} user(s) as email-verified`);
  }

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
