"use client";

import * as React from "react";
import { Eye, EyeOff } from "lucide-react";

import { IconButton } from "@/components/ui/icon-button";
import { Input, type InputProps } from "@/components/ui/input";

/** A password input with a show and hide toggle. The toggle never submits the form. */
export function PasswordInput(props: Omit<InputProps, "type" | "trailing">) {
  const [visible, setVisible] = React.useState(false);
  const label = visible ? "Hide password" : "Show password";
  return (
    <Input
      {...props}
      type={visible ? "text" : "password"}
      // Browsers and password managers keep the typed value when the type flips.
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      trailing={
        <IconButton
          label={label}
          size="sm"
          className="-mr-1"
          aria-pressed={visible}
          onClick={() => setVisible((value) => !value)}
        >
          {visible ? <EyeOff strokeWidth={1.5} /> : <Eye strokeWidth={1.5} />}
        </IconButton>
      }
    />
  );
}
