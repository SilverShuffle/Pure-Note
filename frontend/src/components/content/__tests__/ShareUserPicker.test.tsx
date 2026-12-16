import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axios from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ShareableUser } from "@/lib/brainSharing";
import { ShareUserPicker } from "../ShareUserPicker";

vi.mock("axios", () => ({ default: { get: vi.fn(), isCancel: vi.fn(() => false) } }));
const get = vi.mocked(axios.get);

const sam: ShareableUser = { _id: "1", username: "sam", displayName: "Sam Lee", avatarUrl: null };
const ana: ShareableUser = { _id: "2", username: "ana", displayName: null, avatarUrl: null };

beforeEach(() => {
  get.mockReset();
  get.mockResolvedValue({ data: [sam, ana] });
  localStorage.setItem("token", "tok-123");
});

describe("ShareUserPicker", () => {
  it("shows a loading state, then lists the users", async () => {
    render(<ShareUserPicker selected={[]} onChange={() => {}} />);
    expect(screen.getByText("Loading people…")).toBeInTheDocument();
    expect(await screen.findByText("Sam Lee")).toBeInTheDocument();
    expect(screen.getByText("@sam")).toBeInTheDocument();
    expect(screen.getByText("ana")).toBeInTheDocument(); // no display name: shows the username
  });

  it("loads from the right endpoint with the login token", async () => {
    render(<ShareUserPicker selected={[]} onChange={() => {}} />);
    await screen.findByText("Sam Lee");
    const [url, config] = get.mock.calls[0];
    expect(url).toBe("http://api.test/api/v1/brain/shareable-users");
    expect(config?.headers).toEqual({ Authorization: "tok-123" });
    expect(config?.params).toEqual({ q: undefined, limit: 50 });
  });

  it("selecting and deselecting a user calls onChange", async () => {
    const onChange = vi.fn();
    const { rerender } = render(<ShareUserPicker selected={[]} onChange={onChange} />);
    await userEvent.click(await screen.findByRole("checkbox", { name: /Sam Lee/ }));
    expect(onChange).toHaveBeenLastCalledWith([sam]);

    rerender(<ShareUserPicker selected={[sam]} onChange={onChange} />);
    expect(screen.getByRole("checkbox", { name: /Sam Lee/ })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(screen.getByRole("checkbox", { name: /ana/ })).toHaveAttribute("aria-checked", "false");
    await userEvent.click(screen.getByRole("checkbox", { name: /Sam Lee/ }));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it("selected users appear as removable chips", async () => {
    const onChange = vi.fn();
    render(<ShareUserPicker selected={[sam, ana]} onChange={onChange} />);
    await screen.findByRole("group", { name: "People" });
    await userEvent.click(screen.getByRole("button", { name: "Remove Sam Lee" }));
    expect(onChange).toHaveBeenCalledWith([ana]);
  });

  it("debounces typing: one request for the final text, none for the keystrokes in between", async () => {
    render(<ShareUserPicker selected={[]} onChange={() => {}} />);
    await screen.findByText("Sam Lee");
    await userEvent.type(screen.getByPlaceholderText("Search people by name"), "sam");
    await waitFor(() =>
      expect(get.mock.calls.at(-1)?.[1]?.params).toEqual({ q: "sam", limit: 50 }),
    );
    const queries = get.mock.calls.map(([, c]) => (c?.params as { q?: string } | undefined)?.q);
    expect(queries).not.toContain("s");
    expect(queries).not.toContain("sa");
  });

  it("explains an empty list, differently for a search and for no users at all", async () => {
    get.mockResolvedValue({ data: [] });
    render(<ShareUserPicker selected={[]} onChange={() => {}} />);
    expect(await screen.findByText("No other users have joined yet.")).toBeInTheDocument();
    await userEvent.type(screen.getByPlaceholderText("Search people by name"), "zzz");
    expect(await screen.findByText("No one matches that search.")).toBeInTheDocument();
  });

  it("shows an error message when loading fails", async () => {
    get.mockRejectedValue(new Error("network"));
    render(<ShareUserPicker selected={[]} onChange={() => {}} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load users. Try again.");
  });
});
