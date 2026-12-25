import { describe, expect, it } from "vitest";
import { AUTH_ERRORS, authErrorMessage } from "../authErrors";

describe("authErrorMessage", () => {
  it("maps every known code to its fixed message", () => {
    for (const [code, message] of Object.entries(AUTH_ERRORS))
      expect(authErrorMessage(code)).toBe(message);
  });

  it("falls back to a generic message for unknown codes, never echoing the URL parameter", () => {
    const injected = "<script>alert(1)</script>";
    expect(authErrorMessage(injected)).toBe(AUTH_ERRORS.oauth_failed);
    expect(authErrorMessage(injected)).not.toContain("script");
  });

  it("shows nothing when there is no error", () => {
    expect(authErrorMessage(null)).toBe("");
    expect(authErrorMessage("")).toBe("");
  });
});
