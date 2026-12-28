"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { Command as Cmdk } from "cmdk";
import { CalendarPlus, CornerDownLeft, Radar, Search, SunMoon, UserPlus } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { Kbd } from "@/components/ui/kbd";
import { COMMAND_IDS, mergeCommands, useCommandRegistry, type Command } from "./commands";
import { useSessionUser } from "./account-menu";
import { navItemsFor } from "./nav";
import { useShellStore } from "./shell-store";
import { useThemeToggle } from "./theme-switch";

const GROUP_GO_TO = "Go to";
const GROUP_ACTIONS = "Actions";
const GROUP_ORDER = [GROUP_ACTIONS, GROUP_GO_TO];

/** Commands that change leads, reps or plans. Field reps get only navigation and the theme. */
const ADMIN_COMMAND_IDS: readonly string[] = [COMMAND_IDS.newPlan, COMMAND_IDS.addRep, COMMAND_IDS.findLeads];

function useBuiltInCommands(): Command[] {
  const { toggle } = useThemeToggle();
  const role = useSessionUser()?.role ?? "REP";
  return React.useMemo<Command[]>(
    () => [
      ...adminCommands(role),
      {
        id: COMMAND_IDS.toggleTheme,
        label: "Toggle theme",
        group: GROUP_ACTIONS,
        icon: SunMoon,
        keywords: ["dark", "light", "appearance", "mode"],
        run: toggle,
      },
      ...navItemsFor(role).map<Command>((item) => ({
        id: `go.${item.href}`,
        label: item.label,
        group: GROUP_GO_TO,
        icon: item.icon,
        keywords: ["go", "open", "screen"],
        run: ({ navigate }) => navigate(item.href),
      })),
    ],
    [toggle, role],
  );
}

function adminCommands(role: "ADMIN" | "REP"): Command[] {
  if (role !== "ADMIN") return [];
  return [
      {
        id: COMMAND_IDS.newPlan,
        label: "New plan",
        group: GROUP_ACTIONS,
        icon: CalendarPlus,
        keywords: ["create", "schedule", "week", "calendar"],
        run: ({ navigate }) => navigate("/plans?new=1"),
      },
      {
        id: COMMAND_IDS.addRep,
        label: "Add rep",
        group: GROUP_ACTIONS,
        icon: UserPlus,
        keywords: ["invite", "create", "sales", "person", "team", "email", "login", "password"],
        run: ({ navigate }) => navigate("/reps?new=1"),
      },
      {
        id: COMMAND_IDS.findLeads,
        label: "Find more leads",
        group: GROUP_ACTIONS,
        icon: Radar,
        keywords: ["search", "google", "places", "import", "nearby"],
        run: ({ navigate }) => navigate("/leads?find=1"),
      },
  ];
}

/** Groups commands by heading, built-in groups first, screen groups after in first-seen order. */
function groupCommands(commands: readonly Command[]): [string, Command[]][] {
  const groups = new Map<string, Command[]>(GROUP_ORDER.map((name) => [name, []]));
  for (const command of commands) {
    const name = command.group ?? GROUP_ACTIONS;
    groups.set(name, [...(groups.get(name) ?? []), command]);
  }
  return [...groups.entries()].filter(([, items]) => items.length > 0);
}

/**
 * Command palette on Cmd/Ctrl+K. Opens with no animation because it is used all day.
 * Screens add their own commands with `useRegisterCommands`.
 */
export function CommandPalette() {
  const open = useShellStore((state) => state.paletteOpen);
  const setOpen = useShellStore((state) => state.setPaletteOpen);
  const registered = useCommandRegistry((state) => state.registered);
  const builtIn = useBuiltInCommands();
  const router = useRouter();
  const [search, setSearch] = React.useState("");

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
      event.preventDefault();
      const state = useShellStore.getState();
      state.setPaletteOpen(!state.paletteOpen);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const isAdmin = useSessionUser()?.role === "ADMIN";
  const groups = React.useMemo(() => {
    // A screen can register an admin command; it never reaches a rep's palette.
    const allowed = isAdmin ? registered : registered.filter((command) => !ADMIN_COMMAND_IDS.includes(command.id));
    return groupCommands(mergeCommands(builtIn, allowed));
  }, [builtIn, registered, isAdmin]);

  const run = (command: Command) => {
    setOpen(false);
    command.run({ navigate: (href) => router.push(href) });
  };

  return (
    <BaseDialog.Root
      open={open}
      onOpenChange={setOpen}
      onOpenChangeComplete={(nextOpen) => {
        if (!nextOpen) setSearch("");
      }}
    >
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="fixed inset-0 z-50 bg-overlay supports-[-webkit-touch-callout:none]:absolute" />
        <BaseDialog.Popup
          aria-label="Command palette"
          className="fixed top-[max(1rem,18dvh)] left-1/2 z-50 w-[min(38rem,calc(100vw-1.5rem))] -translate-x-1/2 overflow-hidden rounded-modal bg-pop text-fg shadow-modal outline-none"
        >
          <BaseDialog.Title className="sr-only">Command palette</BaseDialog.Title>
          <Cmdk label="Command palette" loop className="flex max-h-[min(28rem,70dvh)] flex-col">
            <div className="flex h-13 shrink-0 items-center gap-3 border-b border-line px-4">
              <Search className="size-4 shrink-0 text-fg-3" aria-hidden />
              <Cmdk.Input
                value={search}
                onValueChange={setSearch}
                placeholder="Search commands, e.g. new plan"
                className="h-full min-w-0 flex-1 bg-transparent text-title text-fg outline-none"
              />
              <Kbd>Esc</Kbd>
            </div>
            <Cmdk.List className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pt-2.5 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-caption [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-fg-3">
              <Cmdk.Empty className="px-2.5 py-8 text-center text-body text-fg-2">
                No command matches “{search}”. Try a screen name or an action.
              </Cmdk.Empty>
              {groups.map(([name, commands]) => (
                <Cmdk.Group key={name} heading={name}>
                  {commands.map((command) => (
                    <Cmdk.Item
                      key={command.id}
                      value={`${command.label} ${command.id}`}
                      keywords={command.keywords}
                      onSelect={() => run(command)}
                      className={cn(
                        "group/item flex h-10 cursor-default items-center gap-3 rounded-control px-2.5 text-body text-fg outline-none select-none max-md:h-11",
                        "data-[selected=true]:bg-hover",
                      )}
                    >
                      {command.icon ? <command.icon className="size-4 shrink-0 text-fg-3 group-data-[selected=true]/item:text-fg" aria-hidden /> : <span className="size-4 shrink-0" />}
                      <span className="min-w-0 flex-1 truncate">{command.label}</span>
                      {command.shortcut ? (
                        <span className="flex shrink-0 items-center gap-0.5">
                          {command.shortcut.map((key) => (
                            <Kbd key={key}>{key}</Kbd>
                          ))}
                        </span>
                      ) : (
                        <CornerDownLeft className="size-3.5 shrink-0 text-fg-3 opacity-0 group-data-[selected=true]/item:opacity-100" aria-hidden />
                      )}
                    </Cmdk.Item>
                  ))}
                </Cmdk.Group>
              ))}
            </Cmdk.List>
          </Cmdk>
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
