"use client";

import * as React from "react";
import {
  Archive,
  CalendarPlus,
  Copy,
  Download,
  LayoutList,
  Map as MapIcon,
  MoreHorizontal,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { COMMAND_IDS, useRegisterCommands, type Command } from "@/components/shell/commands";
import { DetailPanel } from "@/components/shell/detail-panel";
import { useShellStore } from "@/components/shell/shell-store";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { Avatar } from "@/components/ui/avatar";
import { Badge, type LeadBand } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ColorSwatchPicker } from "@/components/ui/color-swatch-picker";
import { Combobox } from "@/components/ui/combobox";
import { CopyButton, CopyField } from "@/components/ui/copy-button";
import { DataTable, type DataTableColumn, type DataTableSort } from "@/components/ui/data-table";
import { DatePicker } from "@/components/ui/date-picker";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Drawer, DrawerClose, DrawerContent, DrawerTrigger } from "@/components/ui/drawer";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Menu, MenuContent, MenuGroup, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { NumberField } from "@/components/ui/number-field";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RadioGroup } from "@/components/ui/radio-group";
import { REP_COLORS, type RepColorId } from "@/components/ui/rep-colors";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import { Skeleton, SkeletonReveal, SkeletonText } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Stat } from "@/components/ui/stat";
import { Switch } from "@/components/ui/switch";
import { Tab, Tabs, TabsList, TabsPanel } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { toast, toastUndo } from "@/components/ui/toaster";
import { Tooltip } from "@/components/ui/tooltip";

/* ---------- Page scaffolding ---------- */

const subscribeNever = () => () => {};

/** Reads `?open=<name>` once, so a screenshot can be taken with an overlay already open. */
function useInitialOpen(): string | null {
  return React.useSyncExternalStore(
    subscribeNever,
    () => new URLSearchParams(window.location.search).get("open"),
    () => null,
  );
}

/** Open state for a demo overlay: the user's choice, or the `?open=` request until they make one. */
function useDemoOpen(name: string, initialOpen: string | null) {
  const [open, setOpen] = React.useState<boolean | null>(null);
  return [open ?? initialOpen === name, setOpen] as const;
}

function Section({ id, title, note, children }: { id: string; title: string; note: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-6">
      <h2 id={`${id}-title`} className="text-title font-semibold text-fg">
        {title}
      </h2>
      <p className="mt-0.5 max-w-[70ch] text-body text-fg-2">{note}</p>
      <div className="mt-5 flex flex-col gap-5">{children}</div>
    </section>
  );
}

/** One labelled row of a section: the state name on the left, the live example on the right. */
function Spec({ label, children, align = "center" }: { label: string; children: React.ReactNode; align?: "center" | "start" }) {
  return (
    <div className="grid gap-x-6 gap-y-2 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
      <div className={`text-small text-fg-3 ${align === "center" ? "sm:pt-2" : "sm:pt-0.5"}`}>{label}</div>
      <div className={`flex min-w-0 flex-wrap gap-3 ${align === "center" ? "items-center" : "items-start"}`}>{children}</div>
    </div>
  );
}

const SECTIONS = [
  ["tokens", "Tokens"],
  ["buttons", "Buttons"],
  ["fields", "Fields"],
  ["choices", "Choices"],
  ["switching", "Tabs and segments"],
  ["overlays", "Overlays"],
  ["status", "Status and identity"],
  ["loading", "Loading and empty"],
  ["data", "Data"],
  ["feedback", "Feedback"],
  ["shell", "Shell"],
] as const;

/* ---------- Sample data ---------- */

const REP_OPTIONS = [
  { value: "asha", label: "Asha Gurung", description: "Thamel and Lazimpat" },
  { value: "bikram", label: "Bikram Thapa", description: "Baneshwor and Koteshwor" },
  { value: "sita", label: "Sita Maharjan", description: "Patan and Jawalakhel" },
  { value: "nabin", label: "Nabin Shrestha", description: "On leave this week", disabled: true },
] as const;

const AREA_OPTIONS = [
  { value: "thamel", label: "Thamel", hint: "42 leads" },
  { value: "lazimpat", label: "Lazimpat", hint: "18 leads" },
  { value: "baneshwor", label: "Baneshwor", hint: "31 leads" },
  { value: "chabahil", label: "Chabahil", hint: "27 leads" },
  { value: "boudha", label: "Boudha", hint: "22 leads" },
  { value: "gaushala", label: "Gaushala", hint: "9 leads" },
  { value: "patan", label: "Patan", hint: "36 leads" },
] as const;

interface LeadRow {
  id: string;
  name: string;
  area: string;
  band: LeadBand;
  distanceKm: number;
  rep: string;
  repColor: RepColorId;
}

