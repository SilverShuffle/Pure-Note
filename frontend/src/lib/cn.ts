/** Tiny className joiner: cn("a", cond && "b") -> "a b" */
export const cn = (...parts: Array<string | false | null | undefined>): string =>
  parts.filter(Boolean).join(" ");
