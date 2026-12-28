"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Bell, Building2, Clock, Gauge, SunMoon, type LucideIcon } from "lucide-react";
import { useRegisterCommands, type Command } from "@/components/shell/commands";
import { cn } from "@/components/ui/cn";

export type SettingsSectionId = "office" | "rules" | "scoring" | "notifications" | "appearance";

const SECTIONS: readonly { id: SettingsSectionId; label: string; icon: LucideIcon }[] = [
  { id: "office", label: "Office", icon: Building2 },
  { id: "rules", label: "Working rules", icon: Clock },
  { id: "scoring", label: "Lead scoring", icon: Gauge },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "appearance", label: "Appearance", icon: SunMoon },
];
const SECTION_PARAM = "section";

const sectionHref = (id: SettingsSectionId) => `/settings?${SECTION_PARAM}=${id}`;

/** All sections are already loaded, so the swap goes through the history API and is instant. */
const openSection = (id: SettingsSectionId) => window.history.pushState(null, "", sectionHref(id));

const isPlainClick = (event: React.MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

type SectionDef = (typeof SECTIONS)[number];

function SettingsMenu({ current, sections }: { current: SettingsSectionId | null; sections: readonly SectionDef[] }) {
  const currentRef = React.useRef<HTMLAnchorElement>(null);
  React.useEffect(() => {
    currentRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [current]);

  return (
    <nav aria-label="Settings" className="shrink-0 max-lg:-mx-4 max-lg:overflow-x-auto max-lg:px-4 max-lg:[scrollbar-width:none] md:max-lg:-mx-6 md:max-lg:px-6 lg:w-44">
      <ul className="flex gap-0.5 max-lg:w-max lg:flex-col">
        {sections.map(({ id, label, icon: Icon }) => {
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

function SettingsLayout({
  current,
  sections,
  children,
}: {
  current: SettingsSectionId | null;
  sections: readonly SectionDef[];
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-6 pt-1 lg:flex-row lg:gap-16">
      <SettingsMenu current={current} sections={sections} />
      <div className="min-w-0 flex-1 lg:pt-1">{children}</div>
    </div>
  );
}

/** Room for the menu and content while the person's sections load. */
export function SettingsScreenFallback() {
  return (
    <SettingsLayout current={null} sections={[]}>
      {null}
    </SettingsLayout>
  );
}

function useSectionCommands(sections: readonly SectionDef[]) {
  const commands = React.useMemo<Command[]>(
    () =>
      sections.map(({ id, label, icon }) => ({
        id: `settings.${id}`,
        label: `Settings: ${label}`,
        group: "Settings",
        icon,
        run: () => openSection(id),
      })),
    [sections],
  );
  useRegisterCommands(commands);
}

/**
 * One section at a time: the menu picks it, the address remembers it. Only the sections given are
 * offered, so a rep sees their own settings and none of the team's.
 */
export function SettingsScreen({ sections }: { sections: Partial<Record<SettingsSectionId, React.ReactNode>> }) {
  const available = React.useMemo(() => SECTIONS.filter((section) => section.id in sections), [sections]);
  useSectionCommands(available);
  const requested = useSearchParams().get(SECTION_PARAM);
  const current = available.find((section) => section.id === requested)?.id ?? available[0]?.id ?? null;
  return (
    <SettingsLayout current={current} sections={available}>
      {current ? sections[current] : null}
    </SettingsLayout>
  );
}
