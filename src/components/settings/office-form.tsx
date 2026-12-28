"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, LocateFixed } from "lucide-react";
import { canLocate, locateOnce, locationErrorMessage } from "@/components/itinerary/journey/geolocation";
import { LeadMap } from "@/components/map/lead-map";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NumberField } from "@/components/ui/number-field";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toaster";
import { LEAD_SEARCH_RADIUS_KM, MAX_SEARCH_RADIUS_KM, MIN_SEARCH_RADIUS_KM, SEARCH_RADIUS_STEP_KM } from "@/lib/config";
import { findCategory } from "@/lib/leads/catalog";
import type { ProfileSuggestion } from "@/lib/leads/office-profile";
import type { PlaceSuggestion } from "@/lib/leads/office-places";
import { formatPin } from "@/lib/pin";
import type { AreaCount } from "@/lib/leads/area-check";
import { checkAreaBusinesses, readOfficePlace, saveOffice } from "@/server/team-actions";
import type { OfficeProfileView, OfficeView } from "@/server/types";
import { OfficeFacts } from "./office-facts";
import { OfficePlaceSearch } from "./office-place-search";
import { OfficeProfileFields, type ProfileErrors } from "./office-profile-fields";
import { sameProfile, useOfficeProfile } from "./use-office-profile";

const UNREACHABLE = "We could not reach the server. Check your connection and try again.";
const NO_MAP_PINS: never[] = [];
const NO_LOCATION = "This browser cannot share its position. Search for your office by name instead.";
const HERE_ADDRESS = "Your current location. Give it a name below.";
const LARGE_RADIUS_STEP_KM = 2;
/** Wait for typing in the radius to settle before asking Google, so each keystroke is not a search. */
const AREA_CHECK_DELAY_MS = 600;

type FieldErrors = ProfileErrors & Partial<Record<"name" | "place" | "radius", string>>;
type Point = { lat: number; lng: number };

/** True for a radius the server accepts, so the map only draws a ring that can be saved. */
const isUsableRadius = (km: number | null): km is number =>
  km !== null && km >= MIN_SEARCH_RADIUS_KM && km <= MAX_SEARCH_RADIUS_KM;

interface OfficeFormProps {
  office: OfficeView | null;
  radiusKm: number;
  /** Null for a team that has not chosen what it sells yet. */
  profile: OfficeProfileView | null;
}

/**
 * Sets the team's office by finding it on Google Maps by name, which fills in the real business
 * name, address and position, and a first guess at what the office sells. The admin then confirms
 * what it sells, which businesses to find and how far to search. This device's position is the
 * fallback for an office Google lacks.
 */
