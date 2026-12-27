"use client";

import * as React from "react";
import { cn } from "@/components/ui/cn";
import { Compass } from "./compass";
import { focusHandlers, useStopFocus } from "./focus-store";
import type { Offset, SampleDay, SampleStop } from "./sample-day";

/** Pixels per km in the SVG's own units. */
const SCALE = 52;
const HALF = 240;
const VIEW_BOX = `${-HALF} ${-HALF} ${HALF * 2} ${HALF * 2}`;
const GRID_STEP_KM = 0.5;
const RING_KMS = [1, 2, 3, 4];
const DRAW_DELAY_MS = 300;
const DRAW_DURATION_MS = 1800;
/** Background leads this close to a stop are dropped so the stop reads cleanly. */
const CLEARANCE_KM = 0.28;

const toX = (offset: Offset) => offset.eastKm * SCALE;
const toY = (offset: Offset) => -offset.northKm * SCALE;
const OFFICE: Offset = { eastKm: 0, northKm: 0 };

/** Grid-shaped legs: across, then up or down. The way the planner measures distance. */
function routePath(points: Offset[]): string {
  const [first, ...rest] = points;
  return rest.reduce((d, point) => `${d} H${toX(point).toFixed(1)} V${toY(point).toFixed(1)}`, `M${toX(first)} ${toY(first)}`);
}

function gridKm(from: Offset, to: Offset): number {
  return Math.abs(from.eastKm - to.eastKm) + Math.abs(from.northKm - to.northKm);
}

/** When the drawn line reaches each stop, in ms from page load. */
function arrivalDelays(stops: SampleStop[]): number[] {
  const points = [OFFICE, ...stops, OFFICE];
  const legs = points.slice(1).map((point, index) => gridKm(points[index], point));
  const total = legs.reduce((sum, leg) => sum + leg, 0);
  let travelled = 0;
  return stops.map((_, index) => {
    travelled += legs[index];
    return Math.round(DRAW_DELAY_MS + (travelled / total) * DRAW_DURATION_MS);
  });
}

function BackgroundLeads({ leads, stops }: { leads: SampleDay["background"]; stops: SampleStop[] }) {
  const visible = leads.filter((lead) => stops.every((stop) => Math.hypot(stop.eastKm - lead.eastKm, stop.northKm - lead.northKm) > CLEARANCE_KM));
  return (
    <g>
      {visible.map((lead, index) => (
        <circle
          key={index}
          cx={toX(lead)}
          cy={toY(lead)}
          r={lead.band === "LOW" ? 2.2 : 2.8}
          className={cn(
            lead.band === "HIGH" && "fill-accent opacity-60",
            lead.band === "MEDIUM" && "fill-fg-3 opacity-55",
            lead.band === "LOW" && "fill-none stroke-fg-3 opacity-45",
          )}
          strokeWidth={lead.band === "LOW" ? 1 : undefined}
        />
      ))}
    </g>
  );
}

function Rings({ radiusKm }: { radiusKm: number }) {
  return (
    <g>
      {RING_KMS.filter((km) => km <= radiusKm).map((km) => {
        const r = km * SCALE;
        const isEdge = km === radiusKm;
        const labelX = -r * Math.SQRT1_2;
        const labelY = r * Math.SQRT1_2;
        return (
          <g key={km}>
            <circle
              r={r}
              fill="none"
              className={isEdge ? "stroke-line-hover" : "stroke-line-strong"}
              strokeWidth={1}
              strokeDasharray={isEdge ? undefined : "2 4"}
              vectorEffect="non-scaling-stroke"
            />
            <rect x={labelX - 15} y={labelY - 8} width={30} height={16} rx={4} className="fill-bg" />
            <text x={labelX} y={labelY + 3.5} textAnchor="middle" className="fill-fg-3 font-mono text-[10px]">
              {km} km
            </text>
          </g>
        );
      })}
    </g>
  );
}

function Grid() {
  const lines = [];
  for (let km = -4.5; km <= 4.5; km += GRID_STEP_KM) {
    const p = km * SCALE;
    lines.push(<line key={`v${km}`} x1={p} x2={p} y1={-HALF} y2={HALF} />);
    lines.push(<line key={`h${km}`} y1={p} y2={p} x1={-HALF} x2={HALF} />);
  }
  return (
    <g className="stroke-line" strokeWidth={1} vectorEffect="non-scaling-stroke" mask="url(#landing-map-fade)">
      {lines}
    </g>
  );
}

