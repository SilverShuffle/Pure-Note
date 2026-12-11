import { IdentityProvider } from "../../models";

export interface ProviderProfile {
  providerId: string;
  email: string;
  emailVerified: boolean;
  /** Used to suggest a username for brand-new accounts. */
  nameHint: string;
  /** Human display name, if the provider has one. */
  displayName?: string;
  /** https URL of the profile picture, if the provider has one. */
  avatarUrl?: string;
}

export interface OAuthProvider {
  name: IdentityProvider;
  isConfigured(): boolean;
  /** Redirect URI registered in the provider's console. */
  redirectUri: string;
  authorizeUrl(params: { state: string; nonce: string; codeChallenge: string }): string;
  /** Exchanges the code and returns a verified profile. Throws AppError on any failure. */
  fetchProfile(params: {
    code: string;
    codeVerifier: string;
    nonce: string;
  }): Promise<ProviderProfile>;
}

/** Only keep absolute https URLs from providers; anything else is dropped. */
export function safeHttpsUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}
