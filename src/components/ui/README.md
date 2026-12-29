# Rounds UI components

Project components for every control. Live reference with every state: `/design` (source in `src/app/(app)/design/reference.tsx`).

Rules that apply to all of them:

- Colours, radii, shadows and type sizes come from the tokens in `src/app/globals.css`. No raw hex, and the stock Tailwind palette (`bg-zinc-100`, `text-red-500`) is switched off on purpose.
- Merge classes with `cn()` from `./cn`, never a plain `twMerge`.
- No browser-drawn controls: no native select, date input, number spinner, checkbox, radio or `title` tooltip.
- Every input gets a visible label (through `Field`) and a real example as its placeholder.
- Icons are `lucide-react`. The stroke width (1.5) is set globally, so do not pass `strokeWidth`.
- Components marked client need `"use client"` in the file that passes them functions.

## Tokens

| Kind | Utilities |
|---|---|
| Surfaces | `bg-bg` (page), `bg-bg-subtle` (sidebar, wells), `bg-surface` (inputs, cards), `bg-pop` (popovers, dialogs), `bg-fill`, `bg-fill-2` (neutral chips, skeletons), `bg-hover`, `bg-press`, `bg-overlay` |
| Lines | `border-line`, `border-line-strong` (inputs), `border-line-hover` |
| Text | `text-fg`, `text-fg-2`, `text-fg-3`, `text-fg-disabled` |
| Accent | `bg-accent`, `bg-accent-hover`, `text-accent-fg` (on accent), `bg-accent-subtle` (selected), `text-accent-text` (links), `ring-ring` |
| Status | `bg-danger`, `text-danger-fg`, `text-danger-text`, `bg-danger-subtle`, and `text-*-text` / `bg-*-subtle` for `warning`, `success`, `info` |
| Type | `text-caption` 12, `text-small` 13, `text-body` 14, `text-title` 16, `text-heading` 20, `text-display` 28. Numbers, times, IDs: `font-mono tabular` |
| Radius | `rounded-inner` 6, `rounded-control` 8, `rounded-pop` 10, `rounded-card` 12, `rounded-modal` 16 |
| Shadow | `shadow-xs`, `shadow-control` (inputs), `shadow-edge` (primary button), `shadow-thumb`, `shadow-pop` (menus, popovers), `shadow-modal` |
| Motion | `ease-out`, `ease-out-expo`, `ease-smooth-out`, `ease-in-out`, `ease-drawer`; `duration-micro` 80, `duration-quick` 150, `duration-fast` 250, `duration-medium` 350, `duration-slow` 400 |
| Helpers | `focus-ring` (2px ring on focus-visible), `touch-target` (44px hit area on touch), `tabular`, `dark:` variant |

## cn

```ts
import { cn } from "@/components/ui/cn";
```

`cn(...classes)` joins class names and resolves Tailwind conflicts. It knows the custom colour and text-size keys, so `cn("text-body", "text-accent-fg")` keeps both.

```tsx
<div className={cn("rounded-card bg-surface p-4", selected && "bg-accent-subtle", className)} />
```

## Rep colours

```ts
import { REP_COLORS, getRepColor, repColorVar, repColorHex, type RepColorId } from "@/components/ui/rep-colors";
```

`REP_COLORS`: 8 entries of `{ id, name, hex, hexDark }` (indigo, sky, teal, olive, amber, clay, rose, plum). `repColorVar(id)` returns a `var(--rep-…)` that follows the theme. `repColorHex(id, "light" | "dark")` is for canvases that cannot read CSS variables (map markers). Unknown ids fall back to the first colour.

```tsx
<span className="size-2 rounded-full" style={{ backgroundColor: repColorVar(rep.colorId) }} />
const markerColor = repColorHex(rep.colorId, resolvedTheme === "dark" ? "dark" : "light");
```

## Button

```ts
import { Button } from "@/components/ui/button"; // client
```

| Prop | Type | Default |
|---|---|---|
| `variant` | `"primary" \| "secondary" \| "ghost" \| "danger" \| "danger-ghost"` | `"secondary"` |
| `size` | `"sm"` 28px, `"md"` 36px, `"lg"` 40px | `"md"` |
| `loading` | `boolean`: spinner over the label, width kept, clicks blocked | `false` |
| `leadingIcon`, `trailingIcon` | `ReactNode` | |
| `iconOnly` | `boolean`: square. Prefer `IconButton` | `false` |
| `render`, `nativeButton` | Base UI: render as another element | |

