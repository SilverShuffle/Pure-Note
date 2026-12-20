import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { UsernameSuggestions } from "../UsernameSuggestions";

describe("UsernameSuggestions", () => {
  it("renders nothing without suggestions", () => {
    const { container } = render(<UsernameSuggestions suggestions={[]} onPick={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows each suggestion as @name and reports the one that was picked", async () => {
    const onPick = vi.fn();
    render(<UsernameSuggestions suggestions={["jane_doe", "janedoe"]} onPick={onPick} />);
    await userEvent.click(screen.getByRole("button", { name: "@janedoe" }));
    expect(onPick).toHaveBeenCalledWith("janedoe");
  });

  it("offers a shuffle button only when it can handle it", async () => {
    const onShuffle = vi.fn();
    const { rerender } = render(<UsernameSuggestions suggestions={["a_b"]} onPick={() => {}} />);
    expect(screen.queryByRole("button", { name: /more suggestions/i })).toBeNull();

    rerender(<UsernameSuggestions suggestions={["a_b"]} onPick={() => {}} onShuffle={onShuffle} />);
    await userEvent.click(screen.getByRole("button", { name: /more suggestions/i }));
    expect(onShuffle).toHaveBeenCalledOnce();
  });
});
