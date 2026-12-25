import type { Extractor } from "../types.js";
import { assertPublicHost } from "../http.js";
import { looksLikeBlockPage, parseHtmlMeta } from "../parse.js";

/**
 * Last resort. Renders the page and reads the same meta tags as the OG extractor.
 * Requires: npm i playwright && npx playwright install chromium
 * Does NOT log in, solve captchas or evade blocks. If the page is a wall, it gives up.
 */
export const headless: Extractor = {
  name: "headless",
  applies: (ctx) => !!ctx.opts.enableHeadless,
  async run(ctx) {
    const pw: any = await import("playwright" as string).catch(() => null);
    if (!pw) throw new Error("playwright is not installed");
    if (!ctx.opts.allowPrivateHosts) await assertPublicHost(new URL(ctx.url).hostname);

    const browser = await pw.chromium.launch({ headless: true });
    try {
      const page = await browser.newPage({ userAgent: ctx.opts.userAgent });
      // Skip heavy resources, we only need the DOM
      await page.route("**/*", (r: any) =>
        ["image", "media", "font"].includes(r.request().resourceType()) ? r.abort() : r.continue(),
      );
      await page.goto(ctx.url, { waitUntil: "domcontentloaded", timeout: ctx.opts.timeoutMs * 2 });
      await page.waitForTimeout(1500); // let client-side meta tags settle
      const meta = parseHtmlMeta(await page.content(), page.url());
      return looksLikeBlockPage(meta) ? null : meta;
    } finally {
      await browser.close();
    }
  },
};