const LEAD_NAMES = ["Himalayan Java", "Bhat-Bhateni Supermarket", "Hotel Shanker", "Roadhouse Cafe", "Saleways Mart", "Dwarika's Hotel", "Big Mart", "The Bakery Cafe"];
const LEAD_AREAS = ["Thamel", "Chabahil", "Lazimpat", "Boudha", "Baneshwor", "Gaushala"];
const LEAD_BANDS: LeadBand[] = ["HIGH", "MEDIUM", "LOW"];
const LEAD_REPS: { name: string; color: RepColorId }[] = [
  { name: "Asha Gurung", color: "teal" },
  { name: "Bikram Thapa", color: "clay" },
  { name: "Sita Maharjan", color: "indigo" },
];
const SAMPLE_ROW_COUNT = 240;

/** Deterministic rows, so the server and the browser render the same table. */
const LEAD_ROWS: LeadRow[] = Array.from({ length: SAMPLE_ROW_COUNT }, (_, index) => {
  const rep = LEAD_REPS[index % LEAD_REPS.length];
  return {
    id: `lead-${index + 1}`,
    name: `${LEAD_NAMES[index % LEAD_NAMES.length]}${index >= LEAD_NAMES.length ? ` ${Math.floor(index / LEAD_NAMES.length) + 1}` : ""}`,
    area: LEAD_AREAS[(index * 5) % LEAD_AREAS.length],
    band: LEAD_BANDS[(index * 7) % LEAD_BANDS.length],
    distanceKm: Math.round(((index * 37) % 40) + 3) / 10,
    rep: rep.name,
    repColor: rep.color,
  };
});

const LEAD_COLUMNS: DataTableColumn<LeadRow>[] = [
  { id: "name", header: "Lead", primary: true, sortable: true, cell: (row) => <span className="block truncate">{row.name}</span> },
  { id: "area", header: "Area", width: 130, minBreakpoint: "md", sortable: true, cell: (row) => row.area },
  { id: "band", header: "Band", width: 110, cell: (row) => <Badge variant="band" band={row.band} /> },
  {
    id: "rep",
    header: "Rep",
    width: 190,
    minBreakpoint: "lg",
    cell: (row) => (
      <span className="flex items-center gap-2">
        <Avatar name={row.rep} colorId={row.repColor} size="xs" />
        <span className="truncate">{row.rep}</span>
      </span>
    ),
  },
  { id: "distanceKm", header: "Distance (km)", width: 130, align: "right", sortable: true, minBreakpoint: "sm", cell: (row) => row.distanceKm.toFixed(1) },
];

function sortRows(rows: LeadRow[], sort: DataTableSort | null): LeadRow[] {
  if (!sort) return rows;
  const key = sort.columnId as "name" | "area" | "distanceKm";
  const sign = sort.direction === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => (a[key] < b[key] ? -sign : a[key] > b[key] ? sign : 0));
}

/* ---------- Sections ---------- */

const COLOR_TOKENS = [
  ["bg", "bg-bg"],
  ["bg-subtle", "bg-bg-subtle"],
  ["surface", "bg-surface"],
  ["pop", "bg-pop"],
  ["fill", "bg-fill"],
  ["accent", "bg-accent"],
  ["accent-subtle", "bg-accent-subtle"],
  ["danger", "bg-danger"],
] as const;

function TokensSection() {
  return (
    <Section id="tokens" title="Tokens" note="Role names from globals.css. Use the Tailwind utilities (bg-surface, text-fg-2, border-line, shadow-pop, rounded-control); never a raw colour.">
      <Spec label="Surfaces">
        {COLOR_TOKENS.map(([name, className]) => (
          <div key={name} className="flex flex-col gap-1.5">
            <div className={`h-10 w-20 rounded-control border border-line ${className}`} />
            <code className="font-mono text-caption text-fg-3">{name}</code>
          </div>
        ))}
      </Spec>
      <Spec label="Text" align="start">
        <div className="flex flex-col gap-1">
          <p className="text-display font-semibold text-fg">Display 28, tracking tight</p>
          <p className="text-heading font-semibold text-fg">Heading 20</p>
          <p className="text-title font-semibold text-fg">Title 16</p>
          <p className="text-body text-fg">Body 14 in text-fg, the default for content.</p>
          <p className="text-small text-fg-2">Small 13 in text-fg-2, for secondary detail.</p>
          <p className="text-caption text-fg-3">Caption 12 in text-fg-3, for meta and helper text.</p>
          <p className="font-mono text-small text-fg tabular">09:30 to 17:45 · 12.4 km · lead-0042</p>
        </div>
      </Spec>
      <Spec label="Radius and depth">
        <div className="flex h-12 w-24 items-center justify-center rounded-inner border border-line-strong font-mono text-caption text-fg-3">inner 6</div>
        <div className="flex h-12 w-24 items-center justify-center rounded-control border border-line-strong font-mono text-caption text-fg-3">control 8</div>
        <div className="flex h-12 w-24 items-center justify-center rounded-card border border-line-strong font-mono text-caption text-fg-3">card 12</div>
        <div className="flex h-12 w-24 items-center justify-center rounded-pop bg-pop font-mono text-caption text-fg-3 shadow-pop">shadow-pop</div>
        <div className="flex h-12 w-28 items-center justify-center rounded-modal bg-pop font-mono text-caption text-fg-3 shadow-modal">shadow-modal</div>
      </Spec>
      <Spec label="Rep colours">
        {REP_COLORS.map((color) => (
          <div key={color.id} className="flex items-center gap-1.5">
            <Avatar name={color.name} colorId={color.id} size="sm" />
            <code className="font-mono text-caption text-fg-3">{color.id}</code>
          </div>
        ))}
      </Spec>
    </Section>
  );
}