Plus every `<button>` prop. One `primary` per view.

```tsx
<Button variant="primary" loading={saving} onClick={save} leadingIcon={<Plus aria-hidden />}>
  New plan
</Button>
<Button variant="ghost" nativeButton={false} render={<Link href="/reps" />}>
  Add reps
</Button>
```

## IconButton

```ts
import { IconButton } from "@/components/ui/icon-button"; // client
```

Props: `label` (required: accessible name and tooltip text), `shortcut?: string[]`, `tooltipSide?`, `hideTooltip?`, plus `Button` props (`variant` defaults to `"ghost"`).

```tsx
<IconButton label="Duplicate plan" shortcut={["⌘", "D"]} onClick={duplicate}>
  <Copy aria-hidden />
</IconButton>
```

## Field

```ts
import { Field } from "@/components/ui/field"; // client
```

Props: `label` (required), `optional?`, `helper?`, `error?` (replaces the helper and marks the control invalid), `hideLabel?`, `name?`, `className?`. The label, helper and error are tied to the control with `for`, `aria-describedby` and `aria-invalid`.

```tsx
<Field label="Work email" error={errors.email} helper="Used for the daily route email.">
  <Input type="email" name="email" autoComplete="email" placeholder="you@yourcompany.com" />
</Field>
```

## Input

```ts
import { Input } from "@/components/ui/input"; // client
```

Props: every `<input>` prop, plus `invalid?`, `leading?` and `trailing?` (icon or unit inside the edges). 36px tall, 44px with 16px text on phones.

```tsx
<Field label="Search leads" hideLabel>
  <Input type="search" name="q" placeholder="Shop name or street" leading={<Search aria-hidden />} />
</Field>
```

## Textarea

```ts
import { Textarea } from "@/components/ui/textarea"; // client
```

Props: every `<textarea>` prop, plus `invalid?`. `rows` defaults to 3.

```tsx
<Field label="Visit notes" optional>
  <Textarea name="notes" placeholder="Ask for the owner at the back entrance." />
</Field>
```

## NumberField

```ts
import { NumberField } from "@/components/ui/number-field"; // client
```

Props: `value?: number | null`, `defaultValue?`, `onValueChange?(value: number | null)`, `min?`, `max?`, `step?`, `largeStep?`, `format?: Intl.NumberFormatOptions`, `unit?: string`, `placeholder?`, `invalid?`, `disabled?`, `name?`. Custom steppers; arrow keys step.

```tsx
<Field label="Visits per day" helper="Between 1 and 14.">
  <NumberField value={visits} onValueChange={setVisits} min={1} max={14} unit="visits" placeholder="8" />
</Field>
```

## Select

```ts
import { Select, type SelectOption } from "@/components/ui/select"; // client
```

Props: `options: { value, label, description?, icon?, disabled? }[]`, `value?: string | null`, `defaultValue?`, `onValueChange?(value)`, `placeholder?`, `size?: "sm" | "md"`, `disabled?`, `required?`, `invalid?`, `name?`, `aria-label?`.

```tsx
<Field label="Assigned rep">
  <Select
    options={reps.map((rep) => ({ value: rep.id, label: rep.name }))}
    value={repId}
    onValueChange={setRepId}
    placeholder="Pick a rep"
  />
</Field>
```

## Combobox

```ts
import { Combobox, type ComboboxOption } from "@/components/ui/combobox"; // client
```

Searchable single choice. Props: `options: { value, label, hint?, icon?, disabled? }[]`, `value?: string | null`, `defaultValue?`, `onValueChange?(value | null)`, `placeholder?`, `emptyText?`, `clearable?` (default true), `disabled?`, `required?`, `invalid?`, `name?`, `aria-label?`.

```tsx
<Field label="Area">
  <Combobox options={areas} value={area} onValueChange={setArea} placeholder="Search areas, e.g. Thamel" />
</Field>
```

## Checkbox

```ts
import { Checkbox } from "@/components/ui/checkbox"; // client
```

Props: `label?`, `description?`, `checked?`, `defaultChecked?`, `onCheckedChange?(checked: boolean)`, `indeterminate?`, `disabled?`, `invalid?`, `name?`. Without `label`, pass `aria-label`.

```tsx
<Checkbox label="Packaging" checked={packaging} onCheckedChange={setPackaging} />
```

