"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addDays, format, isMonday, nextMonday } from "date-fns";
import { PLAN_RULES_BY_SHIFT } from "@/lib/config";
import { MAX_CUSTOM_DAYS, MIN_CUSTOM_DAYS, workingDays } from "@/lib/engine/calendar";
import { RepsSketch } from "@/components/shell/empty-visuals";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DatePicker } from "@/components/ui/date-picker";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NumberField } from "@/components/ui/number-field";
import { RadioGroup } from "@/components/ui/radio-group";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toaster";
import { createPlan } from "@/server/plan-actions";
import type { Day, PlanHorizon, PlanShift, RepView, TravelMode } from "@/server/types";
import { dayAndMonth, fullDay, monthAndYear, plural } from "./format";
import { latestForecast, PlanEstimate, repShare, usePlanForecast } from "./plan-forecast";
import { RepAvatar } from "./rep-identity";

const DAY_FORMAT = "yyyy-MM-dd";
const MAX_DAYS_AHEAD = 365;

const HORIZON_OPTIONS = [
  { value: "WEEK", label: "7 days" },
  { value: "MONTH", label: "1 month" },
  { value: "CUSTOM", label: "Custom" },
] as const;

/** Two working weeks: a common length that is neither of the fixed choices. */
const DEFAULT_CUSTOM_DAYS = 10;

const isUsableDayCount = (count: number | null): count is number =>
  count !== null && Number.isInteger(count) && count >= MIN_CUSTOM_DAYS && count <= MAX_CUSTOM_DAYS;

const SHIFT_OPTIONS = [
  { value: "MORNING", label: "Morning, 09:00 to 12:00", description: `Up to ${PLAN_RULES_BY_SHIFT.MORNING.maxStopsPerDay} visits per rep each day` },
  { value: "FULL_DAY", label: "Full day, 09:00 to 17:00", description: `Up to ${PLAN_RULES_BY_SHIFT.FULL_DAY.maxStopsPerDay} visits per rep each day` },
] as const;

const TRAVEL_OPTIONS = [
  { value: "drive", label: "Ride" },
  { value: "walk", label: "Walk" },
] as const;

const TRAVEL_HELP: Record<TravelMode, string> = {
  drive: "On a motorbike or in a car. Stops are put in order by the roads, one-way streets included.",
  walk: "On foot, about 5 km/h. Stops are put in order by footpaths, and far leads are left for riders.",
};

type FieldErrors = Record<string, string>;

const toDay = (date: Date): Day => format(date, DAY_FORMAT);

/** Planning starts on the coming Monday, or today when today is one. */
const defaultStart = () => (isMonday(new Date()) ? new Date() : nextMonday(new Date()));

const planDays = (start: Date, horizon: PlanHorizon, dayCount: number | null): Day[] =>
  workingDays(new Date(`${toDay(start)}T00:00:00.000Z`), horizon, dayCount).map((day) =>
    day.toISOString().slice(0, DAY_FORMAT.length),
  );

/** The name the server gives a plan that is left unnamed. Mirrors `defaultPlanName`. */
function suggestedName(days: Day[], horizon: PlanHorizon): string {
  if (horizon === "WEEK") return `Week of ${dayAndMonth(days[0])}`;
  if (horizon === "MONTH") return monthAndYear(days[Math.floor(days.length / 2)]);
  return days.length > 1 ? `${dayAndMonth(days[0])} to ${dayAndMonth(days[days.length - 1])}` : dayAndMonth(days[0]);
}

