import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import axios from "axios";
import { API_BASE } from "@/lib/config";

/** Resolves to a session token. Throws if the user cancels or verification fails. */
export async function signInWithPasskey(): Promise<string> {
  const { data } = await axios.post(`${API_BASE}/auth/passkey/login/options`);
  const response = await startAuthentication({ optionsJSON: data.options });
  const res = await axios.post<{ token: string }>(`${API_BASE}/auth/passkey/login/verify`, {
    challengeId: data.challengeId,
    response,
  });
  return res.data.token;
}

/** Registers a new passkey for the logged-in user. */
export async function addPasskey(token: string, name: string): Promise<void> {
  const headers = { Authorization: token };
  const { data: options } = await axios.post(
    `${API_BASE}/auth/passkey/register/options`,
    {},
    { headers },
  );
  const response = await startRegistration({ optionsJSON: options });
  await axios.post(`${API_BASE}/auth/passkey/register/verify`, { response, name }, { headers });
}

/** Turns WebAuthn / axios errors into something readable. */
export function passkeyErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) return err.response?.data?.message ?? "Request failed";
  const name = (err as { name?: string })?.name;
  if (name === "NotAllowedError") return "The passkey request was cancelled or timed out.";
  if (name === "InvalidStateError") return "This device already has a passkey for your account.";
  return "Passkeys are not available in this browser.";
}
