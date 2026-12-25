import { IdentityProvider } from "../../models";
import { githubProvider } from "./github";
import { googleProvider } from "./google";
import { OAuthProvider } from "./types";

export const providers: Record<IdentityProvider, OAuthProvider> = {
  google: googleProvider,
  github: githubProvider,
};

export type { OAuthProvider, ProviderProfile } from "./types";
