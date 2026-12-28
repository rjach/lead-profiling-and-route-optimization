"use client";

import * as React from "react";
import { Wand2 } from "lucide-react";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { CopyButton, CopyField } from "@/components/ui/copy-button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { LOGIN_PATH, PASSWORD_MIN_LENGTH } from "@/lib/auth/config";
import { addRepWithLogin } from "@/server/rep-actions";
import type { NewRepLogin } from "@/server/types";

type FieldErrors = Record<string, string>;

const UNREACHABLE = "We could not reach the server. Check your connection and try again.";
// No 0, O, 1, l or I: the rep may copy it off a message by hand.
const PASSWORD_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const PASSWORD_GROUPS = 3;
const PASSWORD_GROUP_LENGTH = 4;

/** A password that is easy to read out or type from a message, like "k7mq-x2pd-9wfa". */
function makePassword(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(PASSWORD_GROUPS * PASSWORD_GROUP_LENGTH));
  const letters = Array.from(bytes, (byte) => PASSWORD_ALPHABET[byte % PASSWORD_ALPHABET.length]);
  return Array.from({ length: PASSWORD_GROUPS }, (_, group) =>
    letters.slice(group * PASSWORD_GROUP_LENGTH, (group + 1) * PASSWORD_GROUP_LENGTH).join(""),
  ).join("-");
}

function focusFirstInvalid(form: HTMLFormElement | null) {
  form?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
}

/** The new rep's name, phone, and the email and password the admin makes for them. */
function NewRepForm({ onCreated }: { onCreated: (login: NewRepLogin, password: string) => void }) {
  const formId = React.useId();
  const formRef = React.useRef<HTMLFormElement>(null);
  const nameRef = React.useRef<HTMLInputElement>(null);
  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const clearError = (field: string) => setErrors((current) => (current[field] ? { ...current, [field]: "" } : current));

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setFormError(null);
    try {
      const result = await addRepWithLogin({ name, phone, email, password });
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setFormError(result.fieldErrors ? null : result.error);
        // Wait a frame for the errors to render, then put the cursor on the first one.
        requestAnimationFrame(() => focusFirstInvalid(formRef.current));
        return;
      }
      onCreated(result.data, password);
    } catch {
      setFormError(UNREACHABLE);
    } finally {
      setSaving(false);
    }
  };

  return (
    <DialogContent
      initialFocus={nameRef}
      title="Add a rep"
      description="Make a login for them here, then send them the email and password. They sign in and are on your team at once, with no invite to accept."
      footer={
        <>
          <DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose>
          <Button type="submit" form={formId} variant="primary" loading={saving}>
            Add rep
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
            placeholder="First and last name"
            maxLength={60}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              clearError("name");
            }}
          />
        </Field>
        <Field label="Phone" optional error={errors.phone}>
          <Input
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="off"
            placeholder="98 4123 4567"
            value={phone}
            onChange={(event) => {
              setPhone(event.target.value);
              clearError("phone");
            }}
          />
        </Field>
        <Field label="Sign-in email" error={errors.email} helper="Any email the rep can read. It must not be used in Rounds yet.">
          <Input
            name="email"
            type="email"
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
        <Field
          label="Password"
          error={errors.password}
          helper={`At least ${PASSWORD_MIN_LENGTH} characters. Make one up or let Rounds make one.`}
        >
          <div className="flex gap-2">
            <PasswordInput
              name="password"
              autoComplete="new-password"
              placeholder="green tea at the corner shop"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                clearError("password");
              }}
            />
            <Button
              leadingIcon={<Wand2 strokeWidth={1.5} />}
              onClick={() => {
                setPassword(makePassword());
                clearError("password");
              }}
            >
              Make one
            </Button>
          </div>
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

/** Shown once, right after the rep is added: the only time the password can be read back. */
function ShareLogin({ login, password }: { login: NewRepLogin; password: string }) {
  const signInUrl = `${window.location.origin}${LOGIN_PATH}`;
  const message = [
    `Hi ${login.name}, here is your Rounds login.`,
    `Sign in at ${signInUrl}`,
    `Email: ${login.email}`,
    `Password: ${password}`,
    "Your routes for each day show up after you sign in.",
  ].join("\n");
  return (
    <DialogContent
      title={`${login.name} is on your team`}
      description="Send them these sign-in details by message or in person. The password is not shown again, but you can set a new one from the rep's menu."
      footer={
        <>
          <CopyButton value={message} label="Copy all as a message" copiedLabel="Message copied" className="h-9 px-3" />
          <DialogClose render={<Button variant="primary" />}>Done</DialogClose>
        </>
      }
    >
      <dl className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <dt className="text-small font-medium text-fg">Sign in at</dt>
          <dd>
            <CopyField value={signInUrl} label="sign-in link" />
          </dd>
        </div>
        <div className="flex flex-col gap-1.5">
          <dt className="text-small font-medium text-fg">Email</dt>
          <dd>
            <CopyField value={login.email} label="email" />
          </dd>
        </div>
        <div className="flex flex-col gap-1.5">
          <dt className="text-small font-medium text-fg">Password</dt>
          <dd>
            <CopyField value={password} label="password" />
          </dd>
        </div>
      </dl>
    </DialogContent>
  );
}

export interface AddRepDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Adds a rep with an email and password the admin makes, then shows the details to send them. */
export function AddRepDialog({ open, onOpenChange }: AddRepDialogProps) {
  const [created, setCreated] = React.useState<{ login: NewRepLogin; password: string } | null>(null);
  // The password lives only in this dialog. Closing it forgets the password for good.
  const changeOpen = (next: boolean) => {
    if (!next) setCreated(null);
    onOpenChange(next);
  };
  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      {created ? (
        <ShareLogin login={created.login} password={created.password} />
      ) : (
        <NewRepForm
          onCreated={(login, password) => {
            toast.success(`${login.name} added`);
            setCreated({ login, password });
          }}
        />
      )}
    </Dialog>
  );
}
