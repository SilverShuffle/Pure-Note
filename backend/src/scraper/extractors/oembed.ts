import type { Ctx, Extractor, Metadata, Platform } from "../types.js";
import { safeFetch } from "../http.js";
import { tweetTextFromOembed } from "../parse.js";

function endpoint(platform: Platform, ctx: Ctx): string | undefined {
  const u = encodeURIComponent(ctx.url);
  switch (platform) {
    case "youtube":
      return `https://www.youtube.com/oembed?format=json&url=${u}`;
    case "x":
      return `https://publish.twitter.com/oembed?omit_script=1&dnt=true&url=${u}`;
    case "tiktok":
      return `https://www.tiktok.com/oembed?url=${u}`;
    case "reddit":
      return `https://www.reddit.com/oembed?url=${u}`;
    case "vimeo":
      return `https://vimeo.com/api/oembed.json?url=${u}`;
    case "spotify":
      return `https://open.spotify.com/oembed?url=${u}`;
    case "instagram": {
      const token = ctx.opts.metaAccessToken;
      if (!token) return undefined; // Instagram oEmbed requires a Meta app token
      const v = ctx.opts.metaGraphVersion ?? "v21.0";
      return `https://graph.facebook.com/${v}/instagram_oembed?omit_script=1&url=${u}&access_token=${encodeURIComponent(token)}`;
    }
    default:
      return undefined;
  }
}

export const oembed: Extractor = {
  name: "oembed",
  applies: (ctx) => endpoint(ctx.platform, ctx) !== undefined,
  async run(ctx) {
    const page = await safeFetch(endpoint(ctx.platform, ctx)!, {
      ...ctx.opts,
      accept: "application/json",
      maxBytes: 500_000,
    });
    if (page.status !== 200) throw new Error(`oEmbed HTTP ${page.status}`);
    const j = JSON.parse(page.body);

    const out: Partial<Metadata> = {
      title: j.title,
      author: j.author_name,
      authorUrl: j.author_url,
      image: j.thumbnail_url,
      siteName: j.provider_name,
    };

    if (ctx.platform === "x" && typeof j.html === "string") {
      const text = tweetTextFromOembed(j.html);
      out.description = text;
      out.title = j.author_name ? `${j.author_name} on X` : undefined;
    }
    // TikTok's oEmbed "title" is the caption
    if (ctx.platform === "tiktok" && j.title) out.description = j.title;
    // Reddit/Vimeo may carry a description
    if (typeof j.description === "string") out.description = j.description;
    return out;
  },
};
