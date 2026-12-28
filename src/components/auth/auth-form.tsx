"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CircleAlert, Info } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PASSWORD_MIN_LENGTH } from "@/lib/auth/config";
import { PasswordInput } from "./password-input";
import { signInAction, signUpAction, type AuthFormState } from "@/server/auth-actions";

type Mode = "signin" | "signup";

const COPY: Record<Mode, { submit: string; switchText: string; switchLink: string; switchHref: string }> = {
  signin: {
    submit: "Sign in",
    switchText: "New to Rounds?",
    switchLink: "Create an account",
    switchHref: "/signup",
  },
  signup: {
    submit: "Create account",
    switchText: "Already have an account?",
    switchLink: "Sign in",
    switchHref: "/login",
  },
};

function Notice({ tone, children }: { tone: "danger" | "info"; children: React.ReactNode }) {
  const Icon = tone === "danger" ? CircleAlert : Info;
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={
        tone === "danger"
          ? "flex gap-2.5 rounded-control bg-danger-subtle px-3 py-2.5 text-small text-danger-text"
          : "flex gap-2.5 rounded-control bg-bg-subtle px-3 py-2.5 text-small text-fg-2"
      }
    >
      <Icon strokeWidth={1.5} className="mt-px size-4 shrink-0" aria-hidden />
      <p>{children}</p>
    </div>
  );
}

/**
 * The sign-in and sign-up form. Works before JavaScript loads (a plain form post to the server
 * action) and keeps the typed email and name after a failed attempt, never the password.
 */
export function AuthForm({ mode }: { mode: Mode }) {
  const action = mode === "signin" ? signInAction : signUpAction;
  const [state, formAction, pending] = React.useActionState<AuthFormState, FormData>(action, {});
  const params = useSearchParams();
  const next = params.get("next") ?? "";
  const expired = params.get("expired") === "1";
  const copy = COPY[mode];
  const switchHref = next ? `${copy.switchHref}?next=${encodeURIComponent(next)}` : copy.switchHref;
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} noValidate className="flex flex-col gap-5">
      {state.error ? <Notice tone="danger">{state.error}</Notice> : null}
      {!state.error && expired ? <Notice tone="info">Your session ended. Sign in again to pick up where you left off.</Notice> : null}

      <input type="hidden" name="next" value={next} />

      {mode === "signup" ? (
        <Field label="Full name" error={errors.name}>
          <Input
            name="name"
            autoComplete="name"
            placeholder="First and last name"
            defaultValue={state.values?.name}
            key={`name-${state.values?.name ?? ""}`}
            required
            maxLength={60}
            autoFocus
          />
        </Field>
      ) : null}

      <Field label="Work email" error={errors.email}>
        <Input
          name="email"
          type="email"
          inputMode="email"
          autoComplete={mode === "signin" ? "username" : "email"}
          autoCapitalize="none"
          spellCheck={false}
          placeholder="you@yourcompany.com"
          defaultValue={state.values?.email}
          key={`email-${state.values?.email ?? ""}`}
          required
          maxLength={254}
          autoFocus={mode === "signin"}
        />
      </Field>

      <Field
        label="Password"
        error={errors.password}
        helper={mode === "signup" ? `At least ${PASSWORD_MIN_LENGTH} characters. A short sentence is easy to remember.` : undefined}
      >
        <PasswordInput
          name="password"
          autoComplete={mode === "signin" ? "current-password" : "new-password"}
          placeholder={mode === "signin" ? "Your password" : "kettle on the third shelf"}
          required
          minLength={mode === "signup" ? PASSWORD_MIN_LENGTH : undefined}
          maxLength={128}
        />
      </Field>

      <Button type="submit" variant="primary" size="lg" loading={pending} className="mt-1 w-full">
        {copy.submit}
      </Button>

      <p className="text-small text-fg-2">
        {copy.switchText}{" "}
        <Link href={switchHref} className="focus-ring rounded-sm font-medium text-accent-text underline-offset-4 hover:underline">
          {copy.switchLink}
        </Link>
      </p>
    </form>
  );
}
