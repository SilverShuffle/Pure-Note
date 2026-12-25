/** The backend redirects with ?error=<code>. Only these fixed messages are ever shown. */
export const AUTH_ERRORS: Record<string, string> = {
  oauth_failed: "Sign-in failed. Please try again.",
  access_denied: "Sign-in was cancelled.",
  email_unverified: "That provider has no verified email address, so we could not sign you in.",
  already_linked: "That account is already linked to another user.",
  link_expired: "The connection request expired. Please try again.",
  provider_unavailable: "That sign-in method is not available right now.",
};

export const authErrorMessage = (code: string | null): string =>
  code ? (AUTH_ERRORS[code] ?? AUTH_ERRORS.oauth_failed) : "";
