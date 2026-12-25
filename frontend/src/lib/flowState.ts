/**
 * Replacement for React Router's `location.state`.
 * Next.js has no router state, so multi-step flows (signup -> otp, forgot-password -> otp -> reset)
 * hand data over through sessionStorage. Cleared when the tab closes; call clearFlow() when done.
 */
const KEY = "pn_flow";

export function setFlow(value: unknown): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
}

export function getFlow<T>(): T | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function clearFlow(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* storage unavailable */
  }
}
