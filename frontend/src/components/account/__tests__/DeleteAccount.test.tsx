import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DeleteAccount } from "../DeleteAccount";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

const deleteAccount = vi.fn();
vi.mock("@/lib/deleteAccount", async (orig) => ({
  ...(await orig<typeof import("@/lib/deleteAccount")>()),
  deleteAccount: (...a: unknown[]) => deleteAccount(...a),
}));

const clearToken = vi.fn();
vi.mock("@/lib/auth", () => ({ clearToken: () => clearToken() }));

beforeEach(() => vi.clearAllMocks());

const openDialog = async () => {
  render(<DeleteAccount token="tok" />);
  await userEvent.click(screen.getByRole("button", { name: "Delete account" }));
};
const finalButton = () => screen.getByRole("button", { name: "Delete my account" });

describe("DeleteAccount", () => {
  it("does nothing until the person opens the dialog", () => {
    render(<DeleteAccount token="tok" />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("keeps the final button disabled until 'delete' is typed", async () => {
    await openDialog();
    expect(finalButton()).toBeDisabled();

    await userEvent.type(screen.getByRole("textbox"), "del");
    expect(finalButton()).toBeDisabled();

    await userEvent.type(screen.getByRole("textbox"), "ete");
    expect(finalButton()).toBeEnabled();
  });

  it("deletes, signs out and leaves the page once confirmed", async () => {
    deleteAccount.mockResolvedValue(undefined);
    await openDialog();
    await userEvent.type(screen.getByRole("textbox"), "delete");
    await userEvent.click(finalButton());

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
    expect(deleteAccount).toHaveBeenCalledWith("tok");
    expect(clearToken).toHaveBeenCalledOnce();
  });

  it("stays signed in and shows the error when the server refuses", async () => {
    deleteAccount.mockRejectedValue(new Error("boom"));
    await openDialog();
    await userEvent.type(screen.getByRole("textbox"), "delete");
    await userEvent.click(finalButton());

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(clearToken).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });

  it("Cancel closes the dialog and forgets what was typed", async () => {
    await openDialog();
    await userEvent.type(screen.getByRole("textbox"), "delete");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Delete account" }));
    expect(screen.getByRole("textbox")).toHaveValue("");
  });
});
