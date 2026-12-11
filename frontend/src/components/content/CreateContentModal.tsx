"use client";

import { useState } from "react";
import axios from "axios";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";
import { SelectField, TextArea, TextField } from "../ui/Field";
import { API_BASE } from "@/lib/config";
import { getToken } from "@/lib/auth";
import { CONTENT_TYPES, type ContentItem, getContentType } from "@/lib/contentTypes";

interface CreateContentModalProps {
  open: boolean;
  onClose: () => void;
  /** Called after a successful save. Gets the updated item when editing. */
  onSaved: (updated?: ContentItem) => void;
  /** Pass an item to edit it; omit to create a new one. */
  initial?: ContentItem | null;
}

export function CreateContentModal({ open, onClose, onSaved, initial }: CreateContentModalProps) {
  const isEdit = Boolean(initial);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [link, setLink] = useState(initial?.link ?? "");
  const [type, setType] = useState<string>(initial?.type ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const def = type ? getContentType(type) : null;

  const validate = () => {
    if (!title.trim()) return "Title is required";
    if (!def) return "Type is required";
    if (def.linkRequired && !link.trim()) return `Link is required for ${def.label}`;
    if (link.trim() && !/^https?:\/\//i.test(link.trim())) return "Link must start with http:// or https://";
    if (def.descriptionRequired && !description.trim()) return `Description is required for ${def.label}`;
    return "";
  };

  const handleSubmit = async () => {
    const problem = validate();
    if (problem) return setError(problem);

    setSaving(true);
    setError("");
    const body = { title: title.trim(), link: link.trim(), type, description: description.trim() };
    const headers = { Authorization: getToken() };
    try {
      if (initial) {
        const { data } = await axios.put<{ content: ContentItem }>(`${API_BASE}/content/${initial._id}`, body, { headers });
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
        <TextField label="Title" placeholder="Give it a name" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />

        <SelectField label="Type" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="" disabled hidden>
            Choose a type
          </option>
          {CONTENT_TYPES.map((t) => (
            <option key={t.type} value={t.type}>
              {t.label}
            </option>
          ))}
        </SelectField>

        <TextField
          label={def && !def.linkRequired ? "Link (optional)" : "Link"}
          placeholder={def?.linkPlaceholder ?? "https://"}
          value={link}
          onChange={(e) => setLink(e.target.value)}
        />

        <TextArea
          label={def?.descriptionRequired ? "Description" : "Description (optional)"}
          placeholder={def?.descriptionRequired ? "Write your note" : "Add some context to help search find it"}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" text="Cancel" onClick={onClose} />
          <Button variant="primary" text={saving ? "Saving…" : isEdit ? "Save changes" : "Save"} type="submit" disabled={saving} />
        </div>
      </form>
    </Modal>
  );
}
