import { afterEach, describe, expect, it, vi } from "vitest";
import { clearFlow, getFlow, setFlow } from "../flowState";

afterEach(() => vi.restoreAllMocks());

describe("flowState (signup -> otp hand-off)", () => {
  it("round-trips a value and clears it", () => {
    setFlow({ email: "a@x.com", purpose: "signup" });
    expect(getFlow<{ email: string }>()).toEqual({ email: "a@x.com", purpose: "signup" });
    clearFlow();
    expect(getFlow()).toBeNull();
  });

  it("returns null when nothing was stored", () => {
    expect(getFlow()).toBeNull();
  });

  it("returns null instead of throwing on corrupted storage", () => {
    sessionStorage.setItem("pn_flow", "{not json");
    expect(getFlow()).toBeNull();
  });

  it("never throws when storage is unavailable (private mode / blocked cookies)", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied");
    });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("denied");
    });
    expect(() => setFlow({ a: 1 })).not.toThrow();
    expect(getFlow()).toBeNull();
    expect(() => clearFlow()).not.toThrow();
  });
});