## Switch

```ts
import { Switch } from "@/components/ui/switch"; // client
```

For settings that apply at once. Props: `label?`, `description?`, `align?: "start" | "end"` (`end` puts the switch at the right of a full-width row), `checked?`, `defaultChecked?`, `onCheckedChange?(checked)`, `disabled?`, `name?`.

```tsx
<Switch align="end" label="Skip public holidays" checked={skip} onCheckedChange={setSkip} />
```

## RadioGroup

```ts
import { RadioGroup, type RadioOption } from "@/components/ui/radio-group"; // client
```

Props: `options: { value, label, description?, disabled? }[]`, `value?`, `defaultValue?`, `onValueChange?(value)`, `orientation?: "vertical" | "horizontal"`, `aria-label` or `aria-labelledby`, `disabled?`, `name?`.

```tsx
<RadioGroup
  aria-label="Plan length"
  value={horizon}
  onValueChange={setHorizon}
  options={[{ value: "week", label: "One week" }, { value: "month", label: "One month" }]}
/>
```

## ChoiceChips

```ts
import { ChoiceChips } from "@/components/ui/choice-chips"; // client
```

One choice from a handful that read better as words than as a menu (kind of office, product line). Built on Base UI Radio, so arrow keys move between chips. Props: `options: { value, label, tag?, disabled? }[]`, `value` (null while unchosen), `onValueChange(value)`, `aria-label` or `aria-labelledby`, `aria-describedby?`, `invalid?`, `disabled?`.

```tsx
<ChoiceChips
  aria-label="Kind of office"
  value={officeType}
  onValueChange={setOfficeType}
  options={[{ value: "WHOLESALE", label: "Wholesale" }, { value: "RETAIL", label: "Retail", tag: "Suggested" }]}
/>
```

## SegmentedControl

```ts
import { SegmentedControl } from "@/components/ui/segmented-control"; // client
```

Switches views of the same data (2 to 5 options) with a sliding thumb. Props: `options: { value, label, icon?, disabled? }[]`, `value`, `onValueChange(value)`, `aria-label` (required), `size?: "sm" | "md"`, `fullWidth?`, `disabled?`.

```tsx
<SegmentedControl
  aria-label="Calendar range"
  value={range}
  onValueChange={setRange}
  options={[{ value: "day", label: "Day" }, { value: "week", label: "Week" }]}
/>
```

## Tabs

```ts
import { Tabs, TabsList, Tab, TabsPanel } from "@/components/ui/tabs"; // client
```

Page-level sections with a sliding underline. `Tabs`: `value?`, `defaultValue?`, `onValueChange?`. `Tab`: `value`, `count?: number`, `disabled?`. `TabsPanel`: `value`.

```tsx
<Tabs value={tab} onValueChange={setTab}>
  <TabsList>
    <Tab value="visits" count={12}>Visits</Tab>
    <Tab value="backlog" count={4}>Backlog</Tab>
  </TabsList>
  <TabsPanel value="visits">…</TabsPanel>
  <TabsPanel value="backlog">…</TabsPanel>
</Tabs>
```

## Dialog

```ts
import { Dialog, DialogTrigger, DialogContent, DialogClose } from "@/components/ui/dialog"; // client
```

`Dialog`: `open?`, `onOpenChange?(open)`, `defaultOpen?`. `DialogContent`: `title` (required), `description?`, `footer?`, `size?: "sm" | "md" | "lg"`, `hideClose?`. Centred on desktop, anchored to the bottom on phones.

```tsx
<Dialog open={open} onOpenChange={setOpen}>
  <DialogTrigger render={<Button />}>Add rep</DialogTrigger>
  <DialogContent
    title="Add rep"
    footer={<><DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose><Button variant="primary" onClick={save}>Add rep</Button></>}
  >
    <Field label="Full name"><Input name="name" placeholder="First and last name" /></Field>
  </DialogContent>
</Dialog>
```

## AlertDialog

```ts
import { AlertDialog } from "@/components/ui/alert-dialog"; // client
```

Confirmation for what cannot be undone (prefer `toastUndo` when it can). Props: `title`, `description`, `confirmLabel` (repeat the verb), `onConfirm(): void | Promise<void>` (a promise shows a spinner, then closes), `cancelLabel?`, `tone?: "danger" | "default"`, `trigger?: ReactElement`, `open?`, `onOpenChange?`.

