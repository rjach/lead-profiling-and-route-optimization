import type { Metadata } from "next";
import { LandingHeader } from "@/components/landing/landing-header";
import {
  ExampleDay,
  FinalCall,
  Hero,
  HowItPlans,
  InTheField,
  LandingFooter,
  OnYourPhone,
  Rules,
  Scoring,
} from "@/components/landing/landing-sections";
import { buildSampleDay } from "@/components/landing/sample-day";

export const metadata: Metadata = {
  title: { absolute: "Rounds · Field sales routes from one office" },
  description:
    "Rounds finds businesses near your office, scores them, and gives each rep an ordered day of visits that fits the shift and opening hours.",
};

/**
 * The signed-out front door. The proxy serves it at "/" to anyone without a session; signed-in
 * people get the app there instead. Static: the sample day is worked out at build time.
 */
export default function WelcomePage() {
  const day = buildSampleDay();
  // The first high-priority stop, so the scoring slip shows a full breakdown.
  const scored = day.stops.find((stop) => stop.band === "HIGH") ?? day.stops[0];
  return (
    <div className="min-h-dvh bg-bg">
      <a
        href="#content"
        className="focus-ring sr-only z-50 rounded-control bg-pop px-3 py-2 text-body font-medium text-fg shadow-pop focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <LandingHeader />
      <main id="content">
        <Hero day={day} />
        <ExampleDay day={day} />
        <HowItPlans />
        <Scoring stop={scored} />
        <Rules />
        <InTheField day={day} />
        <OnYourPhone />
        <FinalCall />
      </main>
      <LandingFooter />
    </div>
  );
}
