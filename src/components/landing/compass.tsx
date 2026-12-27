"use client";

import * as React from "react";
import { cn } from "@/components/ui/cn";

const RADIUS = 30;
const LABELS = [
  { label: "N", angle: 0 },
  { label: "E", angle: 90 },
  { label: "S", angle: 180 },
  { label: "W", angle: 270 },
];
/** A tick every 15 degrees; the four cardinal ones are longer. */
const TICKS = Array.from({ length: 24 }, (_, index) => index * 15);
const KEY_STEP_DEG = 15;

/*
 * The physics, in degrees and seconds. The dial keeps spinning after a flick and slows with
 * friction. The needle is a damped spring pulled to north; the fluid in the capsule drags it
 * along when the dial turns, so it swings out and settles back with a few wobbles.
 */
const DIAL_FRICTION_SECONDS = 0.45;
const NEEDLE_STIFFNESS = 90;
const NEEDLE_DAMPING = 1.6;
const FLUID_COUPLING = 3.4;
const KEY_NUDGE = 70;
const MAX_STEP_SECONDS = 1 / 30;

function polar(radius: number, angleDeg: number): { x: number; y: number } {
  const radians = (angleDeg * Math.PI) / 180;
  // Rounded: server and browser trig can differ in the last digit, which breaks hydration.
  const round = (value: number) => Math.round(value * 100) / 100;
  return { x: round(radius * Math.sin(radians)), y: round(-radius * Math.cos(radians)) };
}

/** Pointer angle around a centre, clockwise from straight up, in degrees. */
function pointerAngle(event: React.PointerEvent, center: { x: number; y: number }): number {
  return (Math.atan2(event.clientX - center.x, center.y - event.clientY) * 180) / Math.PI;
}

/** The smallest signed turn from one angle to another, so crossing 180 degrees never jumps. */
function shortestTurn(from: number, to: number): number {
  return ((((to - from) % 360) + 540) % 360) - 180;
}