```tsx
<AlertDialog
  trigger={<Button variant="danger-ghost">Delete plan</Button>}
  title="Delete the plan for 4 to 8 January?"
  description="All 46 planned visits are removed. This cannot be undone."
  confirmLabel="Delete plan"
  onConfirm={() => deletePlan(plan.id)}
/>
```

## Drawer

```ts
import { Drawer, DrawerTrigger, DrawerContent, DrawerClose } from "@/components/ui/drawer"; // client
```

A panel over the page: from the side on wide screens, a bottom sheet with swipe to dismiss on phones. `Drawer`: `side?: "right" | "left"`, `open?`, `onOpenChange?`. `DrawerContent`: `title` (required), `description?`, `footer?`, `width?: number` (420), `hideHeader?`, `flush?`. For a panel that docks beside the page use `DetailPanel` from the shell.

```tsx
<Drawer open={open} onOpenChange={setOpen}>
  <DrawerContent title={lead.name} description={lead.address} footer={<Button variant="primary">Plan a visit</Button>}>
    <LeadDetails lead={lead} />
  </DrawerContent>
</Drawer>
```

## Popover

```ts
import { Popover, PopoverTrigger, PopoverContent, PopoverClose } from "@/components/ui/popover"; // client
```

`PopoverContent`: `title?`, `description?`, `side?`, `align?`, `sideOffset?`, `className?` (default width `w-72`).

```tsx
<Popover>
  <PopoverTrigger render={<Button />}>Working day</PopoverTrigger>
  <PopoverContent title="Working day" description="Visits are planned inside these hours.">
    <Field label="First visit from"><Input name="start" placeholder="09:30" /></Field>
  </PopoverContent>
</Popover>
```

## Menu

```ts
import { Menu, MenuTrigger, MenuContent, MenuItem, MenuSeparator, MenuGroup } from "@/components/ui/menu"; // client
```

`MenuContent`: `side?`, `align?`. `MenuItem`: `icon?`, `shortcut?: string[]`, `tone?: "default" | "danger"`, `disabled?`, `onClick?`. `MenuGroup`: `label`. The destructive item goes last, after a `MenuSeparator`.

```tsx
<Menu>
  <MenuTrigger render={<IconButton label="Plan actions" hideTooltip><MoreHorizontal aria-hidden /></IconButton>} />
  <MenuContent align="end">
    <MenuItem icon={<Copy aria-hidden />} shortcut={["⌘", "D"]} onClick={duplicate}>Duplicate plan</MenuItem>
    <MenuSeparator />
    <MenuItem tone="danger" icon={<Trash2 aria-hidden />} onClick={askDelete}>Delete plan</MenuItem>
  </MenuContent>
</Menu>
```

## Tooltip

```ts
import { Tooltip, TooltipProvider } from "@/components/ui/tooltip"; // client
```

`TooltipProvider` is already mounted in the root layout (400ms on the first tooltip, instant on the next). `Tooltip`: `content`, `shortcut?: string[]`, `side?`, `align?`, `disabled?`, one child element. Not for essential information.

```tsx
<Tooltip content="Leads that did not fit this week">
  <Button variant="ghost">Backlog</Button>
</Tooltip>
```

## Badge

```ts
import { Badge, type LeadBand } from "@/components/ui/badge";
```

Props: `variant?: "neutral" | "info" | "success" | "warning" | "danger" | "band"`, `band?: "HIGH" | "MEDIUM" | "LOW"` (with `variant="band"`: draws signal bars and writes the label), `dot?`.

```tsx
<Badge variant="success">Visited</Badge>
<Badge variant="danger" dot>Search failed</Badge>
<Badge variant="band" band={lead.band} />
```

## Avatar

```ts
import { Avatar, getInitials } from "@/components/ui/avatar";
```

Initials on the rep's colour. Props: `name` (required), `colorId?: string | null`, `size?: "xs" | "sm" | "md" | "lg"` (20, 24, 32, 40px).

```tsx
<Avatar name={rep.name} colorId={rep.colorId} size="sm" />
```

## ColorSwatchPicker

```ts
import { ColorSwatchPicker } from "@/components/ui/color-swatch-picker"; // client
```

Props: `value: RepColorId`, `onValueChange(value)`, `usedIds?: RepColorId[]` (marked as in use, still pickable), `aria-label` or `aria-labelledby`, `disabled?`.

