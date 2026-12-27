"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, LocateFixed } from "lucide-react";
import { canLocate, locateOnce, locationErrorMessage } from "@/components/itinerary/journey/geolocation";
import { LeadMap } from "@/components/map/lead-map";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toaster";
import type { PlaceSuggestion } from "@/lib/leads/office-places";
import { formatPin } from "@/lib/pin";
import { readOfficePlace, saveOffice } from "@/server/team-actions";
import type { OfficeView } from "@/server/types";
import { OfficePlaceSearch } from "./office-place-search";

const UNREACHABLE = "We could not reach the server. Check your connection and try again.";
const NO_MAP_PINS: never[] = [];
const NO_LOCATION = "This browser cannot share its position. Search for your office by name instead.";
const HERE_ADDRESS = "Your current location. Give it a name below.";

type FieldErrors = Partial<Record<"name" | "place", string>>;
type Point = { lat: number; lng: number };

/**
 * Sets the team's office by finding it on Google Maps by name, which fills in the real business
 * name, address and position. This device's position is the fallback for an office Google lacks.
 */
export function OfficeForm({ office }: { office: OfficeView | null }) {
  const router = useRouter();
  const [name, setName] = React.useState(office?.name ?? "");
  const [point, setPoint] = React.useState<Point | null>(office ? { lat: office.lat, lng: office.lng } : null);
  const [address, setAddress] = React.useState<string | null>(null);
  const [sessionToken, setSessionToken] = React.useState(newSessionToken);
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [locating, setLocating] = React.useState(false);
  const [reading, setReading] = React.useState(false);

  const lat = point?.lat;
  const lng = point?.lng;
  // A new object only when the position or name changes, so the map is not redrawn on unrelated renders.
  const preview = React.useMemo(
    () => (lat !== undefined && lng !== undefined ? { name: name.trim() || "Your office", lat, lng } : null),
    [lat, lng, name],
  );
  const unchanged =
    office !== null && name.trim() === office.name && point?.lat === office.lat && point?.lng === office.lng;

  const placeFound = (next: Point, label: string | null, foundAddress: string) => {
    setPoint(next);
    setAddress(foundAddress);
    if (label) setName(label);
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
      const { lat: placeLat, lng: placeLng, name: placeName, address: placeAddress } = result.data;
      placeFound({ lat: placeLat, lng: placeLng }, placeName, placeAddress || place.address);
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
      placeFound({ lat: fix.lat, lng: fix.lng }, null, HERE_ADDRESS);
    } catch (error) {
      setFormError(locationErrorMessage(error));
    } finally {
      setLocating(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    if (!point) {
      setErrors((current) => ({ ...current, place: "Search for your office and pick it from the list." }));
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const result = await saveOffice({ name, ...point });
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setFormError(result.fieldErrors ? null : result.error);
        return;
      }
      setErrors({});
      toast.success(office ? "Office moved" : "Office saved. You can find leads now.");
      router.refresh();
    } catch {
      setFormError(UNREACHABLE);
    } finally {
      setSaving(false);
    }
  };

  return (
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
          <LeadMap office={preview} leads={NO_MAP_PINS} className="h-56 rounded-card sm:h-64" />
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
      <Field label="Office name" error={errors.name} helper="Filled in from Google Maps. Shorten it if you like.">
        <Input
          name="name"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (errors.name) setErrors((current) => ({ ...current, name: undefined }));
          }}
          placeholder="What your team calls it, like Head office"
          autoComplete="organization"
          maxLength={80}
        />
      </Field>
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
            {office ? "Save office" : "Set office"}
          </Button>
        )}
        <Button leadingIcon={<LocateFixed strokeWidth={1.5} />} loading={locating} onClick={useHere}>
          Use my current location
        </Button>
      </div>
    </form>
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
