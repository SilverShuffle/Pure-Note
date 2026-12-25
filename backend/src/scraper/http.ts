import dns from "node:dns/promises";
import net from "node:net";

export interface FetchedPage {
  url: string; // final URL after redirects
  status: number;
  contentType: string;
  body: string;
}

export interface SafeFetchOptions {
  userAgent: string;
  timeoutMs: number;
  accept?: string;
  maxBytes?: number;
  maxRedirects?: number;
  allowPrivateHosts?: boolean;
  headers?: Record<string, string>;
}

function isPrivateV4(ip: string): boolean {
  const [a = 0, b = 0] = ip.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168)
  );
}

export function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) return isPrivateV4(ip);
  const l = ip.toLowerCase();
  // IPv4-mapped IPv6. URL parsing rewrites these to hex (::ffff:7f00:1), so block that form outright.
  if (l.startsWith("::ffff:")) return !net.isIPv4(l.slice(7)) || isPrivateV4(l.slice(7));
  return (
    l === "::1" || l === "::" || l.startsWith("fc") || l.startsWith("fd") || l.startsWith("fe80")
  );
}

/** Blocks SSRF: user-supplied URLs must never reach localhost / LAN / cloud metadata. */
export async function assertPublicHost(hostname: string): Promise<void> {
  const host = hostname.replace(/^\[|\]$/g, "");
  const addrs = net.isIP(host)
    ? [host]
    : (await dns.lookup(host, { all: true })).map((a) => a.address);
  if (addrs.length === 0 || addrs.some(isPrivateIp)) {
    throw new Error(`Blocked non-public host: ${hostname}`);
  }
}

async function readCapped(res: Response, maxBytes: number): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    chunks.push(value);
    if (total >= maxBytes) {
      await reader.cancel();
      break;
    }
  }
  return new TextDecoder("utf-8").decode(Buffer.concat(chunks));
}

/** fetch with timeout, redirect re-validation, size cap and SSRF guard. */
export async function safeFetch(startUrl: string, o: SafeFetchOptions): Promise<FetchedPage> {
  const maxRedirects = o.maxRedirects ?? 5;
  const maxBytes = o.maxBytes ?? 2_000_000;
  let url = startUrl;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const u = new URL(url);
    if (u.protocol !== "http:" && u.protocol !== "https:")
      throw new Error(`Bad protocol: ${u.protocol}`);
    if (!o.allowPrivateHosts) await assertPublicHost(u.hostname);

    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(o.timeoutMs),
      headers: {
        "user-agent": o.userAgent,
        accept: o.accept ?? "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.5",
        "accept-language": "en",
        ...o.headers,
      },
    });

    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      url = new URL(res.headers.get("location")!, url).toString();
      await res.body?.cancel();
      continue;
    }
    return {
      url,
      status: res.status,
      contentType: res.headers.get("content-type") ?? "",
      body: await readCapped(res, maxBytes),
    };
  }
  throw new Error("Too many redirects");
}