function StopMarker({ stop, delay, focused }: { stop: SampleStop; delay: number; focused: boolean }) {
  const setFocusedId = useStopFocus((state) => state.setFocusedId);
  return (
    <g
      transform={`translate(${toX(stop)} ${toY(stop)})`}
      tabIndex={0}
      role="button"
      aria-label={`Stop ${stop.order}: ${stop.trade}, ${stop.start} to ${stop.finish}`}
      className="cursor-default outline-none [&:focus-visible>circle:first-child]:stroke-ring"
      {...focusHandlers(stop.id, setFocusedId)}
    >
      {/* Larger invisible hit area for touch and pointer. */}
      <circle r={20} className="fill-transparent stroke-transparent" strokeWidth={3} />
      <g className="stop-land" style={{ animationDelay: `${delay}ms` }}>
        <circle
          r={focused ? 13 : 11}
          className={cn(
            "transition-[r,fill] duration-quick ease-out",
            focused ? "fill-accent stroke-accent" : "fill-surface stroke-accent",
          )}
          strokeWidth={1.75}
        />
        <text
          y={3.6}
          textAnchor="middle"
          className={cn("font-mono text-[11px] font-medium tabular transition-[fill] duration-quick", focused ? "fill-accent-fg" : "fill-fg")}
        >
          {stop.order}
        </text>
      </g>
    </g>
  );
}

function Callout({ stop }: { stop: SampleStop | undefined }) {
  if (!stop) return null;
  const left = ((toX(stop) + HALF) / (HALF * 2)) * 100;
  const top = ((toY(stop) + HALF) / (HALF * 2)) * 100;
  const flip = left > 62;
  return (
    <div
      className={cn(
        "pointer-events-none absolute z-10 w-max max-w-56 rounded-pop bg-pop px-3 py-2 shadow-pop",
        flip ? "-translate-x-[calc(100%+22px)]" : "translate-x-[22px]",
        "-translate-y-1/2",
      )}
      style={{ left: `${left}%`, top: `${top}%` }}
      aria-hidden
    >
      <p className="text-small font-medium text-fg">{stop.trade}</p>
      <p className="mt-0.5 font-mono text-caption tabular text-fg-2">
        {stop.start} to {stop.finish} · {stop.points} pts
      </p>
    </div>
  );
}

/**
 * The hero map: the office, the 4 km search radius, leads around it, and the example morning's
 * route drawn on the planner's street grid. Pointing at a stop lights it in the timeline too.
 */
export function RouteMap({ day, className }: { day: SampleDay; className?: string }) {
  const focusedId = useStopFocus((state) => state.focusedId);
  const delays = React.useMemo(() => arrivalDelays(day.stops), [day.stops]);
  const path = React.useMemo(() => routePath([OFFICE, ...day.stops, OFFICE]), [day.stops]);
  const focused = day.stops.find((stop) => stop.id === focusedId);

  return (
    <figure className={cn("relative", className)}>
      <div className="relative aspect-square w-full">
        <svg
          viewBox={VIEW_BOX}
          className="absolute inset-0 size-full overflow-visible"
          role="group"
          aria-label={`Map of an example ${day.dateLabel} morning: ${day.stops.length} visits within ${day.radiusKm} km of the office, ${day.totals.km} km in all`}
        >
          <defs>
            <radialGradient id="landing-map-fade-gradient">
              <stop offset="0.55" stopColor="white" stopOpacity="1" />
              <stop offset="1" stopColor="white" stopOpacity="0" />
            </radialGradient>
            <mask id="landing-map-fade">
              <rect x={-HALF} y={-HALF} width={HALF * 2} height={HALF * 2} fill="url(#landing-map-fade-gradient)" />
            </mask>
          </defs>

          <Grid />
          <Rings radiusKm={day.radiusKm} />
          <BackgroundLeads leads={day.background} stops={day.stops} />

          {/* The route: a soft wide underlay keeps the line legible over grid and leads. */}
          <path d={path} fill="none" className="stroke-bg" strokeWidth={7} strokeLinejoin="round" strokeLinecap="round" />
          <path
            d={path}
            pathLength={1}
            fill="none"
            className="route-draw stroke-accent"
            strokeWidth={2.25}
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          <g aria-label="Office">
            <rect x={-9} y={-9} width={18} height={18} rx={5} className="fill-fg" />
            <circle r={3} className="fill-accent" />
            {/* Left of the pin: the example route leaves east and returns from the south. */}
            <rect x={-62} y={-9} width={46} height={18} rx={4} className="fill-bg" />
            <text x={-18} y={4} textAnchor="end" className="fill-fg-2 text-[11px] font-medium">
              Office
            </text>
          </g>

          {day.stops.map((stop, index) => (
            <StopMarker key={stop.id} stop={stop} delay={delays[index]} focused={stop.id === focusedId} />
          ))}

          <g className="route-arrow pointer-events-none" aria-hidden="true">
            <path
              d="M-6 -4.5 L3 0 L-6 4.5 L-3 0 Z"
              className="fill-accent stroke-bg"
              strokeWidth={2}
              strokeLinejoin="round"
              paintOrder="stroke"
            />
            <animateMotion path={path} dur="9s" repeatCount="indefinite" rotate="auto" calcMode="paced" />
          </g>

          <Compass x={HALF - 44} y={-HALF + 44} />
        </svg>
        <Callout stop={focused} />
      </div>
    </figure>
  );
}
