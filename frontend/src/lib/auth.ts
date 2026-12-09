const TOKEN_KEY = "token";

/** Thin wrapper around token storage so the storage mechanism can change in one place. */
export const getToken = (): string | null => localStorage.getItem(TOKEN_KEY);
export const setToken = (token: string): void => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = (): void => localStorage.removeItem(TOKEN_KEY);