```tsx
<ColorSwatchPicker aria-label="Rep colour" value={colorId} onValueChange={setColorId} usedIds={takenColorIds} />
```

## DatePicker and Calendar

```ts
import { DatePicker, Calendar } from "@/components/ui/date-picker"; // client
```

Monday first. Arrows move by day and week, Home and End by week, PageUp and PageDown by month (Shift: year). `DatePicker`: `value: Date | null`, `onValueChange(date)`, `placeholder?`, `disableWeekends?`, `min?`, `max?`, `isDateDisabled?(date)`, `disabled?`, `invalid?`, `open?`, `onOpenChange?`. `Calendar` takes the same date props plus `today?` (pass it when rendering on the server).

```tsx
<Field label="Plan starts" helper="Weekends are off.">
  <DatePicker value={start} onValueChange={setStart} disableWeekends placeholder="Pick a day, e.g. Mon 4 Jan" />
</Field>
```

## DataTable

```ts
import { DataTable, type DataTableColumn, type DataTableSort } from "@/components/ui/data-table"; // client
```

Virtualised with `TableVirtuoso`. Props: `data`, `columns`, `getRowKey(row)` (keep it stable: module level or `useCallback`), `aria-label`, `sort?: { columnId, direction } | null`, `onSortChange?(sort)` (you sort the data), `selectedKey?`, `onRowClick?(row)`, `loading?`, `empty?: ReactNode`, `rowHeight?` (40), `className` (must give a height).

Column: `id`, `header`, `cell(row, index)`, `width?`, `align?: "left" | "right"`, `sortable?`, `primary?`, `minBreakpoint?: "sm" | "md" | "lg" | "xl"` (below it the column is left out of the render, not hidden with CSS).

```tsx
const columns: DataTableColumn<Lead>[] = [
  { id: "name", header: "Lead", primary: true, sortable: true, cell: (lead) => <span className="block truncate">{lead.name}</span> },
  { id: "band", header: "Band", width: 110, cell: (lead) => <Badge variant="band" band={lead.band} /> },
  { id: "km", header: "Distance (km)", width: 130, align: "right", minBreakpoint: "sm", cell: (lead) => lead.km.toFixed(1) },
];
<DataTable aria-label="Leads" className="h-full" data={leads} columns={columns} getRowKey={getLeadId}
  sort={sort} onSortChange={setSort} selectedKey={selectedId} onRowClick={(lead) => setSelectedId(lead.id)} />
```

## Pagination

```ts
import { Pagination, slicePage, pageItems } from "@/components/ui/pagination"; // client
```

A footer for a paged table: "1 to 50 of 213 leads", rows per page, previous and next, and page numbers from `md` up ("2 of 5" below). You hold the page and the size, usually in the URL, and go back to page 1 when the filters or sort change. `slicePage(total, page, pageSize)` gives the clamped `page`, `pageCount` and the `start`/`end` to `slice` the rows with; a page past the end shows the last page.

```tsx
const slice = slicePage(rows.length, page, pageSize);
<DataTable data={rows.slice(slice.start, slice.end)} ... />
<Pagination page={slice.page} pageCount={slice.pageCount} pageSize={pageSize} pageSizes={[25, 50, 100]}
  total={rows.length} noun="leads" onPageChange={setPage} onPageSizeChange={setPageSize} />
```

## Stat

```ts
import { Stat } from "@/components/ui/stat"; // client
```

A label over an animated tabular number, no box. Props: `label`, `value: number | null` (null shows "Not yet"), `format?: Intl.NumberFormatOptions`, `unit?`, `hint?`, `size?: "md" | "lg"`.

```tsx
<div className="flex gap-10">
  <Stat size="lg" label="Visits planned" value={128} hint="This week, 3 reps" />
  <Stat label="Driving" value={86.4} unit="km" format={{ minimumFractionDigits: 1 }} />
</div>
```

## Toaster

```ts
import { toast, toastUndo, Toaster } from "@/components/ui/toaster"; // client
```

`Toaster` is already mounted in the root layout. `toast(message, { description })`, `toast.success`, `toast.error` are sonner's. `toastUndo(message, { description?, onUndo })` adds an Undo action and stays 8s.

```tsx
toast.success("12 new leads added");
toastUndo("Visit removed from Tuesday", { description: "Hotel Shanker, 10:30", onUndo: () => restoreVisit(visit) });
```

## CopyButton and CopyField

