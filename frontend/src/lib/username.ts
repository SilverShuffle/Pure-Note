import axios from "axios";
import { API_BASE } from "@/lib/config";

/** Same rule as the backend (utils/username.ts). Input is lowercased before it is checked. */
export const USERNAME_RE = /^[a-z0-9_]{3,30}$/;
export const USERNAME_RULE_MESSAGE = "Use 3-30 letters, numbers or underscores";

export type UsernameStatus = "" | "checking" | "available" | "taken" | "invalid" | "error";

/** Asks the backend for free usernames based on a name / email (or on a taken username typed as `q`). */
export async function fetchUsernameSuggestions(params: {
  name?: string;
  email?: string;
  q?: string;
  exclude?: string[];
}): Promise<string[]> {
  const { data } = await axios.get<{ suggestions: string[] }>(`${API_BASE}/suggest-username`, {
    params: {
      name: params.name || undefined,
      email: params.email || undefined,
      q: params.q || undefined,
      exclude: params.exclude?.length ? params.exclude.join(",") : undefined,
    },
  });
  return data.suggestions;
}

export async function checkUsernameAvailable(username: string): Promise<UsernameStatus> {
  if (!USERNAME_RE.test(username)) return "invalid";
  try {
    const { data } = await axios.get<{ available: boolean }>(`${API_BASE}/check-username`, {
      params: { username },
    });
    return data.available ? "available" : "taken";
  } catch {
    return "error";
  }
}

/** Hint text + tone for the username field's live status. */
export function usernameStatusHint(status: UsernameStatus) {
  switch (status) {
    case "available":
      return { text: "Username is available", tone: "success" as const };
    case "taken":
      return { text: "Username already taken", tone: "danger" as const };
    case "invalid":
      return { text: USERNAME_RULE_MESSAGE, tone: "danger" as const };
    case "error":
      return { text: "Error checking username", tone: "danger" as const };
    default:
      return null;
  }
}
