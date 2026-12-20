"use client";

import { useState } from "react";
import axios from "axios";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";
import { TextArea, TextField } from "../ui/Field";
import { CollectionPicker } from "./CollectionPicker";
import { API_BASE } from "@/lib/config";
import { getToken } from "@/lib/auth";
import { type ContentItem, getContentType } from "@/lib/contentTypes";
import type { Collection } from "@/lib/collections";
import { resolveLinkType, withProtocol } from "@/lib/platform";

interface CreateContentModalProps {
  open: boolean;
  onClose: () => void;
  /** Called after a successful save. Gets the updated item when editing. */
  onSaved: (updated?: ContentItem) => void;
  /** Pass an item to edit it; omit to create a new one. */
  initial?: ContentItem | null;
  /** The brain a new item is saved into. Editing never moves an item. */
  brainId: string;
  /** The brain's existing collections, newest state owned by the parent. */
  collections: Collection[];
  /** Creates a collection (POST) and adds it to the parent's list. */
  onCreateCollection: (name: string) => Promise<Collection>;
}

export function CreateContentModal({
  open,
  onClose,
  onSaved,
  initial,
  brainId,
  collections,
  onCreateCollection,
}: CreateContentModalProps) {
  const isEdit = Boolean(initial);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [link, setLink] = useState(initial?.link ?? "");
  const [description, setDescription] = useState(
    initial?.userDescription ?? initial?.description ?? "",
  );
  // Empty = General (the default), so choosing a collection stays optional.
  const [collectionIds, setCollectionIds] = useState<string[]>(initial?.collections ?? []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // "youtube.com/x" is accepted: https:// is added for the user.
  const trimmed = withProtocol(link);
  const unchanged = Boolean(initial) && trimmed === (initial?.link ?? "");
  const type = unchanged ? initial!.type : trimmed ? resolveLinkType(trimmed) : "Notes";
  const isNote = !trimmed;

  const validate = () => {
    if (!type) return "That doesn't look like a valid web link";
    if (isNote && !title.trim()) return "Add a link, or a title for a note";
    if (isNote && !description.trim()) return "Description is required for Notes";
    return "";
  };

  const handleSubmit = async () => {
    const problem = validate();
    if (problem) return setError(problem);

    setSaving(true);
    setError("");
    const body = {
      title: title.trim(),
      link: trimmed,
      description: description.trim(),
      collectionIds,
      brainId,
    };
    const headers = { Authorization: getToken() };
    try {
      if (initial) {
        const { data } = await axios.put<{ content: ContentItem }>(
          `${API_BASE}/content/${initial._id}`,
          body,
          { headers },
        );
        onSaved(data.content);
      } else {
        await axios.post(`${API_BASE}/content`, body, { headers });
        onSaved();
      }
      onClose();
    } catch (e) {
      const msg = axios.isAxiosError(e) ? e.response?.data?.message : undefined;
      setError(msg || (isEdit ? "Content could not be updated" : "Content could not be added"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? "Edit content" : "Add content"}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit();
        }}
      >
        <TextField
          label="Link (leave empty for a note)"
          autoFocus
          placeholder="https://"
          value={link}
          onChange={(e) => setLink(e.target.value)}
        />
        <p className="text-xs text-ink-soft">
          {type === "Link"
            ? "Will be saved under Links. We'll try to fetch its details."
            : type
              ? `Will be saved as ${getContentType(type).label}`
              : "Enter a valid web address"}
        </p>

        <TextField
          label={isNote ? "Title" : "Title (optional)"}
          placeholder={isNote ? "Give it a name" : "Leave empty to use the page title"}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />

        <TextArea
          label={isNote ? "Description" : "Description (optional)"}
          placeholder={isNote ? "Write your note" : "Add some context to help search find it"}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        <CollectionPicker
          collections={collections}
          value={collectionIds}
          onChange={setCollectionIds}
          onCreate={onCreateCollection}
        />

        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" text="Cancel" onClick={onClose} />
          <Button
            variant="primary"
            text={
              saving
                ? link.trim()
                  ? "Fetching details…"
                  : "Saving…"
                : isEdit
                  ? "Save changes"
                  : "Save"
            }
            type="submit"
            disabled={saving}
          />
        </div>
      </form>
    </Modal>
  );
}
