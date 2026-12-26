<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Project conventions

Rounds is a field sales planner: an office, its sales reps, leads around it, and a calendar of who visits which lead on which day in what order.

**Stack.** Next.js 16 App Router, TypeScript, Tailwind v4, Prisma 6 on MongoDB. Read the Next.js docs in `node_modules/next/dist/docs/` before using a Next API.

**Libraries, already installed. Use these and do not add alternatives.**

| Need | Library |
|---|---|
| Accessible primitives (dialog, popover, menu, select, tabs, tooltip, drawer) | `@base-ui/react` |
| Command palette | `cmdk` |
| Toasts | `sonner` |
| Springs, layout and exit animation | `motion` (plain CSS transitions for hover and fades) |
| Animated numbers | `@number-flow/react` |
| Charts | `recharts` |
| Long lists and tables | `react-virtuoso` |
| Shared client state | `zustand` |
| Class names and variants | `clsx`, `class-variance-authority`, `tailwind-merge` |
| Theme | `next-themes` |
| Icons | `lucide-react`, stroke width 1.5 |
| Map | `leaflet` with `react-leaflet`, OpenStreetMap tiles |
| Dates | `date-fns` |
| Input validation | `zod` |
| Tests | `vitest` |

**Where code lives.**

| Path | Holds |
|---|---|
| `src/lib/config.ts` | Office pin, search radius, default plan rules |
| `src/lib/geo.ts` | Distance and km offsets from the office |
| `src/lib/leads/` | Google search and lead storage |
| `src/lib/engine/` | Scoring, route timing and the planner. Pure TypeScript: no Prisma, Next or React imports |
| `src/server/` | Database queries and server actions |
| `src/components/ui/` | Design system primitives |
| `src/components/shell/` | Sidebar, top bar, command palette |
| `src/components/<feature>/` | Feature components |
| `src/app/(app)/` | Screens |

**Code rules.** Small functions with one job, early returns, named constants, dependencies passed in, comments that say why, doc comments on exported functions, errors with context. Positions relative to the office are calculated at runtime from `src/lib/config.ts`, never stored.

**UI rules.** Follow `~/.claude/skills/design-eng/learning-log.md` and `~/.claude/skills/design-eng/references/premium-ui.md`. The ones broken most often:

- No browser-drawn controls: no native select, date picker, number spinner, checkbox, radio or `title` tooltip. Use the components in `src/components/ui/`.
- Every input has a visible label and a real example as its placeholder.
- No em or en dashes in copy. No decorative numbering. No grids of identical cards, no boxed stat strips.
- One font family (Geist), mono only for numbers, IDs and times.
- Few separators: group with spacing or a background step. Rules only between rows of tabular data.
- Sidebars and side panels collapse, and the choice is remembered before first paint.
- Light and dark themes both designed.
- Colours and spacing come from the tokens in `src/app/globals.css`. No raw hex in components.

**Git.** Do not commit or push unless asked. Run git through `zsh -ic 'cd "<repo>" && <command>'`. No AI attribution in commits.

**Dev server.** One shared server on port 3200. If it is already running, use it and never stop it. Start it with `npm run dev -- --port 3200` only when nothing is listening there.