function ButtonsSection() {
  const [saving, setSaving] = React.useState(false);
  const save = () => {
    setSaving(true);
    window.setTimeout(() => setSaving(false), 1600);
  };
  return (
    <Section id="buttons" title="Buttons" note="One primary per view. Secondary is the default; ghost is for toolbars; danger only on the final confirmation.">
      <Spec label="Variants">
        <Button variant="primary">Save plan</Button>
        <Button>Export CSV</Button>
        <Button variant="ghost">Cancel</Button>
        <Button variant="danger">Delete plan</Button>
        <Button variant="danger-ghost">Remove rep</Button>
      </Spec>
      <Spec label="Sizes">
        <Button variant="primary" size="sm">Small 28</Button>
        <Button variant="primary" size="md">Medium 36</Button>
        <Button variant="primary" size="lg">Large 40</Button>
      </Spec>
      <Spec label="With icons">
        <Button variant="primary" leadingIcon={<Plus aria-hidden />}>New plan</Button>
        <Button leadingIcon={<Download aria-hidden />}>Export CSV</Button>
        <Button variant="ghost" size="sm" leadingIcon={<Phone aria-hidden />}>Call lead</Button>
      </Spec>
      <Spec label="Loading">
        <Button variant="primary" loading={saving} onClick={save}>Save plan</Button>
        <Button variant="primary" loading>Save plan</Button>
        <Button loading>Export CSV</Button>
        <span className="text-small text-fg-3">Press the first one: the width holds.</span>
      </Spec>
      <Spec label="Disabled">
        <Button variant="primary" disabled>Save plan</Button>
        <Button disabled>Export CSV</Button>
        <Button variant="ghost" disabled>Cancel</Button>
      </Spec>
      <Spec label="Icon buttons">
        <IconButton label="Edit lead"><Pencil aria-hidden /></IconButton>
        <IconButton label="Duplicate plan" shortcut={["⌘", "D"]}><Copy aria-hidden /></IconButton>
        <IconButton label="Archive lead" variant="secondary"><Archive aria-hidden /></IconButton>
        <IconButton label="Add visit" variant="primary"><Plus aria-hidden /></IconButton>
        <IconButton label="Edit lead" size="sm"><Pencil aria-hidden /></IconButton>
        <IconButton label="Edit lead" disabled><Pencil aria-hidden /></IconButton>
        <span className="text-small text-fg-3">Hover two in a row: the second tooltip is instant.</span>
      </Spec>
    </Section>
  );
}

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