```ts
import { CopyButton, CopyField, useCopy } from "@/components/ui/copy-button"; // client
```

`CopyButton`: `value`, `label?` ("Copy"), `copiedLabel?` ("Copied"). `CopyField`: `value`, `label` (names the value); shows the value in mono and tints the whole row when copied.

```tsx
<CopyButton value={plan.url} label="Copy link" copiedLabel="Link copied" />
<CopyField label="Lead ID" value={lead.id} />
```

## Skeleton

```ts
import { Skeleton, SkeletonText, SkeletonReveal } from "@/components/ui/skeleton";
```

`Skeleton`: size it with classes. `SkeletonText`: `lines?`. `SkeletonReveal`: `loading`, `skeleton`, children; cross-fades into the content and sets `aria-busy`.

```tsx
<SkeletonReveal loading={!rep} skeleton={<Skeleton className="h-8 w-48" />}>
  <RepSummary rep={rep} />
</SkeletonReveal>
```

## Spinner

```ts
import { Spinner } from "@/components/ui/spinner";
```

Props: `size?` (16), `label?` (announced; omit when visible text sits beside it), `className?`. Takes the current text colour.

```tsx
<span className="flex items-center gap-2 text-small text-fg-2"><Spinner size={14} />Searching 12 map cells</span>
```

## EmptyState

```ts
import { EmptyState } from "@/components/ui/empty-state";
```

Props: `title`, `description?`, `action?` (one primary), `secondaryAction?`, `visual?`, `align?: "start" | "center"`.

```tsx
<EmptyState
  title="No leads match “bakery in Kirtipur”"
  description="Kirtipur is outside the 4 km search radius. Try a nearer area."
  action={<Button size="sm" onClick={clearFilters}>Clear filters</Button>}
/>
```

## Kbd

```ts
import { Kbd } from "@/components/ui/kbd";
```

One key per element. Props: `tone?: "default" | "inverse"`.

```tsx
<span className="flex gap-0.5"><Kbd>⌘</Kbd><Kbd>K</Kbd></span>
```

## useMediaQuery

```ts
import { useBreakpoint, useMediaQuery } from "@/components/ui/use-media-query"; // client
```

`useBreakpoint("md")` is true from 768px up (`sm` 640, `md` 768, `lg` 1024, `xl` 1280). Use it to leave things out of the render on small screens; use CSS for anything that must be right on first paint.

```tsx
const isWide = useBreakpoint("lg");
return isWide ? <MapAndList /> : <ListOnly />;
```

## Shell (`src/components/shell`)

```ts
import { PageHeader, PageContent, DetailPanel, useRegisterCommands, COMMAND_IDS, ThemeSwitch, openCommandPalette } from "@/components/shell";
```

- **Page title and actions.** Each page under `src/app/(app)/` renders `PageHeader` then `PageContent`. `PageHeader`: `title` (the h1), `breadcrumb?: { label, href? }[]`, `actions?`, `meta?`. `PageContent`: padded and scrolling; `flush` for screens that manage their own scroll (map, calendar, tables). Set the tab title with `export const metadata = { title: "Leads" }`.
- **Detail panel.** Render `<DetailPanel open onOpenChange title description? actions? footer?>` anywhere in the screen. From 1024px it docks into the shell's right column (drag the edge or use arrow keys to resize, double-click or Enter resets, width remembered); below that it opens as a drawer. Closing it folds the column away.
- **Commands.** `useRegisterCommands(commands)` with a memoised array of `{ id, label, group?, icon?, shortcut?, keywords?, run({ navigate }) }`. Reuse an id from `COMMAND_IDS` (`newPlan`, `addRep`, `findLeads`, `toggleTheme`) to replace a built-in command while the screen is showing. The built-in ones navigate to `/plans?new=1`, `/reps?new=1` and `/leads?find=1`.
- **Theme.** `ThemeSwitch` (System, Light, Dark). The theme is `data-theme` on `<html>`; style with the `dark:` variant.

```tsx
export default function LeadsPage() {
  return (
    <>
      <PageHeader title="Leads" meta="214" actions={<Button variant="primary">Find leads</Button>} />
      <PageContent flush>
        <LeadsTable onSelect={setLead} />
        <DetailPanel open={lead !== null} onOpenChange={(open) => !open && setLead(null)} title={lead?.name}>
          <LeadDetails lead={lead} />
        </DetailPanel>
      </PageContent>
    </>
  );
}
```
