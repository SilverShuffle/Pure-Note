import type { Extractor } from "../types.js";
import { safeFetch } from "../http.js";
import { youtubeId } from "../normalize.js";

/** Official YouTube Data API v3. Free quota, gives the full description. Needs an API key. */
export const youtubeApi: Extractor = {
  name: "youtube-data-api",
  applies: (ctx) => ctx.platform === "youtube" && !!ctx.opts.youtubeApiKey && !!youtubeId(ctx.url),
  async run(ctx) {
    const id = youtubeId(ctx.url)!;
    const api = `https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${id}&key=${encodeURIComponent(ctx.opts.youtubeApiKey!)}`;
    const page = await safeFetch(api, { ...ctx.opts, accept: "application/json" });
    if (page.status !== 200) throw new Error(`YouTube API HTTP ${page.status}`);
    const s = JSON.parse(page.body).items?.[0]?.snippet;
    if (!s) return null;
    const th = s.thumbnails ?? {};
    return {
      title: s.title,
      description: s.description,
      author: s.channelTitle,
      authorUrl: s.channelId ? `https://www.youtube.com/channel/${s.channelId}` : undefined,
      image: (th.maxres ?? th.standard ?? th.high ?? th.medium ?? th.default)?.url,
      publishedAt: s.publishedAt,
      siteName: "YouTube",
    };
  },
};
