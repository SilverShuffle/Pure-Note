import axios from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { deleteAccount, isDeleteConfirmed } from "../deleteAccount";

vi.mock("axios");

afterEach(() => vi.clearAllMocks());

describe("isDeleteConfirmed", () => {
  it.each(["delete", "Delete", "  DELETE "])("accepts %j", (typed) => {
    expect(isDeleteConfirmed(typed)).toBe(true);
  });
  it.each(["", "del", "deleted", "delete my account", "remove"])("rejects %j", (typed) => {
    expect(isDeleteConfirmed(typed)).toBe(false);
  });
});

describe("deleteAccount", () => {
  it("sends DELETE /me with the token and the confirmation word", async () => {
    vi.mocked(axios.delete).mockResolvedValue({ data: {} });
    await deleteAccount("tok");
    const [url, config] = vi.mocked(axios.delete).mock.calls[0];
    expect(url).toMatch(/\/me$/);
    expect(config).toMatchObject({
      headers: { Authorization: "tok" },
      data: { confirmation: "delete" },
    });
  });
});
