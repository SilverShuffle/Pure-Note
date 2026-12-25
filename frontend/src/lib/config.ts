// "/api/v1" has no hostname, so the browser uses whichever site it is on.
// "||" (not "??") so an empty value from Docker also falls back.
export const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "/api/v1";

export const getShareUrl = () =>
  process.env.NEXT_PUBLIC_SHARE_URL ||
  (typeof window !== "undefined" ? window.location.origin : "");
