"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Building2, Clock, Gauge, SunMoon, type LucideIcon } from "lucide-react";
import { useRegisterCommands, type Command } from "@/components/shell/commands";
import { cn } from "@/components/ui/cn";

export type SettingsSectionId = "office" | "rules" | "scoring" | "appearance";

const SECTIONS: readonly { id: SettingsSectionId; label: string; icon: LucideIcon }[] = [
  { id: "office", label: "Office", icon: Building2 },
  { id: "rules", label: "Working rules", icon: Clock },
  { id: "scoring", label: "Lead scoring", icon: Gauge },
  { id: "appearance", label: "Appearance", icon: SunMoon },
];
const DEFAULT_SECTION: SettingsSectionId = "office";
const SECTION_PARAM = "section";

const sectionHref = (id: SettingsSectionId) => `/settings?${SECTION_PARAM}=${id}`;

/** All sections are already loaded, so the swap goes through the history API and is instant. */
const openSection = (id: SettingsSectionId) => window.history.pushState(null, "", sectionHref(id));

const isPlainClick = (event: React.MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

function SettingsMenu({ current }: { current: SettingsSectionId | null }) {
  const currentRef = React.useRef<HTMLAnchorElement>(null);
  React.useEffect(() => {
    currentRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [current]);

  return (
    <nav aria-label="Settings" className="shrink-0 max-lg:-mx-4 max-lg:overflow-x-auto max-lg:px-4 max-lg:[scrollbar-width:none] md:max-lg:-mx-6 md:max-lg:px-6 lg:w-44">
      <ul className="flex gap-0.5 max-lg:w-max lg:flex-col">
        {SECTIONS.map(({ id, label, icon: Icon }) => {
          const active = id === current;
          return (
            <li key={id}>
              <a
                ref={active ? currentRef : undefined}
                href={sectionHref(id)}
                aria-current={active ? "page" : undefined}
                onClick={(event) => {
                  if (!isPlainClick(event)) return;
                  event.preventDefault();
                  if (!active) openSection(id);
                }}
                className={cn(
                  "focus-ring flex h-8 items-center gap-2.5 rounded-control px-2.5 max-sm:px-2 text-body font-medium whitespace-nowrap text-fg-2 -outline-offset-2 transition-colors duration-quick max-md:h-11",
                  active ? "bg-fill text-fg" : "hover:bg-hover hover:text-fg active:bg-press",
                )}
              >
                <Icon className={cn("size-4 shrink-0 max-md:hidden", active ? "text-fg" : "text-fg-3")} aria-hidden />
                {label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function SettingsLayout({ current, children }: { current: SettingsSectionId | null; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-6 pt-1 lg:flex-row lg:gap-16">
      <SettingsMenu current={current} />
      <div className="min-w-0 flex-1 lg:pt-1">{children}</div>
    </div>
  );
}

/** The menu before the address is known, with room for the content. */
export function SettingsScreenFallback() {
  return <SettingsLayout current={null}>{null}</SettingsLayout>;
}

function useSectionCommands() {
  const commands = React.useMemo<Command[]>(
    () =>
      SECTIONS.map(({ id, label, icon }) => ({
        id: `settings.${id}`,
        label: `Settings: ${label}`,
        group: "Settings",
        icon,
        run: () => openSection(id),
      })),
    [],
  );
  useRegisterCommands(commands);
}

/** One section at a time: the menu picks it, the address remembers it. */
export function SettingsScreen({ sections }: { sections: Record<SettingsSectionId, React.ReactNode> }) {
  useSectionCommands();
  const requested = useSearchParams().get(SECTION_PARAM);
  const current = SECTIONS.find((section) => section.id === requested)?.id ?? DEFAULT_SECTION;
  return <SettingsLayout current={current}>{sections[current]}</SettingsLayout>;
}
