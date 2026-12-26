import type * as React from "react";

export interface SettingsSectionProps {
  title: string;
  description: string;
  children: React.ReactNode;
}

/** Heading, one line of context, then the section's content. */
export function SettingsSection({ title, description, children }: SettingsSectionProps) {
  return (
    <section aria-labelledby="settings-section-title" className="flex max-w-2xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 id="settings-section-title" className="text-heading font-semibold text-fg">
          {title}
        </h2>
        <p className="max-w-prose text-body text-fg-2">{description}</p>
      </div>
      {children}
    </section>
  );
}

/** A read-only value: its name beside it, not a disabled input. */
export function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-x-6 gap-y-0.5 sm:flex-row sm:items-baseline">
      <dt className="shrink-0 text-body text-fg-3 sm:w-36">{label}</dt>
      <dd className="min-w-0 text-body text-fg">{children}</dd>
    </div>
  );
}
