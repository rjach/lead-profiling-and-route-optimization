"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { inviteRep } from "@/server/invite-actions";

const UNREACHABLE = "We could not reach the server. Check your connection and try again.";

/** Mounted on open, so every opening starts empty. */
function InviteForm({ onSent }: { onSent: () => void }) {
  const formId = React.useId();
  const input = React.useRef<HTMLInputElement>(null);
  const [email, setEmail] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [sending, setSending] = React.useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (sending) return;
    setSending(true);
    setError(null);
    try {
      const result = await inviteRep(email);
      if (!result.ok) {
        setError(result.fieldErrors?.email ?? result.error);
        input.current?.focus();
        return;
      }
      toast.success(`Invite sent to ${result.data.name}`, {
        description: "It is in their notifications now. They show up as a rep once they accept.",
      });
      onSent();
    } catch {
      setError(UNREACHABLE);
    } finally {
      setSending(false);
    }
  };

  return (
    <DialogContent
      initialFocus={input}
      title="Invite a rep"
      description="Reps join with the account they already use in Rounds. They get the invite in their notifications and accept it there."
      footer={
        <>
          <DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose>
          <Button type="submit" form={formId} variant="primary" loading={sending}>
            Send invite
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        <Field
          label="Their email"
          error={error}
          helper="The email they signed up with. Someone new to Rounds signs up first, then you invite them."
        >
          <Input
            ref={input}
            type="email"
            name="email"
            inputMode="email"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="aarav@nepaworks.com"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (error) setError(null);
            }}
          />
        </Field>
      </form>
    </DialogContent>
  );
}

export interface InviteRepDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Invites an existing Rounds account, by email, to join the team as a rep. */
export function InviteRepDialog({ open, onOpenChange }: InviteRepDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <InviteForm onSent={() => onOpenChange(false)} />
    </Dialog>
  );
}
