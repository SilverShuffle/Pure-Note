"use client";

import { useState } from "react";
import axios from "axios";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";
import { SelectField, TextArea, TextField } from "../ui/Field";
import { API_BASE } from "../../lib/config";
import { getToken } from "../../lib/auth";

interface CreateContentModalProps {
  open: boolean;
  onClose: () => void;
}

export function CreateContentModal({ open, onClose }: CreateContentModalProps) {
  const token = getToken();
  const [title, setTitle] = useState("");
  const [link, setLink] = useState("");
  const [type, setType] = useState("");
  const [description, setDescription] = useState("");

  const handleSubmit = async () => {
    if (!title.trim()) {
      alert("Title is required");
      return;
    }

    if (!type.trim()) {
      alert(`Type is required`);
      return;
    }

    const linkRequired = !(type === "Music" || type === "Notes");
    if (linkRequired && !link.trim()) {
      alert(`Link is required for ${type}`);
      return;
    }

    const descRequired = type === "Notes";
    if (descRequired && !description.trim()) {
      alert(`Description is required for Notes`);
      return;
    }

    try {
      const added = await axios.post(
        `${API_BASE}/content`,
        { title, link, type, description },
        { headers: { Authorization: token } },
      );

      if (added) {
        onClose();
      }
    } catch (e) {
      alert("Content cannot be added");
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Add content">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit();
        }}
      >
        <TextField
          label="Title"
          placeholder="Give it a name"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          autoFocus
        />

        <SelectField label="Type" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="" disabled hidden>
            Choose a type
          </option>
          <option value="Notes">Notes</option>
          <option value="Twitter">Twitter</option>
          <option value="Youtube">Youtube</option>
          <option value="Instagram">Instagram</option>
          <option value="Music">Music</option>
          <option value="Link">Link</option>
        </SelectField>

        <TextField
          label={type === "Music" || type === "Notes" ? "Link (optional)" : "Link"}
          placeholder="https://"
          value={link}
          onChange={(e) => setLink(e.target.value)}
        />

        <TextArea
          label={type === "Notes" ? "Description" : "Description (optional)"}
          placeholder={type === "Notes" ? "Write your note" : "Add some context to help search find it"}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" text="Cancel" onClick={onClose} />
          <Button variant="primary" text="Save" type="submit" />
        </div>
      </form>
    </Modal>
  );
}