function FieldsSection({ initialOpen }: { initialOpen: string | null }) {
  const [email, setEmail] = React.useState("you@yourcompany");
  const [emailTouched, setEmailTouched] = React.useState(true);
  const [rep, setRep] = React.useState<string | null>(null);
  const [area, setArea] = React.useState<string | null>("thamel");
  const [visits, setVisits] = React.useState<number | null>(8);
  const [date, setDate] = React.useState<Date | null>(null);
  const [dateOpen, setDateOpen] = useDemoOpen("date", initialOpen);
  const [selectOpenDate, setWeekdayOnly] = React.useState(true);
  const emailError = emailTouched && !EMAIL_PATTERN.test(email) ? "Enter an email like you@yourcompany.com" : undefined;

  return (
    <Section id="fields" title="Fields" note="Every input sits in a Field: visible label above, a real example as the placeholder, helper or error below. No browser-drawn pickers.">
      <div className="grid max-w-3xl gap-x-6 gap-y-5 sm:grid-cols-2">
        <Field label="Rep name" helper="Shown on the calendar and the printed route.">
          <Input placeholder="First and last name" autoComplete="off" name="rep-name" />
        </Field>
        <Field label="Work email" error={emailError}>
          <Input
            type="email"
            name="email"
            autoComplete="email"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="you@yourcompany.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            onBlur={() => setEmailTouched(true)}
          />
        </Field>
        <Field label="Search leads" optional>
          <Input type="search" name="lead-search" placeholder="Shop name or street" leading={<Search aria-hidden />} />
        </Field>
        <Field label="Office" helper="Change the office pin in settings.">
          <Input disabled defaultValue="NEPA Works, Jaya Bageshwori Road" name="office" />
        </Field>
        <Field label="Assigned rep" helper="Options can carry a second line.">
          <Select options={REP_OPTIONS} value={rep} onValueChange={setRep} placeholder="Pick a rep" />
        </Field>
        <Field label="Area" helper="Type to filter. Arrow keys move, Enter picks.">
          <Combobox options={AREA_OPTIONS} value={area} onValueChange={setArea} placeholder="Search areas, e.g. Thamel" />
        </Field>
        <Field label="Visits per day" helper="Between 1 and 14.">
          <NumberField value={visits} onValueChange={setVisits} min={1} max={14} placeholder="8" unit="visits" />
        </Field>
        <Field label="Search radius" error="Keep the radius at 10 km or less.">
          <NumberField defaultValue={12} min={1} max={10} allowOutOfRange unit="km" invalid />
        </Field>
        <Field label="Plan starts" helper={selectOpenDate ? "Weekends are off." : "Any day can be picked."}>
          <DatePicker
            value={date}
            onValueChange={setDate}
            open={dateOpen}
            onOpenChange={setDateOpen}
            disableWeekends={selectOpenDate}
            placeholder="Pick a day, e.g. Mon 4 Jan"
          />
        </Field>
        <Field label="Plan starts" helper="Disabled state.">
          <DatePicker value={null} onValueChange={() => {}} disabled placeholder="Pick a day" />
        </Field>
        <Field label="Visit notes" optional helper="Only your team sees notes." className="sm:col-span-2">
          <Textarea name="notes" placeholder="Ask for the owner at the back entrance. Deliveries before 11:00." />
        </Field>
        <div className="sm:col-span-2">
          <Switch label="Weekdays only in the date picker" checked={selectOpenDate} onCheckedChange={setWeekdayOnly} />
        </div>
      </div>
    </Section>
  );
}

const HORIZON_OPTIONS = [
  { value: "week", label: "One week", description: "Monday to Friday, five working days." },
  { value: "month", label: "One month", description: "Four weeks, with repeat visits spaced out." },
] as const;

function ChoicesSection() {
  const [categories, setCategories] = React.useState({ packaging: true, cleaning: false, pantry: true });
  const [horizon, setHorizon] = React.useState<"week" | "month">("week");
  const [notify, setNotify] = React.useState(true);
  const [color, setColor] = React.useState<RepColorId>("teal");
  const checkedCount = Object.values(categories).filter(Boolean).length;

  return (
    <Section id="choices" title="Choices" note="Checkbox for values saved with a form, switch for settings that apply at once, radio group for one of a few visible options.">
      <Spec label="Checkbox" align="start">
        <div className="flex flex-col gap-2">
          <Checkbox
            label="All product lines"
            checked={checkedCount === 3}
            indeterminate={checkedCount > 0 && checkedCount < 3}
            onCheckedChange={(checked) => setCategories({ packaging: checked, cleaning: checked, pantry: checked })}
          />
          <div className="flex flex-col gap-2 pl-6">
            <Checkbox label="Packaging" checked={categories.packaging} onCheckedChange={(checked) => setCategories((current) => ({ ...current, packaging: checked }))} />
            <Checkbox label="Cleaning" description="Detergents, tissue and gloves." checked={categories.cleaning} onCheckedChange={(checked) => setCategories((current) => ({ ...current, cleaning: checked }))} />
            <Checkbox label="Pantry" checked={categories.pantry} onCheckedChange={(checked) => setCategories((current) => ({ ...current, pantry: checked }))} />
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:pl-8">
          <Checkbox label="Disabled" disabled />
          <Checkbox label="Disabled and checked" disabled defaultChecked />
          <Checkbox label="Invalid: must be accepted" invalid />
        </div>
      </Spec>
      <Spec label="Switch" align="start">
        <div className="flex w-full max-w-sm flex-col gap-3">
          <Switch align="end" label="Email the day's route" description="Sent to each rep at 07:00." checked={notify} onCheckedChange={setNotify} />
          <Switch align="end" label="Skip public holidays" defaultChecked />
          <Switch align="end" label="Share live location" description="Needs the mobile app." disabled />
        </div>
      </Spec>
      <Spec label="Radio group" align="start">
        <RadioGroup aria-label="Plan length" options={HORIZON_OPTIONS} value={horizon} onValueChange={setHorizon} />
        <RadioGroup
          aria-label="Lead band"
          orientation="horizontal"
          className="sm:pl-8"
          defaultValue="high"
          options={[
            { value: "high", label: "High" },
            { value: "medium", label: "Medium" },
            { value: "low", label: "Low", disabled: true },
          ]}
        />
      </Spec>
      <Spec label="Colour swatches">
        <ColorSwatchPicker aria-label="Rep colour" value={color} onValueChange={setColor} usedIds={["clay", "indigo"]} />
      </Spec>
    </Section>
  );
}

