import { describe, expect, it } from "vitest";

import type { ItineraryDay } from "../itinerary-data";
import { applyChanges, enqueue, readOutbox, settle, toRequest, writeOutbox, type QueuedChange } from "../outbox";

const T0 = Date.parse("2027-01-04T06:00:00.000Z");
const stopA = { routeDayId: "day-1", leadId: "lead-a" };
const stopB = { routeDayId: "day-1", leadId: "lead-b" };

function day(): ItineraryDay {
  const stop = (leadId: string, order: number) => ({
    leadId,
    order,
    arrive: "09:10",
    start: "09:10",
    finish: "09:30",
    waitMinutes: 0,
    legKm: 1,
    points: 5,
    status: "PLANNED" as const,
    note: "Ask for the owner",
    sale: null,
    lead: { id: leadId, name: leadId } as ItineraryDay["stops"][number]["lead"],
  });
  return { date: "2027-01-04", routeDayId: "day-1", stops: [stop("lead-a", 1), stop("lead-b", 2)], totals: null };
}

describe("enqueue", () => {
  it("adds a change for a new stop at the end", () => {
    const queue = enqueue(enqueue([], { ...stopA, status: "VISITED" }, "1", T0), { ...stopB, status: "SKIPPED" }, "2", T0);
    expect(queue.map((each) => [each.leadId, each.status])).toEqual([
      ["lead-a", "VISITED"],
      ["lead-b", "SKIPPED"],
    ]);
  });

  it("folds a second tap on the same stop into one change, keeping its place and fields not sent again", () => {
    let queue = enqueue([], { ...stopA, status: "VISITED", note: "Wants cartons" }, "1", T0);
    queue = enqueue(queue, { ...stopB, status: "SKIPPED" }, "2", T0);
    queue = enqueue(queue, { ...stopA, status: "VISITED", sale: { outcome: "ORDER_PLACED", orderValue: 9000 } }, "3", T0 + 1);
    expect(queue).toHaveLength(2);
    expect(queue[0]).toMatchObject({ id: "3", queuedAt: T0, note: "Wants cartons", sale: { outcome: "ORDER_PLACED" } });
  });
});

describe("settle", () => {
  it("removes the answered change, but not one tapped again while it was sending", () => {
    const sent = enqueue([], { ...stopA, status: "VISITED" }, "1", T0);
    expect(settle(sent, "1")).toEqual([]);
    const tappedAgain = enqueue(sent, { ...stopA, status: "SKIPPED" }, "2", T0);
    expect(settle(tappedAgain, "1")).toEqual(tappedAgain);
  });
});

describe("toRequest", () => {
  it("leaves out what only the phone needs", () => {
    const [change] = enqueue([], { ...stopA, status: "VISITED", leadName: "Hotel Shanker" }, "1", T0);
    expect(toRequest(change)).toEqual({ ...stopA, status: "VISITED", note: undefined, sale: undefined });
  });
});

describe("applyChanges", () => {
  it("shows waiting changes on the days, keeping notes not sent again", () => {
    const queue = enqueue([], { ...stopA, status: "VISITED", sale: { outcome: "SAMPLE_LEFT", orderValue: 400 } }, "1", T0);
    const [first, second] = applyChanges([day()], queue)[0].stops;
    expect(first).toMatchObject({
      status: "VISITED",
      note: "Ask for the owner",
      sale: { outcome: "SAMPLE_LEFT", orderValue: null, recordedAt: new Date(T0).toISOString() },
    });
    expect(second.status).toBe("PLANNED");
  });

  it("drops the sale when the stop is no longer visited", () => {
    let queue = enqueue([], { ...stopA, status: "VISITED", sale: { outcome: "INTERESTED" } }, "1", T0);
    queue = enqueue(queue, { ...stopA, status: "SKIPPED" }, "2", T0);
    expect(applyChanges([day()], queue)[0].stops[0].sale).toBeNull();
  });

  it("returns the same days when nothing waits", () => {
    const days = [day()];
    expect(applyChanges(days, [])).toBe(days);
  });
});

describe("storage", () => {
  function memoryStorage() {
    const items = new Map<string, string>();
    return {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
      size: () => items.size,
    };
  }

  it("keeps the queue across visits and clears the key when it empties", () => {
    const storage = memoryStorage();
    const queue: QueuedChange[] = enqueue([], { ...stopA, status: "VISITED" }, "1", T0);
    writeOutbox(storage, queue);
    expect(readOutbox(storage)).toEqual(queue);
    writeOutbox(storage, []);
    expect(storage.size()).toBe(0);
  });

  it("reads broken or foreign data as an empty queue", () => {
    expect(readOutbox({ getItem: () => "{not json" })).toEqual([]);
    expect(readOutbox({ getItem: () => JSON.stringify([{ id: 1 }, "x"]) })).toEqual([]);
    expect(readOutbox(undefined)).toEqual([]);
  });

  it("keeps working when storage refuses to save", () => {
    const full = { setItem: () => { throw new Error("QuotaExceededError"); }, removeItem: () => undefined };
    expect(() => writeOutbox(full, enqueue([], { ...stopA, status: "VISITED" }, "1", T0))).not.toThrow();
  });
});
