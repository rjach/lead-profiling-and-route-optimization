import type { SaleInput, SaleView, VisitStatus } from "@/server/types";
import type { ItineraryDay } from "./itinerary-data";

/**
 * A change to one stop. Leaving `note` or `sale` out keeps what is already there, so an undo never
 * loses what the rep wrote. The server drops the sale of a stop that is not VISITED; so does the screen.
 */
export type StopChange = {
  routeDayId: string;
  leadId: string;
  status: VisitStatus;
  note?: string | null;
  sale?: SaleInput | null;
};

/** A change waiting on this phone until the server has it. */
export type QueuedChange = StopChange & {
  /** Changes on every merge, so a reply for an older version does not remove a newer one. */
  id: string;
  /** Epoch ms of the first tap: the time a new sale is shown with until the server stamps its own. */
  queuedAt: number;
  /** For the message when the server refuses the change. Not sent. */
  leadName?: string;
};

/** Bumped when the stored shape changes, so an old queue is never read as a new one. */
export const OUTBOX_STORAGE_KEY = "rounds:visit-outbox:v1";
/** More stops than any rep visits in a week; past this the oldest go, rather than filling storage. */
const MAX_QUEUED = 200;

const sameStop = (a: StopChange, b: StopChange) => a.routeDayId === b.routeDayId && a.leadId === b.leadId;

/**
 * Adds a change, folding it into one already waiting for the same stop. Only the end state needs to
 * reach the server, and sending one request per stop keeps a long time offline cheap to catch up.
 */
export function enqueue(
  queue: readonly QueuedChange[],
  change: StopChange & { leadName?: string },
  id: string,
  now: number,
): QueuedChange[] {
  const waiting = queue.find((each) => sameStop(each, change));
  if (!waiting) return [...queue, { ...change, id, queuedAt: now }].slice(-MAX_QUEUED);
  const merged: QueuedChange = {
    ...waiting,
    id,
    status: change.status,
    note: change.note === undefined ? waiting.note : change.note,
    sale: change.sale === undefined ? waiting.sale : change.sale,
  };
  return queue.map((each) => (each === waiting ? merged : each));
}

/** @returns The queue without the change the server answered, unless it was changed again meanwhile */
export function settle(queue: readonly QueuedChange[], id: string): QueuedChange[] {
  return queue.filter((each) => each.id !== id);
}

/** The sale as the screen shows it until the server answers. */
function previewSale(change: StopChange, current: SaleView | null, now: number): SaleView | null {
  if (change.status !== "VISITED") return null;
  if (change.sale === undefined) return current;
  if (change.sale === null) return null;
  const { outcome, orderValue, contactName } = change.sale;
  return {
    outcome,
    orderValue: outcome === "ORDER_PLACED" ? (orderValue ?? null) : null,
    contactName: contactName?.trim() || null,
    // Kept when only the contact or value changed, so the time reads as when the result was first given.
    recordedAt: current?.recordedAt ?? new Date(now).toISOString(),
  };
}

/** @returns The request for the server: the stop change without what only this phone needs */
export function toRequest({ routeDayId, leadId, status, note, sale }: QueuedChange): StopChange {
  return { routeDayId, leadId, status, note, sale };
}

/** @returns The days with every waiting change shown on them, in the order they were made */
export function applyChanges(days: ItineraryDay[], changes: readonly QueuedChange[]): ItineraryDay[] {
  if (changes.length === 0) return days;
  return days.map((day) => {
    const forDay = changes.filter((change) => change.routeDayId === day.routeDayId);
    if (forDay.length === 0) return day;
    const stops = day.stops.map((stop) =>
      forDay.reduce((current, change) => {
        if (change.leadId !== current.leadId) return current;
        return {
          ...current,
          status: change.status,
          note: change.note === undefined ? current.note : change.note,
          sale: previewSale(change, current.sale, change.queuedAt),
        };
      }, stop),
    );
    return { ...day, stops };
  });
}

const isChange = (value: unknown): value is QueuedChange => {
  if (typeof value !== "object" || value === null) return false;
  const each = value as Record<string, unknown>;
  return (
    typeof each.id === "string" &&
    typeof each.routeDayId === "string" &&
    typeof each.leadId === "string" &&
    typeof each.status === "string" &&
    typeof each.queuedAt === "number"
  );
};

/** @returns The stored queue, or an empty one when storage is missing, blocked or holds something else */
export function readOutbox(storage: Pick<Storage, "getItem"> | undefined): QueuedChange[] {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(OUTBOX_STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isChange) : [];
  } catch {
    return [];
  }
}

/** Stores the queue. A full or blocked storage keeps the queue in memory for this visit only. */
export function writeOutbox(storage: Pick<Storage, "setItem" | "removeItem"> | undefined, queue: readonly QueuedChange[]): void {
  try {
    if (queue.length === 0) storage?.removeItem(OUTBOX_STORAGE_KEY);
    else storage?.setItem(OUTBOX_STORAGE_KEY, JSON.stringify(queue));
  } catch {
    // Private browsing or a full disk: the changes still send while the page stays open.
  }
}

/**
 * The queue shared by every screen in this tab, kept in step with storage and with other tabs.
 * Read it with `useSyncExternalStore(outboxStore.subscribe, outboxStore.get, outboxStore.getServer)`.
 */
export const outboxStore = (() => {
  const EMPTY: QueuedChange[] = [];
  const listeners = new Set<() => void>();
  let memory: QueuedChange[] | null = null;
  const storage = () => (typeof window === "undefined" ? undefined : window.localStorage);
  const notify = () => listeners.forEach((listener) => listener());

  const onStorage = (event: StorageEvent) => {
    if (event.key !== OUTBOX_STORAGE_KEY) return;
    memory = readOutbox(storage());
    notify();
  };

  return {
    get(): QueuedChange[] {
      if (memory === null) memory = readOutbox(storage());
      return memory;
    },
    /** Nothing is queued on the server, so the first render matches it and the stored queue follows. */
    getServer(): QueuedChange[] {
      return EMPTY;
    },
    set(next: QueuedChange[]): void {
      memory = next;
      writeOutbox(storage(), next);
      notify();
    },
    subscribe(listener: () => void): () => void {
      if (listeners.size === 0) window.addEventListener("storage", onStorage);
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) window.removeEventListener("storage", onStorage);
      };
    },
  };
})();
