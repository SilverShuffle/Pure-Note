/**
 * Username rules + suggestion generator (pure functions, no DB access).
 *
 * A username is the public handle other people see (`@sam`) and search for when sharing a brain.
 * Rules: 3-30 chars, letters / digits / underscore, stored lowercase.
 */

export const USERNAME_RE = /^[a-z0-9_]{3,30}$/;
export const USERNAME_RULE_MESSAGE = "Use 3-30 letters, numbers or underscores";

const RESERVED = new Set([
  "admin",
  "administrator",
  "anonymous",
  "api",
  "help",
  "me",
  "moderator",
  "null",
  "official",
  "pure_note",
  "purenote",
  "root",
  "support",
  "system",
  "undefined",
]);

export const normalizeUsername = (value: unknown): string =>
  String(value ?? "")
    .trim()
    .toLowerCase();

/** Returns a user-facing reason the (already normalized) username can't be used, or undefined if it's fine. */
export function usernameProblem(username: string): string | undefined {
  if (!USERNAME_RE.test(username)) return USERNAME_RULE_MESSAGE;
  if (RESERVED.has(username)) return "That username is reserved";
  return undefined;
}

export interface UsernameSeed {
  /** Full name from the sign-in provider ("Priyanshu Sharma"). */
  name?: string;
  /** Email address; its local part is used when there is no (usable) name. */
  email?: string;
}

const clean = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}+/gu, "") // "José" -> "Jose"
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** "Priyanshu Sharma" -> ["priyanshu", "sharma"]; "priyanshu.sharma92+news" -> ["priyanshu", "sharma92"]. */
function tokensFrom(seed: UsernameSeed): string[] {
  const fromName = clean(seed.name ?? "")
    .split(" ")
    .filter(Boolean);
  if (fromName.length) return fromName;
  const local = (seed.email ?? "").split("@")[0]?.split("+")[0] ?? "";
  return clean(local).split(" ").filter(Boolean);
}

const trimTo = (s: string, max = 24) => s.slice(0, max).replace(/^_+|_+$/g, "");

/**
 * Candidate usernames, best first, derived from the person's name / email.
 * "Priyanshu Sharma" -> priyanshu_sharma, priyanshusharma, priyanshu_s, psharma, priyanshu, then
 * the first two with a random numeric tail (priyanshu_sharma_4821, ...).
 * Availability is NOT checked here; the caller filters against the database.
 */
export function usernameCandidates(
  seed: UsernameSeed,
  { randomTails = 4, rand = Math.random }: { randomTails?: number; rand?: () => number } = {},
): string[] {
  const tokens = tokensFrom(seed);
  const out: string[] = [];
  const add = (c: string) => {
    const v = trimTo(c);
    if (v && !out.includes(v) && !usernameProblem(v)) out.push(v);
  };

  if (tokens.length) {
    const first = tokens[0];
    const last = tokens.length > 1 ? tokens[tokens.length - 1] : "";
    add(tokens.join("_"));
    if (last) {
      add(first + last);
      add(`${first}_${last[0]}`);
      add(`${first[0]}${last}`);
    }
    add(first);
  }

  const bases = out.slice(0, 2);
  if (!bases.length) bases.push("user"); // nothing usable in the seed (e.g. a non-Latin name and no email)
  for (let i = 0; i < randomTails; i++) {
    const base = bases[i % bases.length];
    const tail = String(Math.floor(1000 + rand() * 9000));
    add(`${trimTo(base, 25)}_${tail}`);
  }
  return out;
}
