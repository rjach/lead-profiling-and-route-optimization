"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import {
  PARAM,
  readFilters,
  readPage,
  readPageSize,
  readSort,
  toParamPatch,
  type LeadFilters,
  type LeadsView,
  type ParamPatch,
} from "./lead-filters";

function writeParams(patch: ParamPatch, mode: "push" | "replace"): void {
  const url = new URL(window.location.href);
  for (const [name, value] of Object.entries(patch)) {
    if (value === null || value === undefined) url.searchParams.delete(name);
    else url.searchParams.set(name, value);
  }
  if (url.href === window.location.href) return;
  // The leads are already in the browser, so the URL changes without asking the server for the page again.
  if (mode === "push") window.history.pushState(null, "", url);
  else window.history.replaceState(null, "", url);
}

/** The screen's state as the URL holds it, so a view can be shared and survives a reload. */
export function useLeadsUrl() {
  const params = useSearchParams();
  const filters = React.useMemo(() => readFilters(params), [params]);
  const sort = React.useMemo(() => readSort(params), [params]);
  const view: LeadsView = params.get(PARAM.view) === "map" ? "map" : "table";
  const leadId = params.get(PARAM.lead);
  const isFinding = params.get(PARAM.find) !== null;
  const page = readPage(params);
  const pageSize = readPageSize(params);

  const setParams = React.useCallback((patch: ParamPatch) => writeParams(patch, "replace"), []);
  // Other filters make other pages, so a change of filters starts again from page 1.
  const setFilters = React.useCallback(
    (patch: Partial<LeadFilters>) => writeParams({ ...toParamPatch(patch), [PARAM.page]: null }, "replace"),
    [],
  );
  /** Opening a panel adds a history entry, so Back closes it. Moving between leads does not. */
  const openLead = React.useCallback((id: string) => {
    const isPanelOpen = new URLSearchParams(window.location.search).has(PARAM.lead);
    writeParams({ [PARAM.lead]: id }, isPanelOpen ? "replace" : "push");
  }, []);
  const closeLead = React.useCallback(() => writeParams({ [PARAM.lead]: null }, "replace"), []);

  return { filters, sort, view, leadId, isFinding, page, pageSize, setParams, setFilters, openLead, closeLead };
}