function SwitchingSection() {
  const [view, setView] = React.useState<"list" | "map">("list");
  const [range, setRange] = React.useState<"day" | "week" | "month">("week");
  return (
    <Section id="switching" title="Tabs and segments" note="Tabs for page-level sections (sliding underline). A segmented control switches views of the same data (sliding thumb).">
      <Spec label="Tabs" align="start">
        <Tabs defaultValue="visits" className="w-full max-w-lg">
          <TabsList>
            <Tab value="visits" count={12}>Visits</Tab>
            <Tab value="backlog" count={4}>Backlog</Tab>
            <Tab value="notes">Notes</Tab>
            <Tab value="history" disabled>History</Tab>
          </TabsList>
          <TabsPanel value="visits" className="text-body text-fg-2">12 visits planned across 5 days.</TabsPanel>
          <TabsPanel value="backlog" className="text-body text-fg-2">4 leads did not fit this week.</TabsPanel>
          <TabsPanel value="notes" className="text-body text-fg-2">No notes on this plan yet.</TabsPanel>
        </Tabs>
      </Spec>
      <Spec label="Segmented">
        <SegmentedControl
          aria-label="Lead view"
          value={view}
          onValueChange={setView}
          options={[
            { value: "list", label: "List", icon: <LayoutList aria-hidden /> },
            { value: "map", label: "Map", icon: <MapIcon aria-hidden /> },
          ]}
        />
        <SegmentedControl
          aria-label="Calendar range"
          value={range}
          onValueChange={setRange}
          options={[
            { value: "day", label: "Day" },
            { value: "week", label: "Week" },
            { value: "month", label: "Month" },
          ]}
        />
        <SegmentedControl
          aria-label="Calendar range, small"
          size="sm"
          value={range}
          onValueChange={setRange}
          options={[
            { value: "day", label: "Day" },
            { value: "week", label: "Week" },
            { value: "month", label: "Month", disabled: true },
          ]}
        />
      </Spec>
    </Section>
  );
}

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

