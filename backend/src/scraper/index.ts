import type {
  Ctx,
  ExtractInput,
  ExtractOptions,
  ExtractResult,
  Extractor,
  Metadata,
} from "./types.js";
import { detectPlatform, findUrl, normalizeUrl } from "./normalize.js";
import { extractHashtags } from "./parse.js";
import { youtubeApi } from "./extractors/youtubeApi.js";
import { oembed } from "./extractors/oembed.js";
import { openGraph } from "./extractors/openGraph.js";
import { headless } from "./extractors/headless.js";

export * from "./types.js";
export { normalizeUrlSync, detectPlatform, findUrl, youtubeId } from "./normalize.js";

/** Order matters: cheapest and most reliable first. Add per-domain extractors here. */
const CHAIN: Extractor[] = [youtubeApi, oembed, openGraph, headless];

const DEFAULTS = {
  userAgent: "SecondBrainApp/0.1 (personal link preview; +https://example.com/contact)",
  timeoutMs: 10_000,
};

const MAX_DESC = 4000;
const tidy = (s?: string) =>
  s
    ?.replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .trim() || undefined;

function merge(target: Metadata, patch: Partial<Metadata> | null): boolean {
  if (!patch) return false;
  let added = false;
  for (const [k, raw] of Object.entries(patch) as [keyof Metadata, unknown][]) {
    if (k === "url" || k === "platform") continue;
    const v = typeof raw === "string" ? tidy(raw) : raw;
    if (v === undefined || v === "" || target[k] !== undefined) continue;
    (target as any)[k] = v;
    added = true;
  }
  return added;
}

const isSufficient = (m: Metadata) => !!m.title && !!m.description;

/** Split share-sheet text into the URL and whatever else came with it. */
export function parseSharePayload(input: ExtractInput): {
  url: string;
  sharedText?: string;
  sharedTitle?: string;
} {
  const url = input.url ?? findUrl(input.text ?? "") ?? findUrl(input.title ?? "");
  if (!url) throw new Error("No URL found in input");
  const rest = (input.text ?? "").replace(url, "").replace(/\s+/g, " ").trim();
  return { url, sharedText: rest || undefined, sharedTitle: tidy(input.title) };
}

export async function extractMetadata(
  input: ExtractInput,
  options: ExtractOptions = {},
): Promise<ExtractResult> {
  const opts = { ...DEFAULTS, ...options };
  const payload = parseSharePayload(input);
  const url = await normalizeUrl(payload.url, opts);
  const platform = detectPlatform(url);

  const metadata: Metadata = { url, platform };
  const sources: string[] = [];
  const errors: ExtractResult["errors"] = [];
  const ctx: Ctx = { url, platform, opts };

  if (payload.sharedText || payload.sharedTitle) {
    metadata.sharedText = [payload.sharedTitle, payload.sharedText].filter(Boolean).join("\n");
    sources.push("share-payload");
  }

  for (const ex of CHAIN) {
    if (isSufficient(metadata)) break;
    if (!ex.applies(ctx)) continue;
    try {
      if (merge(metadata, await ex.run(ctx))) sources.push(ex.name);
    } catch (e) {
      errors.push({ extractor: ex.name, message: e instanceof Error ? e.message : String(e) });
    }
  }

  // Fall back to what the user's share sheet gave us
  if (!metadata.title && payload.sharedTitle) metadata.title = payload.sharedTitle;
  if (metadata.sharedText) {
    const firstLine = metadata.sharedText.split("\n")[0]!;
    if (!metadata.description && platform !== "youtube") metadata.description = metadata.sharedText;
    if (!metadata.title) metadata.title = firstLine.slice(0, 120);
  }

  if (metadata.description) metadata.description = metadata.description.slice(0, MAX_DESC);
  const tags = extractHashtags(metadata.description, metadata.title);
  if (tags.length) metadata.hashtags = tags;

  const hasFetched = sources.some((s) => s !== "share-payload");
  const status =
    isSufficient(metadata) && hasFetched
      ? "ok"
      : metadata.title || metadata.description
        ? "partial"
        : "unavailable";

  return { status, retryable: status !== "ok", metadata, sources, errors };
}
