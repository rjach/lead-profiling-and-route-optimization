"use client";

import * as React from "react";
import { Plus, X } from "lucide-react";
import { Button } from "./button";
import { cn } from "./cn";
import { Input } from "./input";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

export interface TagPickerOption<Value extends string = string> {
  value: Value;
  label: string;
  /** A short tag after the label, like "Suggested". Read aloud with it. */
  tag?: string;
}

export interface TagPickerCustom {
  /** Visible label of the text box, like "Or type your own". */
  label: string;
  /** A real example, like "School bags". */
  placeholder: string;
  /** @returns An error to show under the box, or null when the text can be added */
  validate: (text: string) => string | null;
  onCreate: (text: string) => void;
}

export interface TagPickerProps<Value extends string = string> {
  /** What is chosen, in order. Each shows as a chip with a remove button. */
  selected: readonly TagPickerOption<Value>[];
  /** What can still be added. Chosen values are left out by the caller. */
  options: readonly TagPickerOption<Value>[];
  onAdd: (value: Value) => void;
  onRemove: (value: Value) => void;
  /** Text of the add button, like "Add product line". */
  addLabel: string;
  /** Lets the admin type a value that is not in `options`. */
  custom?: TagPickerCustom;
  /** The most that can be chosen. The add button turns off at the limit and says why. */
  max?: number;
  /** Shown in place of the chips while nothing is chosen. */
  emptyText?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  invalid?: boolean;
  disabled?: boolean;
  className?: string;
}

function RemovableTag({ label, tag, onRemove, disabled }: { label: string; tag?: string; onRemove: () => void; disabled?: boolean }) {
  return (
    <li className="inline-flex h-8 items-center gap-1 rounded-control bg-accent-subtle pr-1 pl-2.5 text-small font-medium text-accent-text max-md:h-11 max-md:pl-3.5">
      <span className="whitespace-nowrap">{label}</span>
      {tag ? <span className="text-caption font-normal opacity-80">{tag}</span> : null}
      <button
        type="button"
        onClick={onRemove}
        disabled={disabled}
        aria-label={`Remove ${label}`}
        className={cn(
          "focus-ring touch-target flex size-6 items-center justify-center rounded-inner text-accent-text/80",
          "transition-[background-color,color] duration-quick hover:not-disabled:bg-accent/15 hover:not-disabled:text-accent-text",
          "disabled:cursor-not-allowed disabled:opacity-50",
        )}
      >
        <X className="size-3.5" strokeWidth={1.5} aria-hidden />
      </button>
    </li>
  );
}

function CustomEntry({ custom, onDone }: { custom: TagPickerCustom; onDone: () => void }) {
  const id = React.useId();
  const [text, setText] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const submit = () => {
    const problem = custom.validate(text);
    if (problem) {
      setError(problem);
      return;
    }
    custom.onCreate(text);
    setText("");
    setError(null);
    onDone();
  };
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`${id}-input`} className="text-small font-medium text-fg">
        {custom.label}
      </label>
      <div className="flex gap-1.5">
        <Input
          id={`${id}-input`}
          value={text}
          invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          placeholder={custom.placeholder}
          maxLength={60}
          onChange={(event) => {
            setText(event.target.value);
            setError(null);
          }}
          onKeyDown={(event) => {
            // Enter adds the text. The picker sits inside a form, so the form must not submit.
            if (event.key !== "Enter") return;
            event.preventDefault();
            submit();
          }}
        />
        <Button onClick={submit}>Add</Button>
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-caption text-danger-text">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/**
 * A short list the admin builds: chips for what is chosen, each with its own remove button, and an
 * add button that opens the rest of the choices, with an optional box to type a value of one's own.
 * Use it where several choices from a list of a dozen or so read better as words than as checkboxes.
 */
export function TagPicker<Value extends string = string>({
  selected,
  options,
  onAdd,
  onRemove,
  addLabel,
  custom,
  max,
  emptyText,
  invalid,
  disabled,
  className,
  ...aria
}: TagPickerProps<Value>) {
  const [open, setOpen] = React.useState(false);
  const full = max !== undefined && selected.length >= max;
  const nothingToAdd = options.length === 0 && !custom;
  return (
    <div
      role="group"
      {...aria}
      className={cn(
        "flex flex-wrap items-center gap-1.5",
        invalid && "rounded-control outline outline-1 outline-offset-4 outline-danger/60",
        className,
      )}
    >
      {selected.length > 0 ? (
        <ul className="contents">
          {selected.map((item) => (
            <RemovableTag
              key={item.value}
              label={item.label}
              tag={item.tag}
              onRemove={() => onRemove(item.value)}
              disabled={disabled}
            />
          ))}
        </ul>
      ) : emptyText ? (
        <span className="text-small text-fg-3">{emptyText}</span>
      ) : null}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              variant="ghost"
              size="sm"
              leadingIcon={<Plus strokeWidth={1.5} />}
              disabled={disabled || full || nothingToAdd}
              className="max-md:h-11"
            />
          }
        >
          {addLabel}
        </PopoverTrigger>
        <PopoverContent title={addLabel} className="flex w-80 flex-col gap-3">
          {options.length > 0 ? (
            <ul className="-mx-2 flex max-h-64 flex-col overflow-y-auto overscroll-contain">
              {options.map((option) => (
                <li key={option.value}>
                  <button
                    type="button"
                    onClick={() => {
                      onAdd(option.value);
                      setOpen(false);
                    }}
                    className={cn(
                      "focus-ring flex min-h-8 w-full items-center gap-2 rounded-inner px-2 text-left text-body text-fg max-md:min-h-11",
                      "transition-colors duration-quick hover:bg-hover",
                    )}
                  >
                    <Plus className="size-4 shrink-0 text-fg-3" strokeWidth={1.5} aria-hidden />
                    <span className="min-w-0 flex-1 truncate">{option.label}</span>
                    {option.tag ? <span className="shrink-0 text-caption text-accent-text">{option.tag}</span> : null}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {custom ? <CustomEntry custom={custom} onDone={() => setOpen(false)} /> : null}
        </PopoverContent>
      </Popover>
      {full ? <span className="text-caption text-fg-3">You can add up to {max}.</span> : null}
    </div>
  );
}
