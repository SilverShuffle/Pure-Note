"use client";

import { TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { clearToken } from "@/lib/auth";
import { DELETE_CONFIRMATION, deleteAccount, isDeleteConfirmed } from "@/lib/deleteAccount";
import { passkeyErrorMessage } from "@/lib/passkey";

/**
 * "Danger zone" of the account page. Deleting needs the word "delete" to be typed first
 * (the same idea as deleting a repository on GitHub), then signs the person out.
 */
export function DeleteAccount({ token }: { token: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function close() {
    if (busy) return;
    setOpen(false);
    setTyped("");
    setError("");
  }

  async function confirm() {
    if (!isDeleteConfirmed(typed) || busy) return;
    setError("");
    setBusy(true);
    try {
      await deleteAccount(token);
      clearToken();
      router.replace("/");
    } catch (err) {
      setError(passkeyErrorMessage(err));
      setBusy(false);
    }
  }

  return (
    <section className="mt-8 space-y-3 border-t border-line pt-8">
      <h2 className="text-left text-sm font-medium text-danger">Danger zone</h2>
      <div className="flex items-center gap-3 rounded-2xl border border-line px-4 py-3">
        <div className="min-w-0 flex-1 text-left">
          <p className="text-sm font-medium text-ink">Delete this account</p>
          <p className="text-xs text-ink-soft">
            Permanently removes your account and everything in it. This can&apos;t be undone.
          </p>
        </div>
        <Button variant="danger" size="sm" text="Delete account" onClick={() => setOpen(true)} />
      </div>

      <Modal open={open} onClose={close} title="Delete your account?">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            confirm();
          }}
        >
          <div className="flex gap-3 rounded-2xl border border-line bg-danger-tonal px-4 py-3 text-left text-sm text-ink">
            <TriangleAlert className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden />
            <div className="space-y-1.5">
              <p className="font-medium">This is permanent and can&apos;t be undone.</p>
              <ul className="list-disc space-y-1 pl-4 text-ink-soft">
                <li>All your brains, with every saved link and note in them, are deleted.</li>
                <li>Brains you shared stop working for everyone you shared them with.</li>
                <li>Your chat messages, comments and likes in other brains are removed.</li>
                <li>Your username becomes available to other people.</li>
              </ul>
            </div>
          </div>

          <TextField
            label={`To confirm, type "${DELETE_CONFIRMATION}" below`}
            value={typed}
            onChange={(e) => {
              setTyped(e.target.value);
              setError("");
            }}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            autoFocus
            disabled={busy}
          />

          {error && (
            <p role="alert" className="text-left text-sm text-danger">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="secondary" text="Cancel" onClick={close} disabled={busy} />
            <Button
              type="submit"
              variant="danger"
              text={busy ? "Deleting…" : "Delete my account"}
              disabled={!isDeleteConfirmed(typed) || busy}
            />
          </div>
        </form>
      </Modal>
    </section>
  );
}
