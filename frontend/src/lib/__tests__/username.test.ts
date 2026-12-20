import { describe, expect, it } from "vitest";
import { USERNAME_RE, usernameStatusHint } from "../username";

describe("USERNAME_RE", () => {
  it.each(["sam", "sam_99", "a_b", "x".repeat(30)])("accepts %s", (u) => {
    expect(USERNAME_RE.test(u)).toBe(true);
  });
  it.each(["ab", "Sam", "sam lee", "sam-lee", "x".repeat(31), ""])("rejects %j", (u) => {
    expect(USERNAME_RE.test(u)).toBe(false);
  });
});

describe("usernameStatusHint", () => {
  it("maps each status to a message and tone", () => {
    expect(usernameStatusHint("available")?.tone).toBe("success");
    expect(usernameStatusHint("taken")?.tone).toBe("danger");
    expect(usernameStatusHint("invalid")?.text).toMatch(/3-30/);
    expect(usernameStatusHint("")).toBeNull();
    expect(usernameStatusHint("checking")).toBeNull();
  });
});