/** The bearing under the fixed index mark at the top, 0 to 359. */
function bearingOf(dial: number): number {
  return Math.round((((-dial % 360) + 360) % 360)) % 360;
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

type SimState = {
  dial: number;
  dialVelocity: number;
  needle: number;
  needleVelocity: number;
  dragging: boolean;
  previousDial: number;
};

/**
 * Moves the dial and needle on by one frame.
 *
 * @returns True once everything has come to rest
 */
function advance(state: SimState, dt: number, reduced: boolean): boolean {
  if (state.dragging) {
    // Velocity from how far the finger turned the dial this frame, smoothed.
    const measured = dt > 0 ? (state.dial - state.previousDial) / dt : 0;
    state.dialVelocity = state.dialVelocity * 0.6 + measured * 0.4;
  } else if (reduced) {
    state.dialVelocity = 0;
  } else {
    state.dial += state.dialVelocity * dt;
    state.dialVelocity *= Math.exp(-dt / DIAL_FRICTION_SECONDS);
  }
  state.previousDial = state.dial;

  if (reduced) {
    state.needle = 0;
    state.needleVelocity = 0;
  } else {
    const acceleration =
      -NEEDLE_STIFFNESS * state.needle -
      NEEDLE_DAMPING * state.needleVelocity +
      FLUID_COUPLING * (state.dialVelocity - state.needleVelocity);
    state.needleVelocity += acceleration * dt;
    state.needle += state.needleVelocity * dt;
  }

  const settled =
    !state.dragging &&
    Math.abs(state.dialVelocity) < 1 &&
    Math.abs(state.needle) < 0.05 &&
    Math.abs(state.needleVelocity) < 0.5;
  if (settled) {
    state.dialVelocity = 0;
    state.needle = 0;
    state.needleVelocity = 0;
  }
  return settled;
}

/**
 * A compass you can turn. Drag the dial (or use the arrow keys) and it spins on with momentum;
 * the needle always finds north again. Frames are written straight to the SVG, so turning it
 * never re-renders the map.
 */
export function Compass({ x, y }: { x: number; y: number }) {
  const dialRef = React.useRef<SVGGElement>(null);
  const needleRef = React.useRef<SVGGElement>(null);
  const readoutRef = React.useRef<SVGTextElement>(null);
  const hitRef = React.useRef<SVGCircleElement>(null);
  const [bearing, setBearing] = React.useState(0);
  const [dragging, setDragging] = React.useState(false);

  const sim = React.useRef({
    dial: 0,
    dialVelocity: 0,
    needle: 0,
    needleVelocity: 0,
    dragging: false,
    lastPointer: 0,
    center: { x: 0, y: 0 },
    previousDial: 0,
    frame: 0,
    lastTime: 0,
  });

  const paint = React.useCallback(() => {
    const state = sim.current;
    dialRef.current?.setAttribute("transform", `rotate(${state.dial.toFixed(2)})`);
    needleRef.current?.setAttribute("transform", `rotate(${state.needle.toFixed(2)})`);
    if (readoutRef.current) readoutRef.current.textContent = `${String(bearingOf(state.dial)).padStart(3, "0")}°`;
  }, []);

  const run = React.useCallback(() => {
    const state = sim.current;
    if (state.frame) return;
    state.lastTime = performance.now();
    state.previousDial = state.dial;
    const tick = (time: number) => {
      const dt = Math.min((time - state.lastTime) / 1000 || 0, MAX_STEP_SECONDS);
      state.lastTime = time;
      const settled = advance(state, dt, prefersReducedMotion());
      paint();
      if (settled) {
        state.frame = 0;
        setBearing(bearingOf(state.dial));
        return;
      }
      state.frame = requestAnimationFrame(tick);
    };
    state.frame = requestAnimationFrame(tick);
  }, [paint]);

  React.useEffect(() => () => cancelAnimationFrame(sim.current.frame), []);

  function onPointerDown(event: React.PointerEvent<SVGGElement>) {
    if (event.button !== 0 || !hitRef.current) return;
    const box = hitRef.current.getBoundingClientRect();
    const state = sim.current;
    state.center = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    state.lastPointer = pointerAngle(event, state.center);
    state.dragging = true;
    // Grabbing the dial stops a spin, the way a hand would.
    state.dialVelocity = 0;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
    run();
  }

  function onPointerMove(event: React.PointerEvent<SVGGElement>) {
    const state = sim.current;
    if (!state.dragging) return;
    const angle = pointerAngle(event, state.center);
    state.dial += shortestTurn(state.lastPointer, angle);
    state.lastPointer = angle;
  }

  function endDrag(event: React.PointerEvent<SVGGElement>) {
    const state = sim.current;
    if (!state.dragging) return;
    state.dragging = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    setDragging(false);
    run();
  }

  /** Turns the dial by a fixed amount and gives the needle a matching nudge. */
  function turnBy(degrees: number) {
    const state = sim.current;
    state.dial += degrees;
    state.needleVelocity += Math.sign(degrees) * KEY_NUDGE;
    paint();
    setBearing(bearingOf(state.dial));
    run();
  }

  function resetToNorth() {
    turnBy(shortestTurn(sim.current.dial, 0) || 0);
  }

  function onKeyDown(event: React.KeyboardEvent<SVGGElement>) {
    const keys: Record<string, () => void> = {
      ArrowRight: () => turnBy(-KEY_STEP_DEG),
      ArrowUp: () => turnBy(-KEY_STEP_DEG),
      ArrowLeft: () => turnBy(KEY_STEP_DEG),
      ArrowDown: () => turnBy(KEY_STEP_DEG),
      Home: resetToNorth,
    };
    const action = keys[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  }

  return (
    <g transform={`translate(${x} ${y})`}>
      {/* The fixed index mark the bearing is read against. */}
      <path d={`M0 ${-RADIUS - 2} L-3.5 ${-RADIUS - 8} L3.5 ${-RADIUS - 8} Z`} className="fill-fg-2" aria-hidden />

      <g
        role="slider"
        tabIndex={0}
        aria-label="Compass. Drag or use the arrow keys to turn the dial; Home points it north."
        aria-valuemin={0}
        aria-valuemax={359}
        aria-valuenow={bearing}
        aria-valuetext={`Bearing ${bearing} degrees`}
        className={cn("group/compass outline-none touch-none", dragging ? "cursor-grabbing" : "cursor-grab")}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={resetToNorth}
        onKeyDown={onKeyDown}
      >
        <circle
          r={RADIUS + 4}
          fill="none"
          className="stroke-accent opacity-0 transition-opacity duration-quick group-focus-visible/compass:opacity-100"
          strokeWidth={1.5}
        />
        <circle
          ref={hitRef}
          r={RADIUS}
          className="fill-bg stroke-line-strong transition-[stroke] duration-quick group-hover/compass:stroke-fg-3"
          strokeWidth={1}
        />

        <g ref={dialRef}>
          <circle r={RADIUS - 8} fill="none" className="stroke-line" strokeWidth={0.75} />
          {TICKS.map((angle) => {
            const cardinal = angle % 90 === 0;
            const outer = polar(RADIUS - 1.5, angle);
            const inner = polar(RADIUS - (cardinal ? 7 : 4.5), angle);
            return (
              <line
                key={angle}
                x1={outer.x}
                y1={outer.y}
                x2={inner.x}
                y2={inner.y}
                className={cardinal ? "stroke-fg-2" : "stroke-fg-3"}
                strokeWidth={cardinal ? 1.25 : 0.75}
                strokeLinecap="round"
              />
            );
          })}
          {LABELS.map(({ label, angle }) => {
            const point = polar(RADIUS - 15, angle);
            return (
              <text
                key={label}
                x={point.x}
                y={point.y}
                transform={`rotate(${angle} ${point.x} ${point.y})`}
                textAnchor="middle"
                dominantBaseline="central"
                className={cn("select-none text-[8px] font-semibold", label === "N" ? "fill-accent-text" : "fill-fg-3")}
              >
                {label}
              </text>
            );
          })}
        </g>

        {/* The needle stays in the map's frame: north half in the accent, south half muted. */}
        <g ref={needleRef} className="pointer-events-none">
          <path d="M0 -10 L2.75 0 L-2.75 0 Z" className="fill-accent" />
          <path d="M0 10 L2.75 0 L-2.75 0 Z" className="fill-fg-3" />
        </g>
        <circle r={1.4} className="pointer-events-none fill-bg stroke-fg-2" strokeWidth={0.5} />
      </g>

      <text
        ref={readoutRef}
        y={RADIUS + 13}
        textAnchor="middle"
        className="pointer-events-none select-none fill-fg-3 font-mono text-[8px] tabular"
        aria-hidden
      >
        000°
      </text>
    </g>
  );
}
