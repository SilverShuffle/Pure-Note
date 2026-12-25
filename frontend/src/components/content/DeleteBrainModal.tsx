"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import type { Brain } from "@/lib/brains";

interface DeleteBrainModalProps {
  brain: Brain;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

/** Deleting a brain that has content: the owner has to type its name first. */
export function DeleteBrainModal({ brain, onClose, onConfirm }: DeleteBrainModalProps) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const matches = typed.trim() === brain.brainName.trim();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!matches || busy) return;
    setBusy(true);
    await onConfirm();
    setBusy(false);
  }

  return (
    <Modal open onClose={onClose} title="Delete brain">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <p className="break-words text-sm text-ink-soft">
          This permanently deletes <strong className="text-ink">{brain.brainName}</strong> and
          everything in it ({brain.itemCount} items, its collections, chat and comments).
        </p>
        <TextField
          label="Type the brain name to confirm"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          autoComplete="off"
          autoFocus
        />
        <Button
          type="submit"
          variant="danger"
          text={busy ? "Deleting..." : "Delete brain"}
          disabled={!matches || busy}
          fullWidth
        />
      </form>
    </Modal>
  );
}