export interface NewPlanDialogProps {
  reps: readonly RepView[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function NewPlanDialog({ reps, open, onOpenChange }: NewPlanDialogProps) {
  const [building, setBuilding] = React.useState(false);
  const activeReps = reps.filter((rep) => rep.active);
  return (
    // Closing halfway would leave the admin without the plan they asked for.
    <Dialog open={open} onOpenChange={(next) => (building ? undefined : onOpenChange(next))}>
      {activeReps.length === 0 ? (
        <NoRepsContent hasInactiveReps={reps.length > 0} />
      ) : (
        <NewPlanForm reps={activeReps} building={building} onBuildingChange={setBuilding} />
      )}
    </Dialog>
  );
}

function NoRepsContent({ hasInactiveReps }: { hasInactiveReps: boolean }) {
  return (
    <DialogContent title="New plan">
      <EmptyState
        visual={<RepsSketch />}
        title={hasInactiveReps ? "All your reps are switched off" : "Add a rep first"}
        description={
          hasInactiveReps
            ? "A plan shares the leads between active reps. Switch one back on, then come back here."
            : "A plan shares the leads between your reps, so it needs at least one."
        }
        action={
          <Button variant="primary" nativeButton={false} render={<Link href={hasInactiveReps ? "/reps" : "/reps?new=1"} />}>
            {hasInactiveReps ? "Open reps" : "Add rep"}
          </Button>
        }
      />
    </DialogContent>
  );
}

interface NewPlanFormProps {
  reps: readonly RepView[];
  building: boolean;
  onBuildingChange: (building: boolean) => void;
}

function NewPlanForm({ reps, building, onBuildingChange }: NewPlanFormProps) {
  const router = useRouter();
  const formId = React.useId();
  const nameInput = React.useRef<HTMLInputElement>(null);
  const [today] = React.useState(() => new Date());
  const [name, setName] = React.useState("");
  const [start, setStart] = React.useState(defaultStart);
  const [horizon, setHorizon] = React.useState<PlanHorizon>("WEEK");
  const [customDays, setCustomDays] = React.useState<number | null>(DEFAULT_CUSTOM_DAYS);
  const [shift, setShift] = React.useState<PlanShift>("MORNING");
  const [travelMode, setTravelMode] = React.useState<TravelMode>("drive");
  const [repIds, setRepIds] = React.useState(() => reps.map((rep) => rep.id));
  const [errors, setErrors] = React.useState<FieldErrors>({});

  const custom = horizon === "CUSTOM";
  // While the typed count is out of range, the last usable length keeps the preview steady.
  const [lastUsableDays, setLastUsableDays] = React.useState(DEFAULT_CUSTOM_DAYS);
  const dayCount = custom ? (isUsableDayCount(customDays) ? customDays : lastUsableDays) : null;
  const days = planDays(start, horizon, dayCount);
  const customInvalid = custom && !isUsableDayCount(customDays);
  // Selected reps stay in list order, so the request does not change when only the click order does.
  const orderedRepIds = reps.map((rep) => rep.id).filter((id) => repIds.includes(id));
  const forecastState = usePlanForecast(
    { startDate: toDay(start), horizon, dayCount, shift, travelMode, repIds: orderedRepIds },
    !building && !customInvalid,
  );
  const forecast = latestForecast(forecastState);
  const clearError = (field: string) => setErrors((current) => ({ ...current, [field]: "" }));

  const toggleRep = (repId: string, checked: boolean) => {
    clearError("repIds");
    setRepIds((current) => (checked ? [...current, repId] : current.filter((id) => id !== repId)));
  };

  const handleSubmit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (building) return;
    if (repIds.length === 0) return setErrors({ repIds: "Pick at least one rep for the plan." });
    if (customInvalid) return setErrors({ dayCount: `Enter from ${MIN_CUSTOM_DAYS} to ${MAX_CUSTOM_DAYS} working days.` });
    onBuildingChange(true);
    try {
      const result = await createPlan({ name, startDate: toDay(start), horizon, dayCount, repIds, shift, travelMode });
      if (result.ok) {
        toast.success("Plan ready");
        // The dialog keeps its building state until the new page replaces it.
        router.push(`/plans/${result.data.id}`);
        return;
      }
      setErrors(result.fieldErrors ?? {});
      if (!result.fieldErrors) toast.error("The plan was not made", { description: result.error });
    } catch {
      toast.error("The plan was not made", { description: "Check your connection and try again." });
    }
    onBuildingChange(false);
  };

  // Leaving the page while building must not leave the dialog locked if it is kept alive.
  React.useEffect(() => () => onBuildingChange(false), [onBuildingChange]);

  return (
    <DialogContent
      // On touch the default focus stays, so the keyboard does not cover the form at once.
      initialFocus={(openedBy) => (openedBy === "touch" ? true : nameInput.current)}
      title="New plan"
      description="The planner shares out the leads, then orders each day so little time is lost driving."
      footer={
        // The outcome stays beside the button, in view even when the form scrolls on a phone.
        <div className="flex w-full flex-col gap-4">
          <div aria-live="polite" className="rounded-control bg-fill px-3 py-2.5 text-small text-fg-2">
            {building ? (
              <BuildingNote repCount={repIds.length} dayCount={days.length} />
            ) : (
              <PlanEstimate state={forecastState} repCount={repIds.length} dayCount={days.length} shift={shift} />
            )}
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <DialogClose render={<Button variant="ghost" disabled={building} />}>Cancel</DialogClose>
            <Button
              variant="primary"
              type="submit"
              form={formId}
              loading={building}
              disabled={repIds.length === 0 || customInvalid}
            >
              Make plan
            </Button>
          </div>
        </div>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        <div
          inert={building}
          className="flex flex-col gap-5 transition-opacity duration-fast data-building:opacity-50"
          data-building={building ? "" : undefined}
        >
          <Field label="Name" optional error={errors.name}>
            <Input
              ref={nameInput}
              value={name}
              onChange={(event) => {
                clearError("name");
                setName(event.target.value);
              }}
              placeholder={suggestedName(days, horizon)}
              autoComplete="off"
            />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
            <Field label="Starts" error={errors.startDate}>
              <DatePicker
                value={start}
                onValueChange={(date) => {
                  clearError("startDate");
                  setStart(date);
                }}
                disableWeekends
                min={today}
                max={addDays(today, MAX_DAYS_AHEAD)}
                placeholder="Mon 4 Jan"
              />
            </Field>
            <Labelled label="Length">
              <SegmentedControl
                aria-label="Plan length"
                fullWidth
                options={HORIZON_OPTIONS}
                value={horizon}
                onValueChange={(next) => {
                  clearError("dayCount");
                  setHorizon(next);
                }}
              />
            </Labelled>
          </div>
          {custom ? (
            <Field
              label="Working days"
              error={errors.dayCount}
              helper={`Monday to Friday, from ${MIN_CUSTOM_DAYS} to ${MAX_CUSTOM_DAYS}. Ends ${fullDay(days[days.length - 1])}.`}
            >
              <NumberField
                name="dayCount"
                value={customDays}
                onValueChange={(next) => {
                  clearError("dayCount");
                  setCustomDays(next);
                  if (isUsableDayCount(next)) setLastUsableDays(next);
                }}
                min={MIN_CUSTOM_DAYS}
                max={MAX_CUSTOM_DAYS}
                step={1}
                unit="days"
                placeholder="10"
                invalid={Boolean(errors.dayCount) || customInvalid}
                decrementLabel="One day fewer"
                incrementLabel="One day more"
              />
            </Field>
          ) : null}
          <Labelled label="Getting around">
            <div className="flex flex-col gap-1.5">
              <SegmentedControl
                aria-label="How the reps get between stops"
                fullWidth
                options={TRAVEL_OPTIONS}
                value={travelMode}
                onValueChange={setTravelMode}
              />
              <p className="text-caption text-fg-3">{TRAVEL_HELP[travelMode]}</p>
            </div>
          </Labelled>
          <Labelled label="Hours out each day">
            <RadioGroup aria-label="Hours out each day" options={SHIFT_OPTIONS} value={shift} onValueChange={(value) => setShift(value as PlanShift)} />
          </Labelled>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-small font-medium text-fg">Reps</legend>
            <div className="-mx-2 flex max-h-44 flex-col overflow-y-auto overscroll-contain">
              {reps.map((rep) => (
                <Checkbox
                  key={rep.id}
                  checked={repIds.includes(rep.id)}
                  onCheckedChange={(checked) => toggleRep(rep.id, checked)}
                  className="w-full items-center rounded-control px-2 py-1.5 transition-colors duration-quick hover:bg-hover"
                  description={repIds.includes(rep.id) ? repShare(forecast, rep.id) : null}
                  label={
                    <span className="flex items-center gap-2">
                      <RepAvatar rep={rep} size="xs" aria-hidden />
                      {rep.name}
                    </span>
                  }
                />
              ))}
            </div>
            {errors.repIds ? <p role="alert" className="text-caption text-danger-text">{errors.repIds}</p> : null}
          </fieldset>
        </div>
      </form>
    </DialogContent>
  );
}

/** A visible label for controls that name themselves with `aria-label`. */
function Labelled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span aria-hidden className="text-small font-medium text-fg">{label}</span>
      {children}
    </div>
  );
}

function BuildingNote({ repCount, dayCount }: { repCount: number; dayCount: number }) {
  return (
    <div className="flex items-start gap-2.5 transition-opacity duration-fast starting:opacity-0">
      <Spinner size={14} className="mt-0.5 shrink-0" />
      <p>
        <span className="font-medium text-fg">
          Planning {plural(dayCount, "day")} for {plural(repCount, "rep")}.
        </span>{" "}
        Scoring every lead, giving each rep an area, then trying thousands of stop orders. This takes a few seconds.
      </p>
    </div>
  );
}