export function OfficeForm({ office, radiusKm: savedRadiusKm, profile: savedProfile }: OfficeFormProps) {
  const router = useRouter();
  const [name, setName] = React.useState(office?.name ?? "");
  const [point, setPoint] = React.useState<Point | null>(office ? { lat: office.lat, lng: office.lng } : null);
  const [address, setAddress] = React.useState<string | null>(null);
  const [radiusKm, setRadiusKm] = React.useState<number | null>(savedRadiusKm);
  const [suggestion, setSuggestion] = React.useState<ProfileSuggestion | null>(null);
  const [sessionToken, setSessionToken] = React.useState(newSessionToken);
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [locating, setLocating] = React.useState(false);
  const [reading, setReading] = React.useState(false);
  const { draft, addOfficeType, removeOfficeType, addCategory, removeCategory, toggleTarget, applySuggestion } =
    useOfficeProfile(savedProfile);

  const lat = point?.lat;
  const lng = point?.lng;
  const checkRadius = isUsableRadius(radiusKm) ? radiusKm : null;
  const areaKey =
    lat !== undefined && lng !== undefined && checkRadius !== null ? `${lat},${lng},${checkRadius}` : null;
  // Answers are kept per area and product line, so adding a line asks Google about that line only,
  // and a stale answer is never shown for another area.
  const [areaAnswers, setAreaAnswers] = React.useState<Record<string, Record<string, AreaCount> | null>>({});
  const lineKey = (line: string) => `${areaKey}|${line}`;
  const linesToCheck = areaKey === null ? [] : draft.categories.filter((line) => !(lineKey(line) in areaAnswers));
  const linesToCheckKey = linesToCheck.join(",");
  const found =
    areaKey === null
      ? null
      : (Object.assign({}, ...draft.categories.map((line) => areaAnswers[lineKey(line)] ?? {})) as Record<
          string,
          AreaCount
        >);
  const checking = linesToCheck.length > 0;

  // Ask Google Maps what really exists around the office for the product lines not checked yet.
  React.useEffect(() => {
    if (areaKey === null || lat === undefined || lng === undefined || checkRadius === null || linesToCheckKey === "")
      return;
    const lines = linesToCheckKey.split(",");
    let stale = false;
    const timer = window.setTimeout(async () => {
      let counts: Record<string, AreaCount> | null = null;
      try {
        const result = await checkAreaBusinesses(lat, lng, checkRadius, lines);
        if (result.ok) counts = result.data;
      } catch {
        // The counts are a help, not a requirement: without them the list still works.
      }
      if (stale) return;
      setAreaAnswers((current) => {
        const next = { ...current };
        for (const line of lines) {
          const own = new Set(findCategory(line)?.targets.map((target) => target.label) ?? []);
          next[`${areaKey}|${line}`] = counts
            ? Object.fromEntries(Object.entries(counts).filter(([label]) => own.has(label)))
            : null;
        }
        return next;
      });
    }, AREA_CHECK_DELAY_MS);
    return () => {
      stale = true;
      window.clearTimeout(timer);
    };
  }, [areaKey, lat, lng, checkRadius, linesToCheckKey]);
  const ring = isUsableRadius(radiusKm) ? radiusKm : undefined;
  // A new object only when the position or name changes, so the map is not redrawn on unrelated renders.
  const preview = React.useMemo(
    () => (lat !== undefined && lng !== undefined ? { name: name.trim() || "Your office", lat, lng } : null),
    [lat, lng, name],
  );
  const unchanged =
    office !== null &&
    savedProfile !== null &&
    name.trim() === office.name &&
    point?.lat === office.lat &&
    point?.lng === office.lng &&
    radiusKm === savedRadiusKm &&
    sameProfile(draft, savedProfile);

  const clearError = (field: keyof FieldErrors) => {
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
  };

  const placeFound = (next: Point, label: string | null, foundAddress: string, guess: ProfileSuggestion | null) => {
    setPoint(next);
    setAddress(foundAddress);
    if (label) setName(label);
    setSuggestion(guess);
    if (guess) applySuggestion(guess);
    setErrors({});
    setFormError(null);
  };

  const pick = async (place: PlaceSuggestion, token: string) => {
    // Google ends a billed session at the Details call, so the next search starts a new one.
    setSessionToken(newSessionToken());
    setReading(true);
    setFormError(null);
    try {
      const result = await readOfficePlace(place.placeId, token);
      if (!result.ok) {
        setErrors((current) => ({ ...current, place: result.error }));
        return;
      }
      const { lat: placeLat, lng: placeLng, name: placeName, address: placeAddress, suggestion: guess } = result.data;
      placeFound({ lat: placeLat, lng: placeLng }, placeName, placeAddress || place.address, guess);
    } catch {
      setFormError(UNREACHABLE);
    } finally {
      setReading(false);
    }
  };

  const useHere = async () => {
    setFormError(null);
    if (!canLocate()) {
      setFormError(NO_LOCATION);
      return;
    }
    setLocating(true);
    try {
      const fix = await locateOnce();
      placeFound({ lat: fix.lat, lng: fix.lng }, null, HERE_ADDRESS, null);
    } catch (error) {
      setFormError(locationErrorMessage(error));
    } finally {
      setLocating(false);
    }
  };

  /** Mirrors what the server checks, so a missing choice is flagged before a round trip. */
  const missingChoices = (): FieldErrors => {
    const missing: FieldErrors = {};
    if (!isUsableRadius(radiusKm)) {
      missing.radius = `Enter a radius from ${MIN_SEARCH_RADIUS_KM} to ${MAX_SEARCH_RADIUS_KM} km.`;
    }
    if (draft.officeTypes.length === 0) missing.officeTypes = "Add at least one kind of office.";
    if (draft.categories.length === 0) {
      missing.categories = "Add what you sell, so Rounds knows which businesses to look for.";
    } else if (
      !draft.categories.every((line) =>
        findCategory(line)?.targets.some((target) => draft.targets.includes(target.label)),
      )
    ) {
      missing.targets = "Tick at least one kind of business for each product line.";
    }
    return missing;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    if (!point) {
      setErrors((current) => ({
        ...current,
        place: "Search for your office and pick it from the list.",
      }));
      return;
    }
    const missing = missingChoices();
    if (Object.keys(missing).length > 0) {
      setErrors(missing);
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const result = await saveOffice({
        name,
        ...point,
        radiusKm: radiusKm as number,
        officeTypes: draft.officeTypes,
        categories: draft.categories,
        targets: draft.targets,
      });
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setFormError(result.fieldErrors ? null : result.error);
        return;
      }
      setErrors({});
      if (office) {
        toast.success("Office updated");
        router.refresh();
        return;
      }
      // A first office unlocks the rest of setup, which the Overview walks through.
      toast.success("Office saved", { description: "Next, add your reps and find leads." });
      router.push("/");
    } catch {
      setFormError(UNREACHABLE);
    } finally {
      setSaving(false);
    }
  };

  // A team with nothing entered yet has nothing unsaved to warn about.
  const unsaved = !unchanged && (office !== null || point !== null);

  return (
    <>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        <Field
          label={office ? "Move to another place" : "Find your office"}
          error={errors.place}
          helper="Search Google Maps by business name, like your shop's signboard. Pick it, then check the map."
        >
          <OfficePlaceSearch
            sessionToken={sessionToken}
            onPick={pick}
            invalid={Boolean(errors.place)}
            disabled={saving}
          />
        </Field>
        <div className="flex flex-col gap-2">
          {preview ? (
            <LeadMap office={preview} leads={NO_MAP_PINS} searchRadiusKm={ring} className="h-56 rounded-card sm:h-64" />
          ) : (
            <div className="grid h-56 place-items-center rounded-card bg-bg-subtle px-6 text-center text-body text-fg-3 sm:h-64">
              {reading ? <Spinner label="Finding the place" /> : "The map shows your office once you pick it."}
            </div>
          )}
          {point ? (
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <p className="min-w-0 text-small text-fg-2">
                {reading ? "Finding the place" : (address ?? "Search above to move your office somewhere else.")}
              </p>
              <p className="font-mono text-caption text-fg-3 tabular">{formatPin(point)}</p>
            </div>
          ) : null}
        </div>
        {point ? (
          <>
            <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_11rem]">
              <Field
                label="Office name"
                error={errors.name}
                helper="Filled in from Google Maps. Shorten it if you like."
              >
                <Input
                  name="name"
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value);
                    clearError("name");
                  }}
                  placeholder="What your team calls it, like Head office"
                  autoComplete="organization"
                  maxLength={80}
                />
              </Field>
              <Field
                label="Search radius"
                error={errors.radius}
                helper={`Leads are found up to this far out. The default is ${LEAD_SEARCH_RADIUS_KM} km.`}
              >
                <NumberField
                  name="radius"
                  value={radiusKm}
                  onValueChange={(next) => {
                    setRadiusKm(next);
                    clearError("radius");
                  }}
                  min={MIN_SEARCH_RADIUS_KM}
                  max={MAX_SEARCH_RADIUS_KM}
                  step={SEARCH_RADIUS_STEP_KM}
                  largeStep={LARGE_RADIUS_STEP_KM}
                  unit="km"
                  placeholder="4"
                  invalid={Boolean(errors.radius)}
                  decrementLabel="Search a smaller area"
                  incrementLabel="Search a wider area"
                />
              </Field>
            </div>
            <OfficeProfileFields
              draft={draft}
              suggestion={suggestion}
              errors={errors}
              disabled={saving}
              found={found}
              checking={checking}
              radiusKm={checkRadius}
              onAddOfficeType={(next) => {
                addOfficeType(next);
                clearError("officeTypes");
              }}
              onRemoveOfficeType={removeOfficeType}
              onAddCategory={(next) => {
                addCategory(next);
                setErrors((current) => ({
                  ...current,
                  categories: undefined,
                  targets: undefined,
                }));
              }}
              onRemoveCategory={(next) => {
                removeCategory(next);
                clearError("targets");
              }}
              onTarget={(label, checked) => {
                toggleTarget(label, checked);
                clearError("targets");
              }}
            />
          </>
        ) : null}
        {formError ? (
          <p role="alert" className="text-small text-danger-text">
            {formError}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          {unchanged ? (
            // A disabled button read as "saving is broken", so a saved office says so in words.
            <p
              role="status"
              className="inline-flex h-9 items-center gap-1.5 rounded-control bg-success-subtle px-3 text-small font-medium text-success-text max-md:h-11"
            >
              <CircleCheck className="size-4" strokeWidth={1.5} aria-hidden />
              Saved as your office
            </p>
          ) : (
            <Button type="submit" variant="primary" loading={saving} disabled={reading}>
              {office ? "Save changes" : "Set office"}
            </Button>
          )}
          <Button leadingIcon={<LocateFixed strokeWidth={1.5} />} loading={locating} onClick={useHere}>
            Use my current location
          </Button>
        </div>
      </form>
      <OfficeFacts profile={draft} radiusKm={isUsableRadius(radiusKm) ? radiusKm : null} unsaved={unsaved} />
    </>
  );
}

/** A v4 UUID. `crypto.randomUUID` is missing on plain-http pages, such as a phone on the office Wi-Fi. */
function newSessionToken(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
