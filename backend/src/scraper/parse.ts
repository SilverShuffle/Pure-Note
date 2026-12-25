import * as cheerio from "cheerio";
import type { Metadata } from "./types.js";

const clean = (s?: string | null) => s?.replace(/\s+/g, " ").trim() || undefined;

function jsonLdNodes($: cheerio.CheerioAPI): any[] {
  const out: any[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const j = JSON.parse($(el).contents().text());
      for (const n of Array.isArray(j) ? j : [j]) {
        if (n?.["@graph"]) out.push(...n["@graph"]);
        else out.push(n);
      }
    } catch {
      /* ignore invalid JSON-LD */
    }
  });
  return out;
}

/** Open Graph / Twitter Card / JSON-LD / <title> from an HTML string. */
export function parseHtmlMeta(html: string, baseUrl: string): Partial<Metadata> {
  const $ = cheerio.load(html);
  const meta = (...names: string[]) => {
    for (const n of names) {
      const v = clean(
        $(`meta[property="${n}"], meta[name="${n}"], meta[itemprop="${n}"]`)
          .first()
          .attr("content"),
      );
      if (v) return v;
    }
  };
  const abs = (u?: string) => {
    try {
      return u ? new URL(u, baseUrl).toString() : undefined;
    } catch {
      return undefined;
    }
  };

  const ld = jsonLdNodes($);
  const ldItem = ld.find((n) => n?.author || n?.uploadDate || n?.datePublished);
  const ldAuthor = ldItem?.author;
  const ldAuthorName = clean(
    Array.isArray(ldAuthor)
      ? ldAuthor[0]?.name
      : (ldAuthor?.name ?? (typeof ldAuthor === "string" ? ldAuthor : undefined)),
  );

  return {
    title:
      meta("og:title", "twitter:title") ??
      clean(ldItem?.name ?? ldItem?.headline) ??
      clean($("title").first().text()),
    description:
      meta("og:description", "twitter:description", "description") ?? clean(ldItem?.description),
    author: meta("author", "article:author") ?? ldAuthorName ?? meta("twitter:creator"),
    image: abs(meta("og:image", "og:image:url", "twitter:image", "twitter:image:src")),
    siteName: meta("og:site_name"),
    publishedAt:
      meta("article:published_time", "og:video:release_date", "datePublished", "uploadDate") ??
      clean(ldItem?.uploadDate ?? ldItem?.datePublished),
  };
}

/** Text of the tweet inside X's oEmbed HTML blockquote. */
export function tweetTextFromOembed(html: string): string | undefined {
  const $ = cheerio.load(html);
  const p = $("blockquote p").first();
  p.find("br").replaceWith("\n");
  return (
    p
      .text()
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim() || undefined
  );
}

/** Login walls, bot checks and generic landing pages that look like real metadata. */
export function looksLikeBlockPage(m: Partial<Metadata>): boolean {
  const t = (m.title ?? "").toLowerCase();
  if (!t) return false;
  const bad = [
    "just a moment",
    "attention required",
    "access denied",
    "are you a robot",
    "verify you are human",
    "log in",
    "login",
    "sign in",
    "sign up",
    "it's what's happening",
    "page not found",
    "403 forbidden",
  ];
  if (bad.some((b) => t.includes(b))) return true;
  return (t === "instagram" || t === "x" || t === "tiktok" || t === "reddit") && !m.description;
}

export function extractHashtags(...texts: (string | undefined)[]): string[] {
  const set = new Set<string>();
  for (const t of texts) {
    for (const m of t?.matchAll(/(?:^|\s)#([\p{L}\p{N}_]{2,50})/gu) ?? [])
      set.add(m[1]!.toLowerCase());
  }
  return [...set];
}
