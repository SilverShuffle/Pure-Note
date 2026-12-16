import type { Extractor } from "../types.js";
import { safeFetch } from "../http.js";
import { looksLikeBlockPage, parseHtmlMeta } from "../parse.js";

export const openGraph: Extractor = {
  name: "opengraph",
  applies: () => true,
  async run(ctx) {
    const page = await safeFetch(ctx.url, { ...ctx.opts, maxBytes: 1_500_000 });
    if (page.status >= 400) throw new Error(`HTTP ${page.status}`);
    if (!/html|xml/i.test(page.contentType)) return null;
    const meta = parseHtmlMeta(page.body, page.url);
    return looksLikeBlockPage(meta) ? null : meta;
  },
};
