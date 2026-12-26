"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { ColorSwatchPicker } from "@/components/ui/color-swatch-picker";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { getRepColor, type RepColorId } from "@/components/ui/rep-colors";
import { toast } from "@/components/ui/toaster";
import { createRep, updateRep } from "@/server/rep-actions";
import type { ActionResult } from "@/server/result";
import type { RepInput, RepView } from "@/server/types";
import { firstFreeColorId, repColorIdFromHex } from "./rep-color-id";

type FieldErrors = Record<string, string>;

const UNREACHABLE = "We could not reach the server. Check your connection and try again.";

function saveRep(rep: RepView | null, input: RepInput): Promise<ActionResult<unknown>> {
  return rep ? updateRep(rep.id, input) : createRep(input);
}

function focusFirstInvalid(form: HTMLFormElement | null) {
  form?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
}

interface RepFormProps {
  /** The rep being edited, or null when adding one. */
  rep: RepView | null;
  usedColorIds: readonly RepColorId[];
  onSaved: () => void;
}

/** Mounted when the dialog opens, so every opening starts from the rep's stored values. */
function RepForm({ rep, usedColorIds, onSaved }: RepFormProps) {
  const formId = React.useId();
  const colorLabelId = React.useId();
  const formRef = React.useRef<HTMLFormElement>(null);
  const nameRef = React.useRef<HTMLInputElement>(null);
  const [name, setName] = React.useState(rep?.name ?? "");
  const [phone, setPhone] = React.useState(rep?.phone ?? "");
  const [colorId, setColorId] = React.useState<RepColorId>(
    () => (rep ? repColorIdFromHex(rep.color) : null) ?? firstFreeColorId(usedColorIds),
  );
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => focusFirstInvalid(formRef.current), [errors]);

  const clearError = (field: string) => {
    if (errors[field]) setErrors((current) => Object.fromEntries(Object.entries(current).filter(([key]) => key !== field)));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setFormError(null);
    try {
      const result = await saveRep(rep, { name, phone, color: getRepColor(colorId).hex });
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setFormError(result.fieldErrors ? null : result.error);
        return;
      }
      toast.success(rep ? `${name.trim()} saved` : `${name.trim()} added`);
      onSaved();
    } catch {
      setFormError(UNREACHABLE);
    } finally {
      setSaving(false);
    }
  };

  return (
    <DialogContent
      // Without this the close button, which comes first in the dialog, takes the focus.
      initialFocus={nameRef}
      title={rep ? `Edit ${rep.name}` : "Add rep"}
      footer={
        <>
          <DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose>
          <Button type="submit" form={formId} variant="primary" loading={saving}>
            {rep ? "Save rep" : "Add rep"}
          </Button>
        </>
      }
    >
      <form ref={formRef} id={formId} noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        <Field label="Name" error={errors.name}>
          <Input
            ref={nameRef}
            name="name"
            autoComplete="off"
            autoCapitalize="words"
            spellCheck={false}
            enterKeyHint="next"
            placeholder="Aarav Shrestha"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              clearError("name");
            }}
          />
        </Field>
        <Field label="Phone" optional error={errors.phone}>
          <Input
            type="tel"
            name="phone"
            autoComplete="off"
            enterKeyHint="done"
            placeholder="984-1234567"
            value={phone}
            onChange={(event) => {
              setPhone(event.target.value);
              clearError("phone");
            }}
          />
        </Field>
        <div className="flex flex-col gap-2">
          <span id={colorLabelId} className="text-small font-medium text-fg">
            Colour
          </span>
          <ColorSwatchPicker
            aria-labelledby={colorLabelId}
            className="flex-col items-start"
            value={colorId}
            onValueChange={(next) => {
              setColorId(next);
              clearError("color");
            }}
            usedIds={usedColorIds}
          />
          {errors.color ? <p className="text-caption text-danger-text">{errors.color}</p> : null}
        </div>
        {formError ? (
          <p role="alert" className="text-small text-danger-text">
            {formError}
          </p>
        ) : null}
      </form>
    </DialogContent>
  );
}

export interface RepFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The rep to edit. Null adds a new one. */
  rep: RepView | null;
  /** The whole team, to mark the colours that are taken. */
  reps: readonly RepView[];
}

/** Adds a rep or edits one. */
export function RepFormDialog({ open, onOpenChange, rep, reps }: RepFormDialogProps) {
  const usedColorIds = reps
    .filter((other) => other.id !== rep?.id)
    .flatMap((other) => repColorIdFromHex(other.color) ?? []);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <RepForm key={rep?.id ?? "new"} rep={rep} usedColorIds={usedColorIds} onSaved={() => onOpenChange(false)} />
    </Dialog>
  );
}