function OverlaysSection({ initialOpen }: { initialOpen: string | null }) {
  const [dialogOpen, setDialogOpen] = useDemoOpen("dialog", initialOpen);
  const [alertOpen, setAlertOpen] = useDemoOpen("alert", initialOpen);
  const [drawerOpen, setDrawerOpen] = useDemoOpen("drawer", initialOpen);
  const [menuOpen, setMenuOpen] = useDemoOpen("menu", initialOpen);
  const [popoverOpen, setPopoverOpen] = useDemoOpen("popover", initialOpen);
  const [detailOpen, setDetailOpen] = useDemoOpen("detail", initialOpen);

  return (
    <Section id="overlays" title="Overlays" note="Dialogs for short focused forms, alert dialogs only for what cannot be undone, drawers and popovers for everything else. Each opens from its trigger or its edge.">
      <Spec label="Dialog">
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger render={<Button />}>Add rep</DialogTrigger>
          <DialogContent
            title="Add rep"
            description="Reps are the people who make visits."
            footer={
              <>
                <DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose>
                <Button variant="primary" onClick={() => setDialogOpen(false)}>Add rep</Button>
              </>
            }
          >
            <div className="flex flex-col gap-4">
              <Field label="Full name">
                <Input name="new-rep-name" placeholder="First and last name" autoComplete="off" />
              </Field>
              <Field label="Phone" optional>
                <Input name="new-rep-phone" type="tel" inputMode="tel" placeholder="+977 98 4123 4567" autoComplete="off" />
              </Field>
            </div>
          </DialogContent>
        </Dialog>
      </Spec>
      <Spec label="Alert dialog">
        <AlertDialog
          open={alertOpen}
          onOpenChange={setAlertOpen}
          trigger={<Button variant="danger-ghost">Delete plan</Button>}
          title="Delete the plan for 4 to 8 January?"
          description="All 46 planned visits are removed from every rep's calendar. Leads and reps are kept. This cannot be undone."
          confirmLabel="Delete plan"
          onConfirm={() => wait(900)}
        />
        <span className="text-small text-fg-3">A click outside does not close it. Confirm shows a spinner while the action runs.</span>
      </Spec>
      <Spec label="Drawer">
        <Drawer open={drawerOpen} onOpenChange={setDrawerOpen}>
          <DrawerTrigger render={<Button />}>Open lead</DrawerTrigger>
          <DrawerContent
            title="Hotel Shanker"
            description="Lazimpat, 1.8 km from the office"
            footer={
              <>
                <DrawerClose render={<Button variant="ghost" />}>Close</DrawerClose>
                <Button variant="primary">Plan a visit</Button>
              </>
            }
          >
            <LeadDetailBody />
          </DrawerContent>
        </Drawer>
        <span className="text-small text-fg-3">From the right on wide screens, a bottom sheet on phones. Swipe to dismiss.</span>
      </Spec>
      <Spec label="Popover">
        <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
          <PopoverTrigger render={<Button />}>Working day</PopoverTrigger>
          <PopoverContent title="Working day" description="Visits are only planned inside these hours.">
            <div className="mt-3 flex flex-col gap-3">
              <Field label="First visit from">
                <Input name="day-start" placeholder="09:30" defaultValue="09:30" className="font-mono" />
              </Field>
              <Field label="Back at the office by">
                <Input name="day-end" placeholder="17:30" defaultValue="17:30" className="font-mono" />
              </Field>
            </div>
          </PopoverContent>
        </Popover>
      </Spec>
      <Spec label="Menu">
        <Menu open={menuOpen} onOpenChange={setMenuOpen}>
          <MenuTrigger render={<Button trailingIcon={<MoreHorizontal aria-hidden />} />}>Plan actions</MenuTrigger>
          <MenuContent>
            <MenuGroup label="Week of 4 January">
              <MenuItem icon={<Pencil aria-hidden />} shortcut={["E"]}>Rename plan</MenuItem>
              <MenuItem icon={<Copy aria-hidden />} shortcut={["⌘", "D"]}>Duplicate plan</MenuItem>
              <MenuItem icon={<Download aria-hidden />}>Export CSV</MenuItem>
              <MenuItem icon={<Archive aria-hidden />} disabled>Archive plan</MenuItem>
            </MenuGroup>
            <MenuSeparator />
            <MenuItem tone="danger" icon={<Trash2 aria-hidden />} shortcut={["⌫"]}>Delete plan</MenuItem>
          </MenuContent>
        </Menu>
        <Menu>
          <MenuTrigger render={<IconButton label="More actions" hideTooltip><MoreHorizontal aria-hidden /></IconButton>} />
          <MenuContent align="end">
            <MenuItem>Move to Tuesday</MenuItem>
            <MenuItem>Assign to another rep</MenuItem>
          </MenuContent>
        </Menu>
      </Spec>
      <Spec label="Tooltip">
        <Tooltip content="Leads that did not fit this week">
          <Button variant="ghost">Backlog</Button>
        </Tooltip>
        <Tooltip content="Open the command palette" shortcut={["⌘", "K"]} side="right">
          <Button variant="ghost">With a shortcut</Button>
        </Tooltip>
      </Spec>
      <Spec label="Detail panel">
        <Button onClick={() => setDetailOpen(!detailOpen)}>{detailOpen ? "Close detail panel" : "Open detail panel"}</Button>
        <span className="text-small text-fg-3">Docks on the right from 1024px (drag the edge, arrow keys, double-click resets). A drawer below that.</span>
        <DetailPanel open={detailOpen} onOpenChange={setDetailOpen} title="Hotel Shanker" description="Lazimpat, 1.8 km from the office">
          <LeadDetailBody />
        </DetailPanel>
      </Spec>
    </Section>
  );
}

function LeadDetailBody() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="band" band="HIGH" />
        <Badge variant="info">Packaging</Badge>
        <Badge variant="neutral">Pantry</Badge>
      </div>
      <div className="flex gap-8">
        <Stat label="Score" value={86} />
        <Stat label="Distance" value={1.8} unit="km" format={{ minimumFractionDigits: 1 }} />
        <Stat label="Visits" value={3} />
      </div>
      <div className="flex flex-col gap-2">
        <h3 className="text-small font-medium text-fg">Assigned rep</h3>
        <div className="flex items-center gap-2 text-body text-fg">
          <Avatar name="Asha Gurung" colorId="teal" size="sm" />
          Asha Gurung
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <h3 className="text-small font-medium text-fg">Lead ID</h3>
        <CopyField label="Lead ID" value="lead_7f3a9c2e41b8" />
      </div>
      <p className="text-body text-fg-2">
        Open Monday to Saturday, 07:00 to 22:00. Deliveries are taken at the back entrance before 11:00.
      </p>
    </div>
  );
}

