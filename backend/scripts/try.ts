import { extractMetadata } from "../src/scraper";

const input = process.argv.slice(2).join(" ");
if (!input) {
  console.error('usage: npm run scrape -- "<url or shared text>"');
  process.exit(1);
}

void extractMetadata(
  { text: input },
  {
    youtubeApiKey: process.env.YOUTUBE_API_KEY,
    metaAccessToken: process.env.META_ACCESS_TOKEN,
    enableHeadless: process.env.HEADLESS === "1",
  },
).then((result) => console.log(JSON.stringify(result, null, 2)));
