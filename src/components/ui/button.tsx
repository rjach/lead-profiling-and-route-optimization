"use client";

import * as React from "react";
import { Button as BaseButton } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "./cn";
import { Spinner } from "./spinner";

export const buttonVariants = cva(
  [
    "group/button relative inline-flex shrink-0 items-center justify-center whitespace-nowrap font-medium",
    "rounded-control focus-ring touch-target select-none",
    "transition-[background-color,border-color,color,box-shadow,transform,opacity] duration-quick ease-out",
    "active:not-data-disabled:scale-[0.97]",
    "data-disabled:cursor-not-allowed data-disabled:opacity-50",
  ],
  {
    variants: {
      variant: {
        primary:
          "bg-accent text-accent-fg shadow-edge hover:not-data-disabled:bg-accent-hover",
        secondary:
          "bg-surface text-fg border border-line-strong shadow-control hover:not-data-disabled:bg-bg-subtle data-popup-open:bg-bg-subtle",
        ghost:
          "text-fg-2 hover:not-data-disabled:bg-hover hover:not-data-disabled:text-fg active:not-data-disabled:bg-press data-popup-open:bg-hover data-popup-open:text-fg",
        danger:
          "bg-danger text-danger-fg shadow-edge-danger hover:not-data-disabled:bg-danger-hover",
        "danger-ghost":
          "text-danger-text hover:not-data-disabled:bg-danger-subtle active:not-data-disabled:bg-danger-subtle",
      },
      size: {
        sm: "h-7 gap-1.5 px-2.5 text-small",
        md: "h-9 gap-1.5 px-3.5 text-body",
        lg: "h-10 gap-2 px-4 text-body",
      },
      iconOnly: { true: "px-0", false: "" },
    },
    compoundVariants: [
      { iconOnly: true, size: "sm", class: "w-7" },
      { iconOnly: true, size: "md", class: "w-9" },
      { iconOnly: true, size: "lg", class: "w-10" },
    ],
    defaultVariants: { variant: "secondary", size: "md", iconOnly: false },
  },
);

export interface ButtonProps
  extends Omit<React.ComponentProps<typeof BaseButton>, "className">,
    VariantProps<typeof buttonVariants> {
  className?: string;
  /** Shows a spinner over the label and blocks clicks. The button keeps its width. */
  loading?: boolean;
  /** Icon before the label. Gets 2px less padding on its side for optical balance. */
  leadingIcon?: React.ReactNode;
  /** Icon after the label. */
  trailingIcon?: React.ReactNode;
}

/**
 * The project button. One `primary` per view; `secondary` is the default.
 * For a link that looks like a button pass `render={<Link href="…" />}` with `nativeButton={false}`.
 */
export function Button({
  variant,
  size,
  iconOnly,
  loading = false,
  leadingIcon,
  trailingIcon,
  disabled,
  className,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <BaseButton
      type={props.render ? undefined : type}
      disabled={disabled || loading}
      focusableWhenDisabled={loading}
      aria-busy={loading || undefined}
      data-loading={loading ? "" : undefined}
      className={cn(
        buttonVariants({ variant, size, iconOnly }),
        leadingIcon && !iconOnly ? "pl-[calc(--spacing(3.5)-2px)]" : null,
        leadingIcon && !iconOnly && size === "sm" ? "pl-2" : null,
        loading && "data-disabled:opacity-100 data-disabled:cursor-progress",
        className,
      )}
      {...props}
    >
      {/* The label stays in the flow while loading so the width never changes. */}
      <span
        className={cn(
          "inline-flex items-center justify-center gap-[inherit] transition-opacity duration-quick",
          "[&_svg]:size-4 [&_svg]:shrink-0",
          loading && "opacity-0",
        )}
      >
        {leadingIcon}
        {children}
        {trailingIcon}
      </span>
      {loading ? (
        <span className="absolute inset-0 grid place-items-center">
          <Spinner />
        </span>
      ) : null}
    </BaseButton>
  );
}
