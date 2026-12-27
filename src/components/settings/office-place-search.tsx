"use client";

import * as React from "react";
import { Combobox } from "@base-ui/react/combobox";
import { MapPin, Search } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { controlSurface, popupItem, popupSurface } from "@/components/ui/control";
import { useFieldContext } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import type { PlaceSuggestion } from "@/lib/leads/office-places";
import { searchOfficePlaces } from "@/server/team-actions";

/** Long enough that a fast typist sends one search per pause, short enough to feel live. */
const TYPING_PAUSE_MS = 250;
const MIN_QUERY_LENGTH = 2;
const UNREACHABLE = "We could not reach the server. Check your connection and try again.";

export interface OfficePlaceSearchProps {
  /** Called with the picked row and the session token it was found under. */
  onPick: (place: PlaceSuggestion, sessionToken: string) => void;
  /** A new token starts a new billed search session. Change it after each pick. */
  sessionToken: string;
  invalid?: boolean;
  disabled?: boolean;
}

/**
 * Searches Google for the office by name, like "Gogo Jutta Ghar, Ason". Google does the matching,
 * so the list is shown as returned rather than filtered again here.
 */
export function OfficePlaceSearch({ onPick, sessionToken, invalid, disabled }: OfficePlaceSearchProps) {
  const field = useFieldContext();
  const [results, setResults] = React.useState<PlaceSuggestion[]>([]);
  const [query, setQuery] = React.useState("");
  const [searching, setSearching] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  // Server actions cannot be cancelled, so each search gets a number and only the latest one lands.
  const latest = React.useRef(0);

  React.useEffect(() => () => clearTimer(timer), []);

  const search = (text: string) => {
    clearTimer(timer);
    const ticket = ++latest.current;
    if (text.trim().length < MIN_QUERY_LENGTH) {
      setResults([]);
      setSearching(false);
      setError(null);
      return;
    }
    setSearching(true);
    timer.current = setTimeout(async () => {
      try {
        const result = await searchOfficePlaces(text, sessionToken);
        if (ticket !== latest.current) return;
        setResults(result.ok ? result.data : []);
        setError(result.ok ? null : result.error);
      } catch {
        if (ticket === latest.current) setError(UNREACHABLE);
      } finally {
        if (ticket === latest.current) setSearching(false);
      }
    }, TYPING_PAUSE_MS);
  };

  const status = statusText({ query, searching, error, count: results.length });

  return (
    <Combobox.Root
      items={results}
      filter={null}
      value={null}
      itemToStringLabel={(place: PlaceSuggestion) => place.name}
      isItemEqualToValue={(item: PlaceSuggestion, value: PlaceSuggestion) => item.placeId === value.placeId}
      disabled={disabled}
      onInputValueChange={(next, { reason }) => {
        setQuery(next);
        if (reason === "item-press") return;
        search(next);
      }}
      onValueChange={(place: PlaceSuggestion | null) => {
        if (!place) return;
        clearTimer(timer);
        latest.current++;
        setSearching(false);
        setQuery("");
        setResults([]);
        onPick(place, sessionToken);
      }}
    >
      <Combobox.InputGroup
        className={cn(
          controlSurface,
          "relative flex h-9 items-center max-md:h-11",
          "has-[input:focus-visible]:border-accent has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-accent/20",
          "has-[input[aria-invalid=true]]:border-danger",
        )}
      >
        <Search className="ml-3 size-4 shrink-0 text-fg-3" strokeWidth={1.5} aria-hidden />
        <Combobox.Input
          placeholder="Your shop name, as it reads on the signboard"
          aria-labelledby={field?.labelId}
          aria-describedby={field?.messageId}
          aria-invalid={invalid || undefined}
          autoComplete="off"
          spellCheck={false}
          className={cn(
            "h-full min-w-0 flex-1 rounded-control bg-transparent px-2 text-body text-fg outline-none max-md:text-title",
            "placeholder:text-fg-3 data-disabled:cursor-not-allowed data-disabled:text-fg-disabled",
          )}
        />
        {searching ? <Spinner className="mr-3 text-fg-3" /> : null}
      </Combobox.InputGroup>
      <Combobox.Portal>
        <Combobox.Positioner sideOffset={6} className="z-60 outline-none">
          <Combobox.Popup
            aria-busy={searching || undefined}
            className={cn(
              popupSurface,
              "max-h-[min(var(--available-height),20rem)] w-(--anchor-width) min-w-64 overflow-y-auto overscroll-contain p-1",
            )}
          >
            <Combobox.Status className="empty:hidden">
              {status ? (
                <div className={cn("px-2 py-3 text-small", error ? "text-danger-text" : "text-fg-3")}>{status}</div>
              ) : null}
            </Combobox.Status>
            <Combobox.List>
              {(place: PlaceSuggestion) => (
                <Combobox.Item key={place.placeId} value={place} className={cn(popupItem, "items-start py-2")}>
                  <MapPin className="mt-0.5 size-4 shrink-0 text-fg-3" strokeWidth={1.5} aria-hidden />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-body text-fg">{place.name}</span>
                    {place.address ? <span className="truncate text-caption text-fg-3">{place.address}</span> : null}
                  </span>
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}

function statusText({
  query,
  searching,
  error,
  count,
}: {
  query: string;
  searching: boolean;
  error: string | null;
  count: number;
}): string | null {
  if (error) return error;
  if (query.trim().length < MIN_QUERY_LENGTH) return "Type your shop or office name, with the area if you know it.";
  if (searching && count === 0) return "Searching Google Maps";
  if (!searching && count === 0) return `No places match "${query.trim()}". Try the area name too.`;
  return null;
}

function clearTimer(timer: React.RefObject<ReturnType<typeof setTimeout> | null>) {
  if (timer.current) clearTimeout(timer.current);
  timer.current = null;
}
