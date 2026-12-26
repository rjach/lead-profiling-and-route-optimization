"use client";

import * as React from "react";

type Loaded<T> = { key: string; data: T | null; failed: boolean };

export type JsonState<T> = { data: T | null; loading: boolean; failed: boolean; retry: () => void };

const JSON_HEADERS = { accept: "application/json" };

/**
 * Loads something slow only once a screen needs it. A plain GET, not a server
 * action, because actions wait in line and would hold up saving a visit.
 *
 * @param url - What to load, or null for nothing
 */
export function useJson<T>(url: string | null): JsonState<T> {
  const [attempt, setAttempt] = React.useState(0);
  const [loaded, setLoaded] = React.useState<Loaded<T> | null>(null);
  const key = url === null ? null : `${attempt}:${url}`;

  React.useEffect(() => {
    if (url === null || key === null) return;
    const controller = new AbortController();
    fetch(url, { headers: JSON_HEADERS, signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Loading ${url} failed with status ${response.status}`);
        return response.json() as Promise<T>;
      })
      .then((data) => setLoaded({ key, data, failed: false }))
      .catch(() => {
        if (!controller.signal.aborted) setLoaded({ key, data: null, failed: true });
      });
    return () => controller.abort();
  }, [url, key]);

  // A result for an earlier url is ignored rather than cleared, so no stale route is ever drawn.
  const current = loaded !== null && loaded.key === key ? loaded : null;
  return {
    data: current?.data ?? null,
    loading: key !== null && current === null,
    failed: current?.failed ?? false,
    retry: () => setAttempt((count) => count + 1),
  };
}
