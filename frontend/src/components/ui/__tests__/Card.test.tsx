import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { CardEngagement } from "@/hooks/useBrainEngagement";
import type { ContentItem } from "@/lib/contentTypes";
import { Card } from "../Card";

const note = {
  _id: "1",
  title: "My note",
  type: "Notes",
  description: "hello",
  createdAt: "2026-12-01T10:00:00.000Z",
} as unknown as ContentItem;

const engagement = (over: Partial<CardEngagement> = {}): CardEngagement => ({
  likes: 0,
  liked: false,
  comments: 0,
  canLike: true,
  onLike: vi.fn(),
  onComments: vi.fn(),
  ...over,
});

describe("Card likes and comments", () => {
  it("shows no like or comment buttons without engagement (private board, switched off)", () => {
    render(<Card item={note} />);
    expect(screen.queryByRole("button", { name: /like/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /comments/i })).toBeNull();
  });

  it("shows counts and calls the handlers", () => {
    const e = engagement({ likes: 1200, comments: 3 });
    render(<Card item={note} engagement={e} />);
    fireEvent.click(screen.getByRole("button", { name: "Like" }));
    fireEvent.click(screen.getByRole("button", { name: "Comments (3)" }));
    expect(e.onLike).toHaveBeenCalledOnce();
    expect(e.onComments).toHaveBeenCalledOnce();
    expect(screen.getByText("1.2k")).toBeTruthy();
    expect(screen.getByText("3")).toBeTruthy();
  });

  it("marks a liked item as pressed", () => {
    render(<Card item={note} engagement={engagement({ liked: true, likes: 1 })} />);
    expect(screen.getByRole("button", { name: "Unlike" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
  });

  it("disables liking for visitors who aren't logged in, but still lets them read comments", () => {
    const e = engagement({ canLike: false });
    render(<Card item={note} engagement={e} />);
    const like = screen.getByRole("button", { name: "Like" }) as HTMLButtonElement;
    expect(like.disabled).toBe(true);
    expect(like.title).toBe("Log in to like");
    fireEvent.click(screen.getByRole("button", { name: "Comments" }));
    expect(e.onComments).toHaveBeenCalledOnce();
  });
});
