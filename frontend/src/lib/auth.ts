const TOKEN_KEY = "token";
const isBrowser = typeof window !== "undefined";

/** Thin wrapper around token storage so the storage mechanism can change in one place.
 *  Safe to import from components that are server-rendered: returns null on the server. */
export const getToken = (): string | null => (isBrowser ? localStorage.getItem(TOKEN_KEY) : null);
export const setToken = (token: string): void => {
  if (isBrowser) localStorage.setItem(TOKEN_KEY, token);
};
export const clearToken = (): void => {
  if (isBrowser) localStorage.removeItem(TOKEN_KEY);
};
