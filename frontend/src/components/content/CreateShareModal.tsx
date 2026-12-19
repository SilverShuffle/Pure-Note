"use client";

import { useState } from "react";
import axios from "axios";
import { Check, Copy, Globe, Lock, Users } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";
import { TextField } from "../ui/Field";
import { ShareUserPicker } from "./ShareUserPicker";
import { API_BASE, SHARE_URL } from "../../lib/config";
import { getToken } from "../../lib/auth";
import { cn } from "../../lib/cn";
import {
  type BrainVisibility,
  PRIVATE_STATUS,
  type ShareableUser,
  type ShareStatus,
} from "../../lib/brainSharing";

interface CreateShareModalProps {
  open: boolean;
  /** What is saved on the server right now. */
  status: ShareStatus;
  onCloseShare: () => void;
  /** Called with the new saved state after every successful change. */
  onUpdate: (status: ShareStatus) => void;
}

const OPTIONS: { value: BrainVisibility; label: string; icon: ReactNode; blurb: string }[] = [
  { value: "private", label: "Private", icon: <Lock />, blurb: "Only you can see your brain." },
  {
    value: "shared",
    label: "Shared",
    icon: <Users />,
    blurb:
      "Only the people you pick can open it. They need to be logged in. It isn't listed in the Public Vault.",
  },
  {
    value: "public",
    label: "Public",
    icon: <Globe />,
    blurb: "Anyone with the link can view and search it, and it shows up in the Public Vault.",
  },
];

const sameIds = (a: ShareableUser[], b: ShareableUser[]) =>
  a.length === b.length && a.every((u) => b.some((v) => v._id === u._id));

const errorText = (e: unknown, fallback: string) =>
  (axios.isAxiosError(e) ? e.response?.data?.message : undefined) || fallback;

export function CreateShareModal({ open, status, onCloseShare, onUpdate }: CreateShareModalProps) {
  const token = getToken();
  const [mode, setMode] = useState<BrainVisibility>(status.type);
  const [brainName, setBrainName] = useState(status.brainName);
  const [recipients, setRecipients] = useState<ShareableUser[]>(status.sharedWith);
  // New shares start with chat on; existing ones show what is saved.
  const [chatEnabled, setChatEnabled] = useState(
    status.type === "private" ? true : !!status.chatEnabled,
  );
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const name = brainName.trim();
  const link = status.hash ? `${SHARE_URL}/brain/${status.hash}` : "";
  const showLink = mode !== "private" && status.type === mode;
  const active = OPTIONS.find((o) => o.value === mode)!;

  const unchanged =
    status.type === mode &&
    status.brainName === name &&
    !!status.chatEnabled === chatEnabled &&
    (mode !== "shared" || sameIds(status.sharedWith, recipients));
  const missing =
    mode === "private"
      ? ""
      : !name
        ? "Give your brain a name."
        : mode === "shared" && recipients.length === 0
          ? "Pick at least one person."
          : "";

  const run = async (action: () => Promise<ShareStatus>, failed: string) => {
    setSaving(true);
    setError("");
    try {
      onUpdate(await action());
      setCopied(false);
    } catch (e) {
      setError(errorText(e, failed));
    } finally {
      setSaving(false);
    }
  };

  const save = () =>
    run(async () => {
      const { data } = await axios.post<ShareStatus>(
        `${API_BASE}/brain/share`,
        {
          brainName: name,
          visibility: mode,
          sharedWith: mode === "shared" ? recipients.map((u) => u._id) : [],
          chatEnabled,
        },
        { headers: { Authorization: token } },
      );
      return data;
    }, "Could not save sharing settings");

  const makePrivate = () =>
    run(async () => {
      await axios.delete(`${API_BASE}/brain/unshare`, { headers: { Authorization: token } });
      return PRIVATE_STATUS;
    }, "Could not make your brain private");

  const copy = () => {
    navigator.clipboard.writeText(link);
    setCopied(true);
  };

  const actionLabel =
    status.type === mode ? "Save changes" : mode === "shared" ? "Share brain" : "Make public";

  return (
    <Modal open={open} onClose={onCloseShare} title="Share your brain" widthClass="max-w-lg">
      <div className="space-y-5">
        <div
          role="radiogroup"
          aria-label="Who can see your brain"
          className="grid grid-cols-3 gap-1 rounded-full bg-tonal p-1"
        >
          {OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={mode === o.value}
              onClick={() => {
                setMode(o.value);
                setError("");
              }}
              className={cn(
                "inline-flex h-10 items-center justify-center gap-2 rounded-full text-sm font-medium transition-colors [&>svg]:size-4",
                mode === o.value ? "bg-surface text-ink shadow-g1" : "text-ink-soft hover:text-ink",
              )}
            >
              {o.icon}
              {o.label}
            </button>
          ))}
        </div>

        <p className="text-sm text-ink-soft">{active.blurb}</p>

        {mode !== "private" && (
          <TextField
            label="Brain name"
            placeholder="Enter brain name"
            value={brainName}
            maxLength={80}
            onChange={(e) => setBrainName(e.target.value)}
          />
        )}

        {mode === "shared" && <ShareUserPicker selected={recipients} onChange={setRecipients} />}

        {mode !== "private" && (
          <div className="flex items-center gap-4 rounded-2xl bg-tonal px-4 py-3">
            <div className="min-w-0 flex-1">
              <p id="chat-switch-label" className="text-sm font-medium text-ink">
                Allow chat, likes and comments
              </p>
              <p className="text-xs text-ink-soft">
                {mode === "shared"
                  ? "The people you picked can chat, like and comment on your items."
                  : "Logged-in visitors can chat, like and comment. You can delete any message or comment."}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={chatEnabled}
              aria-labelledby="chat-switch-label"
              onClick={() => setChatEnabled((v) => !v)}
              className={cn(
                "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors",
                chatEnabled ? "bg-brand" : "bg-line",
              )}
            >
              <span
                className={cn(
                  "inline-block size-5 rounded-full bg-white shadow-g1 transition-transform",
                  chatEnabled ? "translate-x-5" : "translate-x-0.5",
                )}
              />
            </button>
          </div>
        )}

        {showLink && (
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <TextField
                label={mode === "shared" ? "Link (only picked users can open it)" : "Public link"}
                value={link}
                readOnly
                onFocus={(e) => e.currentTarget.select()}
              />
            </div>
            <Button
              startIcon={copied ? <Check /> : <Copy />}
              variant="primary"
              size="lg"
              onClick={copy}
              text={copied ? "Copied" : "Copy"}
            />
          </div>
        )}

        {(error || missing) && (
          <p
            className={cn("text-sm", error ? "text-danger" : "text-ink-soft")}
            role={error ? "alert" : undefined}
          >
            {error || missing}
          </p>
        )}

        <div className="flex justify-end">
          {mode === "private" ? (
            status.type !== "private" && (
              <Button
                variant="danger"
                onClick={makePrivate}
                disabled={saving}
                text="Stop sharing"
              />
            )
          ) : (
            <Button
              variant="primary"
              onClick={save}
              disabled={saving || unchanged || !!missing}
              text={saving ? "Saving…" : actionLabel}
            />
          )}
        </div>
      </div>
    </Modal>
  );
}
