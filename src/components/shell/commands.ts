"use client";

import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { create } from "zustand";

export interface CommandContext {
  /** Client-side navigation. */
  navigate: (href: string) => void;
}

export interface Command {
  /** Stable id. Registering a command with the id of a built-in one replaces it. */
  id: string;
  /** Verb plus noun, sentence case: "Add rep". */
  label: string;
  /** Section heading in the palette. Defaults to "Actions". */
  group?: string;
  icon?: LucideIcon;
  /** Keys shown at the right, for example `["G", "L"]`. Display only. */
  shortcut?: string[];
  /** Extra words the search should match. */
  keywords?: string[];
  run: (context: CommandContext) => void;
}

/** Ids of the built-in commands, so a screen can replace one with its own behaviour. */
export const COMMAND_IDS = {
  newPlan: "plan.new",
  addRep: "rep.add",
  findLeads: "leads.find-more",
  toggleTheme: "theme.toggle",
} as const;

interface CommandRegistryState {
  /** Commands added by feature screens, newest registration last. */
  registered: readonly Command[];
  register: (commands: readonly Command[]) => () => void;
}

export const useCommandRegistry = create<CommandRegistryState>((set) => ({
  registered: [],
  register: (commands) => {
    set((state) => ({ registered: [...state.registered, ...commands] }));
    return () =>
      set((state) => ({ registered: state.registered.filter((command) => !commands.includes(command)) }));
  },
}));

/**
 * Adds commands to the palette while the calling component is mounted and visible.
 * Memoise the array (`useMemo`) so it is not re-registered on every render.
 *
 * @param commands - Commands to show. Reuse a `COMMAND_IDS` id to override a built-in one.
 */
export function useRegisterCommands(commands: readonly Command[]): void {
  const register = useCommandRegistry((state) => state.register);
  React.useEffect(() => register(commands), [register, commands]);
}

/**
 * Merges built-in and registered commands. A later command with the same id replaces an earlier
 * one in place, so an overridden built-in keeps its position in the list.
 */
export function mergeCommands(builtIn: readonly Command[], registered: readonly Command[]): Command[] {
  const byId = new Map<string, Command>();
  for (const command of [...builtIn, ...registered]) byId.set(command.id, command);
  return [...byId.values()];
}
