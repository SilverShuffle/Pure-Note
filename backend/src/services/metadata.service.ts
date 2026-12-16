import { env } from "../config/env";
import { extractMetadata } from "../scraper";

export interface LinkMetadata {
  title?: string;
  description?: string;
  author?: string;
  siteName?: string;
  image?: string;
  publishedAt?: string;
  hashtags?: string[];
}

const TOTAL_TIMEOUT_MS = 12_000;
/** Generic text YouTube serves to some servers instead of the video description. It would pollute embeddings. */
const BOILERPLATE = /^Enjoy the videos and music you love/i;

/** Never throws: a link must still be saved when its site blocks us or is slow. */
export async function fetchLinkMetadata(url: string): Promise<LinkMetadata | undefined> {
  let timer: NodeJS.Timeout | undefined;
  try {
    const result = await Promise.race([
      extractMetadata(
        { url },
        {
          youtubeApiKey: env.youtubeApiKey || undefined,
          metaAccessToken: env.instagramOembedToken || undefined,
          timeoutMs: 6_000,
        },
      ),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("Metadata extraction timed out")),
          TOTAL_TIMEOUT_MS,
        );
      }),
    ]);
    if (result.status === "unavailable") return undefined;

    const { title, description, author, siteName, image, publishedAt, hashtags } = result.metadata;
    return {
      title,
      description: description && !BOILERPLATE.test(description) ? description : undefined,
      author,
      siteName,
      image,
      publishedAt,
      hashtags,
    };
  } catch (err) {
    console.warn("Metadata extraction failed:", err instanceof Error ? err.message : err);
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

/** Used when neither the user nor the page gave us a title. */
export function titleFromUrl(link: string): string {
  const { hostname, pathname } = new URL(link);
  return `${hostname.replace(/^www\./, "")}${pathname.replace(/\/$/, "")}`.slice(0, 200);
}
