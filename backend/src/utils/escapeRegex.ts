/** Escape user input before using it inside a RegExp (prevents regex injection / ReDoS). */
export const escapeRegex = (input: string): string => input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