function StatusSection() {
  return (
    <Section id="status" title="Status and identity" note="Badges show state the user needs to notice. Lead bands add signal bars so colour is never the only cue. Avatars use the rep colour.">
      <Spec label="Badges">
        <Badge>Draft</Badge>
        <Badge variant="info">Planned</Badge>
        <Badge variant="success">Visited</Badge>
        <Badge variant="warning">Skipped</Badge>
        <Badge variant="danger">Not interested</Badge>
        <Badge variant="success" dot>Synced</Badge>
        <Badge variant="danger" dot>Search failed</Badge>
      </Spec>
      <Spec label="Lead bands">
        <Badge variant="band" band="HIGH" />
        <Badge variant="band" band="MEDIUM" />
        <Badge variant="band" band="LOW" />
      </Spec>
      <Spec label="Avatars">
        <Avatar name="Asha Gurung" colorId="teal" size="xs" />
        <Avatar name="Asha Gurung" colorId="teal" size="sm" />
        <Avatar name="Bikram Thapa" colorId="clay" />
        <Avatar name="Sita Maharjan" colorId="indigo" size="lg" />
        <Avatar name="Nabin" colorId="amber" />
        <Avatar name="" colorId="unknown-colour" />
        <span className="text-small text-fg-3">The last two: one word, and an empty name with an unknown colour.</span>
      </Spec>
      <Spec label="Keys">
        <span className="flex items-center gap-1"><Kbd>⌘</Kbd><Kbd>K</Kbd></span>
        <span className="flex items-center gap-1"><Kbd>Esc</Kbd></span>
        <span className="flex items-center gap-1"><Kbd>G</Kbd><Kbd>L</Kbd></span>
      </Spec>
    </Section>
  );
}

function LoadingSection() {
  const [loading, setLoading] = React.useState(true);
  return (
    <Section id="loading" title="Loading and empty" note="Skeletons take the shape of what is coming and cross-fade into it. An empty state says what belongs here and gives one way to fill it.">
      <Spec label="Spinner">
        <Spinner />
        <Spinner size={20} className="text-accent" />
        <span className="flex items-center gap-2 text-small text-fg-2"><Spinner size={14} />Searching 12 map cells</span>
      </Spec>
      <Spec label="Skeleton" align="start">
        <div className="flex w-full max-w-sm flex-col gap-3">
          <SkeletonReveal
            loading={loading}
            skeleton={
              <div className="flex items-center gap-3">
                <Skeleton className="size-8 rounded-full" />
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-3 w-32" />
                  <Skeleton className="h-3 w-48" />
                </div>
              </div>
            }
          >
            <div className="flex items-center gap-3">
              <Avatar name="Sita Maharjan" colorId="indigo" />
              <div className="flex flex-col">
                <span className="text-body font-medium text-fg">Sita Maharjan</span>
                <span className="text-small text-fg-3">9 visits on Tuesday, 14.2 km</span>
              </div>
            </div>
          </SkeletonReveal>
          <Button size="sm" className="w-fit" onClick={() => setLoading((current) => !current)}>
            {loading ? "Show loaded content" : "Show skeleton"}
          </Button>
        </div>
        <SkeletonText lines={3} className="w-56" />
      </Spec>
      <Spec label="Empty, first use" align="start">
        <EmptyState
          title="No visits on Thursday"
          description="Drag a lead from the backlog onto this day, or let Rounds fill it."
          action={<Button variant="primary" size="sm" leadingIcon={<CalendarPlus aria-hidden />}>Fill Thursday</Button>}
          secondaryAction={<Button variant="ghost" size="sm">Open backlog</Button>}
        />
      </Spec>
      <Spec label="Empty, no results" align="start">
        <EmptyState
          title="No leads match “bakery in Kirtipur”"
          description="Kirtipur is outside the 4 km search radius. Try a nearer area or clear the filters."
          action={<Button size="sm">Clear filters</Button>}
        />
      </Spec>
    </Section>
  );
}

function DataSection() {
  const [sort, setSort] = React.useState<DataTableSort | null>({ columnId: "name", direction: "asc" });
  const [selectedKey, setSelectedKey] = React.useState<string | null>("lead-3");
  const [mode, setMode] = React.useState<"rows" | "loading" | "empty">("rows");
  const [visits, setVisits] = React.useState(128);
  const rows = React.useMemo(() => sortRows(LEAD_ROWS, sort), [sort]);

  return (
    <Section id="data" title="Data" note="Stats are a label over a tabular number, with no box. The table is virtualised: 240 rows here, and columns drop out of the render on narrow screens.">
      <Spec label="Stats" align="start">
        <div className="flex flex-wrap items-start gap-x-10 gap-y-4">
          <Stat size="lg" label="Visits planned" value={visits} hint="This week, 3 reps" />
          <Stat label="Driving" value={86.4} unit="km" format={{ minimumFractionDigits: 1 }} hint="12% less than last week" />
          <Stat label="Leads waiting" value={41} />
          <Stat label="Hit rate" value={null} hint="Shows after the first visits" />
          <Button size="sm" onClick={() => setVisits((current) => current + 7)}>Add 7 visits</Button>
        </div>
      </Spec>
      <Spec label="Table" align="start">
        <div className="flex w-full flex-col gap-3">
          <SegmentedControl
            aria-label="Table state"
            size="sm"
            value={mode}
            onValueChange={setMode}
            options={[
              { value: "rows", label: "Rows" },
              { value: "loading", label: "Loading" },
              { value: "empty", label: "Empty" },
            ]}
          />
          <DataTable
            aria-label="Leads"
            className="h-[22rem]"
            data={mode === "rows" ? rows : []}
            loading={mode === "loading"}
            columns={LEAD_COLUMNS}
            getRowKey={getLeadKey}
            sort={sort}
            onSortChange={setSort}
            selectedKey={selectedKey}
            onRowClick={(row) => setSelectedKey(row.id)}
            empty={
              <EmptyState
                align="center"
                title="No leads in this area"
                description="Widen the search radius or pick another area."
                action={<Button size="sm">Clear filters</Button>}
              />
            }
          />
        </div>
      </Spec>
    </Section>
  );
}

