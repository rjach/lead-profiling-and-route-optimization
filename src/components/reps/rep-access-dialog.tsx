"use client";

import * as React from "react";
import { PASSWORD_MIN_LENGTH } from "@/lib/auth/config";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { grantRepAccess, resetRepPassword } from "@/server/rep-actions";
import type { RepView } from "@/server/types";

type FieldErrors = Record<string, string>;

/** Giving a rep a login, or choosing a new password for the one they have. */
export type AccessMode = "grant" | "reset";

const UNREACHABLE = "We could not reach the server. Check your connection and try again.";
const PASSWORD_HELPER = `At least ${PASSWORD_MIN_LENGTH} characters. Share it with the rep in person or by phone.`;

interface AccessFormProps {
  rep: RepView;
  mode: AccessMode;
  onDone: () => void;
}

/** Mounted on open, so every opening starts empty. */
function AccessForm({ rep, mode, onDone }: AccessFormProps) {
  const formId = React.useId();
  const firstInput = React.useRef<HTMLInputElement>(null);
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const clearError = (field: string) => setErrors((current) => ({ ...current, [field]: "" }));

  const save = () => (mode === "grant" ? grantRepAccess({ repId: rep.id, email, password }) : resetRepPassword(rep.id, password));

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setFormError(null);
    try {
      const result = await save();
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setFormError(result.fieldErrors ? null : result.error);
        return;
      }
      toast.success(successMessage(rep, mode, result.data));
      onDone();
    } catch {
      setFormError(UNREACHABLE);
    } finally {
      setSaving(false);
    }
  };

  return (
    <DialogContent
      initialFocus={firstInput}
      title={mode === "grant" ? `Give ${rep.name} app access` : `New password for ${rep.name}`}
      description={
        mode === "grant"
          ? "They sign in with this email on their phone and see only their own route. They cannot see leads or change plans."
          : "Their current password stops working and they are signed out on every device."
      }
      footer={
        <>
          <DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose>
          <Button type="submit" form={formId} variant="primary" loading={saving}>
            {mode === "grant" ? "Give access" : "Set password"}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        {mode === "grant" ? (
          <Field label="Email" error={errors.email}>
            <Input
              ref={firstInput}
              type="email"
              name="email"
              inputMode="email"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="rep@yourcompany.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                clearError("email");
              }}
            />
          </Field>
        ) : null}
        <Field
          label="Password"
          optional={mode === "grant"}
          helper={mode === "grant" ? `${PASSWORD_HELPER} Leave it empty if they already made an account with this email.` : PASSWORD_HELPER}
          error={errors.password}
        >
          <PasswordInput
            ref={mode === "reset" ? firstInput : undefined}
            name="password"
            autoComplete="new-password"
            placeholder="green tea at the corner shop"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              clearError("password");
            }}
          />
        </Field>
        {formError ? (
          <p role="alert" className="text-small text-danger-text">
            {formError}
          </p>
        ) : null}
      </form>
    </DialogContent>
  );
}

function successMessage(rep: RepView, mode: AccessMode, data: unknown): string {
  if (mode === "reset") return `New password set for ${rep.name}`;
  const { email, linked } = data as { email: string; linked: boolean };
  return linked ? `${rep.name} is linked to ${email}` : `${rep.name} can sign in as ${email}`;
}

export interface RepAccessDialogProps {
  rep: RepView;
  mode: AccessMode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Gives a rep a login for the phone app, or sets a new password on it. */
export function RepAccessDialog({ rep, mode, open, onOpenChange }: RepAccessDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <AccessForm key={`${rep.id}:${mode}`} rep={rep} mode={mode} onDone={() => onOpenChange(false)} />
    </Dialog>
  );
}
