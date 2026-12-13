export type Platform =
  | 'youtube' | 'x' | 'instagram' | 'tiktok'
  | 'reddit' | 'vimeo' | 'spotify' | 'other';

export interface Metadata {
  url: string;            // normalized URL (what you store and dedupe on)
  platform: Platform;
  title?: string;
  description?: string;   // caption / tweet text / video description
  author?: string;
  authorUrl?: string;
  image?: string;         // thumbnail URL (hotlink or download it yourself)
  siteName?: string;
  publishedAt?: string;   // ISO string when the source provides it
  hashtags?: string[];
  sharedText?: string;    // raw text that came with the share payload
}

export type ExtractStatus = 'ok' | 'partial' | 'unavailable';

export interface ExtractResult {
  status: ExtractStatus;
  retryable: boolean;     // true => save the URL now, retry later
  metadata: Metadata;
  sources: string[];      // extractors that contributed, in order
  errors: { extractor: string; message: string }[];
}

export interface ExtractInput {
  /** Raw text from a share sheet or paste box. May be "Title\nhttps://..." */
  text?: string;
  /** Some share targets pass a separate title and/or url */
  title?: string;
  url?: string;
}

export interface ExtractOptions {
  youtubeApiKey?: string;       // YouTube Data API v3, gives full descriptions
  metaAccessToken?: string;     // "APP_ID|CLIENT_TOKEN" for Instagram oEmbed
  metaGraphVersion?: string;    // default v21.0
  enableHeadless?: boolean;     // Playwright last resort (needs playwright installed)
  userAgent?: string;
  timeoutMs?: number;
  /** Only set true in tests / local-only apps. Disables the private-IP guard. */
  allowPrivateHosts?: boolean;
}

export interface Ctx {
  url: string;
  platform: Platform;
  opts: Required<Pick<ExtractOptions, 'userAgent' | 'timeoutMs'>> & ExtractOptions;
}

export interface Extractor {
  name: string;
  applies(ctx: Ctx): boolean;
  run(ctx: Ctx): Promise<Partial<Metadata> | null>;
}
