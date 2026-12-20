import { describe, expect, it } from "vitest";
import { signupSchema } from "../validation";

const valid = { username: "sam", email: "sam@example.com", password: "Str0ng!pass" };
const messages = (input: object) => {
  const r = signupSchema.safeParse(input);
  return r.success ? [] : r.error.issues.map((i) => i.message);
};

describe("signupSchema", () => {
  it("accepts a valid signup", () => {
    expect(signupSchema.safeParse(valid).success).toBe(true);
  });

  it("requires a username and a well-formed email", () => {
    expect(messages({ ...valid, username: "" })).toContain("Username is required");
    expect(messages({ ...valid, email: "" })).toContain("Email is required");
    expect(messages({ ...valid, email: "not-an-email" })).toContain("Invalid email address");
  });

  it.each([
    ["ab", "3-30"],
    ["has space", "3-30"],
    ["emoji😀", "3-30"],
    ["a".repeat(31), "3-30"],
  ])("rejects username %s", (username, fragment) => {
    expect(messages({ ...valid, username }).join(" ")).toContain(fragment);
  });

  it.each([
    ["Sh0rt!", "at least 8 characters"],
    ["NOLOWER1!", "lowercase"],
    ["noupper1!", "uppercase"],
    ["NoNumber!!", "number"],
    ["NoSpecial12", "special character"],
  ])("rejects password %s (%s)", (password, fragment) => {
    expect(messages({ ...valid, password }).join(" ")).toContain(fragment);
  });
});
