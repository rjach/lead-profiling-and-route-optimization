"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";

const NOTE_MAX_LENGTH = 500;
const BUTTON_SIZE = "h-11 sm:h-7";

interface StopNoteProps {
  leadName: string;
  note: string | null;
  onSave: (note: string) => void;
  /** The way back to the outcome buttons, kept on the same row. */
  children?: React.ReactNode;
}

/** What the rep wrote about a visit, and the small form to write it. */
export function StopNote({ leadName, note, onSave, children }: StopNoteProps) {
  const [isEditing, setIsEditing] = React.useState(false);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSave(String(new FormData(event.currentTarget).get("note") ?? ""));
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <form onSubmit={handleSubmit} className="flex flex-col gap-2 pt-2">
        <Field label={`Note on ${leadName}`}>
          <Textarea
            autoFocus
            name="note"
            rows={3}
            maxLength={NOTE_MAX_LENGTH}
            defaultValue={note ?? ""}
            placeholder="Asked for a price list on paper bags. Call back on Friday."
          />
        </Field>
        <div className="flex gap-2">
          <Button type="submit" variant="primary" className="h-11 sm:h-9">
            Save note
          </Button>
          <Button variant="ghost" className="h-11 sm:h-9" onClick={() => setIsEditing(false)}>
            Cancel
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="flex flex-col gap-1 pt-1">
      {note ? <p className="text-body break-words whitespace-pre-line text-fg-2">{note}</p> : null}
      <div className="-ml-2.5 flex flex-wrap">
        <Button size="sm" variant="ghost" className={BUTTON_SIZE} onClick={() => setIsEditing(true)}>
          {note ? "Edit note" : "Add a note"}
        </Button>
        {children}
      </div>
    </div>
  );
}
