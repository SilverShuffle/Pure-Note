"use client";

import { useState, useEffect } from "react";
import axios from "axios";
import { Check, Copy, Globe, Lock } from "lucide-react";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";
import { TextField } from "../ui/Field";
import { API_BASE } from "../../lib/config";
import { SHARE_URL } from "../../lib/config";
import { getToken } from "../../lib/auth";

interface CreateShareModalProps {
  open: boolean;
  type: "public" | "private";
  onCloseShare: () => void;
  onUpdateType: (newMode: "public" | "private") => void;
  existingHash?: string;
}

export function CreateShareModal({
  open,
  type,
  onCloseShare,
  onUpdateType,
  existingHash,
}: CreateShareModalProps) {
  const token = getToken();
  const [url, setUrl] = useState("None");
  const [copiedIcon, setCopiedIcon] = useState(false);
  const [brainType, setBrainType] = useState(type);
  const [brainName, setBrainName] = useState("");

  useEffect(() => {
    if (type === "public" && existingHash) {
      setUrl(`${SHARE_URL}/brain/${existingHash}`);
    }
    setBrainType(type);
  }, []);

  const handleCopy = () => {
    navigator.clipboard.writeText(url);
    setCopiedIcon(true);
  };

  const shareBrain = async () => {
    try {
      const { data } = await axios.post(
        `${API_BASE}/brain/share`,
        { brainName },
        {
          headers: { Authorization: token },
        },
      );
      //@ts-ignore
      const shareURL = `${SHARE_URL}/brain/${data.hash}`;
      setUrl(shareURL);
      setBrainType("public");
      setCopiedIcon(false);
      onUpdateType("public");
    } catch (error) {
      console.error("Share failed", error);
    }
  };

  const unShareBrain = async () => {
    try {
      await axios.delete(`${API_BASE}/brain/unshare`, {
        headers: { Authorization: token },
      });
      setBrainType("private");
      setUrl("");
      setCopiedIcon(false);
      onUpdateType("private");
    } catch (error) {
      console.error("Unshare failed", error);
    }
  };

  return (
    <Modal open={open} onClose={onCloseShare} title="Share your brain">
      {brainType === "public" && (
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-2xl bg-brand-tonal p-4 text-sm text-brand-on-tonal">
            <Globe className="mt-0.5 size-5 shrink-0" />
            <p>Your brain is public. Anyone with this link can view and search it.</p>
          </div>

          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <TextField label="Public link" value={url} readOnly onFocus={(e) => e.currentTarget.select()} />
            </div>
            <Button
              startIcon={copiedIcon ? <Check /> : <Copy />}
              variant="primary"
              size="lg"
              onClick={handleCopy}
              text={copiedIcon ? "Copied" : "Copy"}
            />
          </div>

          <div className="flex justify-end">
            <Button variant="danger" onClick={unShareBrain} text="Stop sharing" />
          </div>
        </div>
      )}

      {brainType === "private" && (
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-2xl bg-tonal p-4 text-sm text-ink-soft">
            <Lock className="mt-0.5 size-5 shrink-0" />
            <p>Your brain is private. Name it and publish it to the Public Vault to get a link.</p>
          </div>

          <TextField
            label="Brain name"
            placeholder="Enter brain name"
            value={brainName}
            onChange={(e) => setBrainName(e.target.value)}
          />

          <div className="flex justify-end">
            <Button variant="primary" onClick={shareBrain} text="Share brain" />
          </div>
        </div>
      )}
    </Modal>
  );
}
