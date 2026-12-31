"use client";

import * as React from "react";
import { toast, toastUndo } from "@/components/ui/toaster";
import { setStopStatus } from "@/server/plan-actions";
import type { SaleInput, VisitStatus } from "@/server/types";
import type { ItineraryDay, ItineraryStop } from "./itinerary-data";
import { getOutcome, getSaleOutcome } from "./outcomes";
import { applyChanges, enqueue, outboxStore, settle, toRequest, type QueuedChange, type StopChange } from "./outbox";

/** How often waiting changes are tried again while the app is open, on top of the browser's online event. */
const RETRY_EVERY_MS = 15_000;

export interface OutboxStatus {
  /** Changes saved on this phone that the server does not have yet. */
  waiting: number;
  sending: boolean;
  /** True after a send failed for lack of a connection, until one gets through. */
  offline: boolean;
  sendNow: () => void;
}

/**
 * Changes the server took, kept on screen until the page receives the days that include them. Tied
 * to the days they were made on, so fresh days from the server replace them without an effect.
 */
/** `randomUUID` exists only on secure pages; a phone testing over the local network has none. */
function newChangeId(): string {
  return typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

type Settled = { base: ItineraryDay[]; changes: QueuedChange[] };

/**
 * Records outcomes, notes and sales at once on screen and keeps them on the phone until the server
 * has them. Without a signal they wait and send by themselves when it comes back, so a rep never has
 * to tap the same visit twice. A change the server refuses for good is dropped with a message.
 *
 * @param savedDays - The days as the server last sent them
 */
export function useStopOutcomes(savedDays: ItineraryDay[]) {
  const queue = React.useSyncExternalStore(outboxStore.subscribe, outboxStore.get, outboxStore.getServer);
  const [settled, setSettled] = React.useState<Settled>({ base: savedDays, changes: [] });
  const [sending, setSending] = React.useState(false);
  const [offline, setOffline] = React.useState(false);
  const flushing = React.useRef(false);
  const offlineRef = React.useRef(false);

  const markOffline = React.useCallback((isOffline: boolean) => {
    if (isOffline && !offlineRef.current) {
      toast("No signal right now", { description: "Your visits are saved on this phone and send once you have a signal." });
    }
    offlineRef.current = isOffline;
    setOffline(isOffline);
  }, []);

  /** Sends waiting changes one at a time, oldest first, until the queue is empty or the network fails. */
  const flush = React.useCallback(async () => {
    if (flushing.current) return;
    flushing.current = true;
    setSending(true);
    try {
      while (outboxStore.get().length > 0) {
        const change = outboxStore.get()[0];
        let result: Awaited<ReturnType<typeof setStopStatus>>;
        try {
          result = await setStopStatus(toRequest(change));
        } catch {
          // The request itself failed, which on the road means no signal. The change waits.
          markOffline(true);
          return;
        }
        markOffline(false);
        // A newer tap on the same stop keeps its place in the queue and is sent next.
        outboxStore.set(settle(outboxStore.get(), change.id));
        if (result.ok) {
          setSettled((current) => ({ ...current, changes: [...current.changes, change] }));
        } else {
          toast.error(`${change.leadName ?? "A visit"} was not saved`, { description: result.error });
        }
      }
    } finally {
      flushing.current = false;
      setSending(false);
    }
  }, [markOffline]);

  // Sends what an earlier visit left on the phone, then tries again whenever a signal is likely.
  React.useEffect(() => {
    const kickoff = window.setTimeout(() => void flush(), 0);
    const flushWhenVisible = () => {
      if (document.visibilityState === "visible") void flush();
    };
    const onlineAgain = () => void flush();
    window.addEventListener("online", onlineAgain);
    document.addEventListener("visibilitychange", flushWhenVisible);
    return () => {
      window.clearTimeout(kickoff);
      window.removeEventListener("online", onlineAgain);
      document.removeEventListener("visibilitychange", flushWhenVisible);
    };
  }, [flush]);

  const hasWaiting = queue.length > 0;
  React.useEffect(() => {
    if (!hasWaiting) return;
    const timer = window.setInterval(() => void flush(), RETRY_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [hasWaiting, flush]);

  const days = React.useMemo(() => {
    const confirmed = settled.base === savedDays ? settled.changes : [];
    return applyChanges(savedDays, [...confirmed, ...queue]);
  }, [savedDays, settled, queue]);

  const save = (stop: ItineraryStop, change: StopChange) => {
    outboxStore.set(enqueue(outboxStore.get(), { ...change, leadName: stop.lead.name }, newChangeId(), Date.now()));
    // Fresh days from the server drop what was settled on older ones; changes made on them stay.
    if (settled.base !== savedDays) setSettled({ base: savedDays, changes: [] });
    void flush();
  };

  const recordOutcome = (routeDayId: string, stop: ItineraryStop, status: VisitStatus) => {
    const target = { routeDayId, leadId: stop.leadId };
    save(stop, { ...target, status });
    const outcome = getOutcome(status);
    toastUndo(outcome ? `${stop.lead.name} ${outcome.confirmation}` : `${stop.lead.name} is planned again`, {
      // Changing the outcome clears a sale, so undo brings it back with the old status.
      onUndo: () => save(stop, { ...target, status: stop.status, sale: stop.sale }),
    });
  };

  const saveNote = (routeDayId: string, stop: ItineraryStop, note: string) => {
    save(stop, { routeDayId, leadId: stop.leadId, status: stop.status, note: note.trim() || null });
  };

  /** Records how far the visit got toward a sale, or clears it with null. Undo puts the old one back. */
  const saveSale = (routeDayId: string, stop: ItineraryStop, sale: SaleInput | null) => {
    const target = { routeDayId, leadId: stop.leadId, status: stop.status };
    save(stop, { ...target, sale });
    if (sale === null) return;
    const previous: SaleInput | null = stop.sale;
    toastUndo(`${stop.lead.name} ${getSaleOutcome(sale.outcome).confirmation}`, {
      onUndo: () => save(stop, { ...target, sale: previous }),
    });
  };

  const outbox: OutboxStatus = { waiting: queue.length, sending, offline, sendNow: () => void flush() };
  return { days, recordOutcome, saveNote, saveSale, outbox };
}