const getLeadKey = (row: LeadRow) => row.id;

function FeedbackSection() {
  return (
    <Section id="feedback" title="Feedback" note="Toasts confirm in the past tense and offer Undo for anything reversible. A copy key reads as copied from across the row.">
      <Spec label="Toasts">
        <Button onClick={() => toast("Plan saved", { description: "Week of 4 January, 46 visits." })}>Plain</Button>
        <Button onClick={() => toastUndo("Visit removed from Tuesday", { description: "Hotel Shanker, 10:30", onUndo: () => toast("Visit restored") })}>
          With undo
        </Button>
        <Button onClick={() => toast.success("12 new leads added")}>Success</Button>
        <Button onClick={() => toast.error("Could not reach Google Places", { description: "Check the connection and try the search again." })}>
          Error
        </Button>
      </Spec>
      <Spec label="Copy">
        <CopyButton value="lead_7f3a9c2e41b8" />
        <CopyButton value="https://rounds.example/plans/2026-01-04" label="Copy link" copiedLabel="Link copied" />
        <CopyField label="Plan ID" value="plan_2026-01-04_week" className="w-64" />
      </Spec>
    </Section>
  );
}

function ShellSection() {
  const setPaletteOpen = useShellStore((state) => state.setPaletteOpen);
  const toggleSidebar = useShellStore((state) => state.toggleSidebar);
  return (
    <Section id="shell" title="Shell" note="The sidebar folds to an icon rail and remembers it. Screens add commands to the palette with useRegisterCommands; this page adds one.">
      <Spec label="Command palette">
        <Button onClick={() => setPaletteOpen(true)} trailingIcon={<span className="flex gap-0.5"><Kbd>⌘</Kbd><Kbd>K</Kbd></span>}>
          Open palette
        </Button>
      </Spec>
      <Spec label="Sidebar">
        <Button onClick={() => toggleSidebar()} trailingIcon={<span className="flex gap-0.5"><Kbd>⌘</Kbd><Kbd>B</Kbd></span>}>
          Fold sidebar
        </Button>
        <span className="text-small text-fg-3">Desktop only. On phones the sidebar is a drawer opened from the top bar.</span>
      </Spec>
    </Section>
  );
}

/* ---------- Page ---------- */

export function DesignReference() {
  const initialOpen = useInitialOpen();
  const setPaletteOpen = useShellStore((state) => state.setPaletteOpen);

  const commands = React.useMemo<Command[]>(
    () => [
      {
        id: "design.say-hello",
        label: "Show a test toast",
        group: "Design reference",
        run: () => toast("Hello from a registered command"),
      },
      // Reusing a built-in id replaces that command while this screen is showing.
      { id: COMMAND_IDS.addRep, label: "Add rep", icon: Plus, run: () => toast("This screen handles Add rep itself") },
    ],
    [],
  );
  useRegisterCommands(commands);

  React.useEffect(() => {
    if (initialOpen === "palette") setPaletteOpen(true);
  }, [initialOpen, setPaletteOpen]);

  return (
    <div className="flex gap-12 pt-4">
      <nav aria-label="Sections" className="sticky top-4 hidden h-fit w-36 shrink-0 xl:block">
        <ul className="flex flex-col gap-0.5">
          {SECTIONS.map(([id, label]) => (
            <li key={id}>
              <a href={`#${id}`} className="focus-ring flex h-7 items-center rounded-inner text-small text-fg-3 transition-colors duration-quick hover:text-fg">
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex min-w-0 flex-1 flex-col gap-14">
        <TokensSection />
        <ButtonsSection />
        <FieldsSection initialOpen={initialOpen} />
        <ChoicesSection />
        <SwitchingSection />
        <OverlaysSection initialOpen={initialOpen} />
        <StatusSection />
        <LoadingSection />
        <DataSection />
        <FeedbackSection />
        <ShellSection />
      </div>
    </div>
  );
}
