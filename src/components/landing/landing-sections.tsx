import { BellRing, KeyRound, Route } from "lucide-react";
import { InstallGuide } from "@/components/pwa/install-guide";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/components/ui/cn";
import { FULL_DAY_PLAN_RULES, MORNING_PLAN_RULES } from "@/lib/config";
import { DayTimeline } from "./day-timeline";
import { FieldPreview } from "./field-preview";
import { RouteMap } from "./route-map";
import type { SampleDay, SampleStop } from "./sample-day";
import { SignInLink } from "./sign-in-link";

/** Page width and gutters, shared by every section. */
export const container = "mx-auto w-full max-w-[1200px] px-5 sm:px-8";

function SectionHeading({ id, kicker, title, children }: { id: string; kicker: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex max-w-[640px] flex-col gap-4">
      <p className="text-small font-medium text-accent-text">{kicker}</p>
      <h2 id={id} className="text-section font-semibold text-fg">
        {title}
      </h2>
      {children ? <div className="text-lede text-fg-2">{children}</div> : null}
    </div>
  );
}

export function Hero({ day }: { day: SampleDay }) {
  return (
    <section id="top" aria-labelledby="hero-title" className={cn(container, "pt-10 pb-20 sm:pt-16 lg:pb-28")}>
      <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16">
        <div className="rise-in flex flex-col gap-7">
          <p className="text-small font-medium text-fg-2">Field sales planning for one office</p>
          <h1 id="hero-title" className="text-hero font-semibold text-fg">
            Every rep&rsquo;s day, routed before they leave the office.
          </h1>
          <p className="max-w-[46ch] text-lede text-fg-2">
            Rounds finds the businesses worth visiting within {day.radiusKm} km of your office, shares them out between
            your reps, and orders each day so every visit fits the shift and the shop&rsquo;s opening hours.
          </p>
          <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-3">
              <SignInLink />
              <a
                href="#day"
                className="focus-ring inline-flex h-10 items-center rounded-control px-4 text-body max-sm:-ml-4 font-medium text-fg-2 transition-colors duration-quick hover:bg-hover hover:text-fg"
              >
                See an example day
              </a>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <RouteMap day={day} className="mx-auto w-full max-w-[560px]" />
          <p className="mx-auto w-full max-w-[560px] text-center text-small text-fg-3">
            An example {day.dateLabel} morning: {day.totals.visits} visits, {day.totals.km} km, back at{" "}
            <span className="font-mono tabular">{day.totals.returnTime}</span>. Point at a stop to see it.
          </p>
        </div>
      </div>
    </section>
  );
}

export function ExampleDay({ day }: { day: SampleDay }) {
  const waited = day.stops.find((stop) => stop.waitMinutes > 0);
  return (
    <section aria-labelledby="day" className="bg-bg-subtle py-20 sm:py-28">
      <div className={cn(container, "flex flex-col gap-12")}>
        <SectionHeading id="day" kicker="One morning, timed" title="Every minute accounted for, before anyone drives.">
          <p>
            The route on the map, as the planner timed it: {day.visitMinutes} minutes per visit, {day.minutesPerKm}{" "}
            minutes per km
            {waited ? (
              <>
                , and a {waited.waitMinutes} minute wait because the {waited.trade.toLowerCase()} opens at{" "}
                <span className="font-mono tabular">{waited.start}</span>
              </>
            ) : null}
            . These numbers come from the same code that plans your team&rsquo;s week.
          </p>
        </SectionHeading>
        <DayTimeline day={day} />
        <p className="text-body text-fg-2">
          <span className="font-mono tabular text-fg">{day.totals.visits}</span> visits,{" "}
          <span className="font-mono tabular text-fg">{day.totals.points}</span> points,{" "}
          <span className="font-mono tabular text-fg">{day.totals.km}</span> km,{" "}
          <span className="font-mono tabular text-fg">{day.totals.driveMinutes}</span> minutes driving and{" "}
          <span className="font-mono tabular text-fg">{day.totals.waitMinutes}</span> waiting. The shift ends at{" "}
          <span className="font-mono tabular text-fg">{day.shiftEnd}</span>; the rep is back with{" "}
          {minutesBetween(day.totals.returnTime, day.shiftEnd)} minutes to spare.
        </p>
      </div>
    </section>
  );
}

function minutesBetween(from: string, to: string): number {
  const toMinutes = (clock: string) => {
    const [hours, minutes] = clock.split(":").map(Number);
    return hours * 60 + minutes;
  };
  return toMinutes(to) - toMinutes(from);
}

const STEPS = [
  {
    title: "Find",
    body: "Searches Google Places around the office and keeps businesses that are operating, within the radius and not couriers.",
    detail: "Stored places are reused first",
  },
  {
    title: "Score",
    body: "Gives every business 0 to 10 points from what it sells, how many reviews it has and whether it lists a phone.",
    detail: "Low scorers stay in the lead book",
  },
  {
    title: "Plan",
    body: "Splits the area between reps, places the hardest visits first, then rearranges the week for more points and less driving.",
    detail: "Up to 6,000 improvement rounds",
  },
  {
    title: "Visit",
    body: "Each rep opens their day in order, calls or gets directions, and marks every stop as it happens.",
    detail: "Visited, Skipped or Not interested",
  },
  {
    title: "Re-plan",
    body: "When the week slips, rebuild the days that are left. Past days and days already started stay exactly as they are.",
    detail: "Skipped businesses get another slot",
  },
];

export function HowItPlans() {
  return (
    <section aria-labelledby="how" className="py-20 sm:py-28">
      <div className={cn(container, "flex flex-col gap-14")}>
        <SectionHeading id="how" kicker="How it plans" title="From a circle on the map to tomorrow’s list.">
          <p>Five steps, one loop. The last one feeds back into the first whenever the week changes.</p>
        </SectionHeading>
        <ol className="relative grid gap-10 md:grid-cols-5 md:gap-6">
          {/* The route line the steps sit on: vertical on phones, across on wider screens. */}
          <span aria-hidden className="absolute top-1.5 bottom-1.5 left-[5px] w-px bg-line-strong md:top-[5px] md:right-0 md:bottom-auto md:left-0 md:h-px md:w-auto" />
          {STEPS.map((step, index) => (
            <li key={step.title} className="relative flex flex-col gap-3 pl-8 md:pl-0 md:pt-8">
              <span
                aria-hidden
                className={cn(
                  "absolute top-0 left-0 size-[11px] rounded-full ring-4 ring-bg",
                  index === 0 || index === STEPS.length - 1 ? "bg-accent" : "border-[1.5px] border-accent bg-bg",
                )}
              />
              <h3 className="text-title font-semibold text-fg">{step.title}</h3>
              <p className="text-body text-fg-2">{step.body}</p>
              <p className="text-small text-fg-3">{step.detail}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

const SCORE_MAX = 10;
const BANDS = [
  { band: "LOW" as const, from: 0, to: 2, label: "Low", note: "Kept, not routed" },
  { band: "MEDIUM" as const, from: 3, to: 5, label: "Medium", note: "Routed" },
  { band: "HIGH" as const, from: 6, to: 10, label: "High", note: "Routed first" },
];

export function Scoring({ stop }: { stop: SampleStop }) {
  const lines = [
    { label: "Product fit", reason: stop.reasons.find((reason) => reason.startsWith("Sells")), points: stop.parts.productFit, max: 6 },
    { label: "Demand", reason: stop.reasons.find((reason) => reason.includes("review")), points: stop.parts.demand, max: 3 },
    { label: "Contact", reason: stop.reasons.find((reason) => reason.includes("Phone")), points: stop.parts.contact, max: 1 },
  ];
  return (
    <section aria-labelledby="scoring" className="bg-bg-subtle py-20 sm:py-28">
      <div className={cn(container, "grid items-start gap-14 lg:grid-cols-2 lg:gap-20")}>
        <div className="flex flex-col gap-10">
          <SectionHeading id="scoring" kicker="Scoring" title="Points you can read, not a prediction.">
            <p>
              A packaging or cleaning match is worth 3 points each, reviews up to 3, a listed phone 1. A rating under 3.5
              takes a review point away. That is the whole rule.
            </p>
          </SectionHeading>
          <div className="flex flex-col gap-3" role="img" aria-label="Score bands: 0 to 2 low, 3 to 5 medium, 6 to 10 high">
            <div className="grid grid-cols-11 gap-1">
              {Array.from({ length: SCORE_MAX + 1 }, (_, points) => {
                const band = BANDS.find((entry) => points >= entry.from && points <= entry.to)!;
                return (
                  <span
                    key={points}
                    className={cn(
                      "grid h-9 place-items-center rounded-inner font-mono text-caption tabular",
                      band.band === "HIGH" && "bg-accent text-accent-fg",
                      band.band === "MEDIUM" && "bg-accent-subtle text-accent-text",
                      band.band === "LOW" && "bg-fill text-fg-3",
                      points === stop.points && "ring-2 ring-fg ring-offset-2 ring-offset-bg-subtle",
                    )}
                  >
                    {points}
                  </span>
                );
              })}
            </div>
            <div className="grid grid-cols-11 gap-1 text-small">
              {BANDS.map((band) => (
                <p key={band.band} style={{ gridColumn: `span ${band.to - band.from + 1}` }} className="flex flex-col">
                  <span className="font-medium text-fg">{band.label}</span>
                  <span className="text-fg-3">{band.note}</span>
                </p>
              ))}
            </div>
          </div>
        </div>

        <figure className="rounded-card bg-surface p-6 shadow-pop sm:p-8">
          <figcaption className="flex items-start justify-between gap-4">
            <div>
              <p className="text-caption text-fg-3">Stop {stop.order} on the example morning</p>
              <p className="mt-1 text-heading font-semibold text-fg">{stop.trade}</p>
            </div>
            <Badge variant="band" band={stop.band} />
          </figcaption>
          <table className="mt-8 w-full border-collapse text-left">
            <caption className="sr-only">How {stop.trade} scores</caption>
            <tbody>
              {lines.map((line) => (
                <tr key={line.label} className="border-b border-line">
                  <th scope="row" className="py-3.5 pr-4 align-top font-normal">
                    <span className="block text-body font-medium text-fg">{line.label}</span>
                    <span className="block text-small text-fg-3">{line.reason ?? "Nothing found"}</span>
                  </th>
                  <td className="py-3.5 text-right align-top font-mono text-body tabular whitespace-nowrap">
                    <span className="text-fg">+{line.points}</span>
                    <span className="text-fg-3"> / {line.max}</span>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" className="pt-5 text-left text-body font-semibold text-fg">
                  Score
                </th>
                <td className="pt-5 text-right font-mono text-heading font-semibold tabular text-fg">
                  {stop.points}
                  <span className="text-body font-normal text-fg-3"> / {SCORE_MAX}</span>
                </td>
              </tr>
            </tfoot>
          </table>
          <p className="mt-6 text-small text-fg-3">
            Search matches and reviews are clues from Google, not proof of stock or sales. Every lead shows its reasons, so a
            manager can disagree with one.
          </p>
        </figure>
      </div>
    </section>
  );
}

export function Rules() {
  const morning = MORNING_PLAN_RULES;
  const fullDay = FULL_DAY_PLAN_RULES;
  const rules = [
    { rule: "Morning round", value: `${morning.shiftStart} to ${morning.shiftEnd}, up to ${morning.maxStopsPerDay} visits` },
    { rule: "Full day", value: `${fullDay.shiftStart} to ${fullDay.shiftEnd}, up to ${fullDay.maxStopsPerDay} visits` },
    { rule: "Each visit", value: `${morning.visitMinutes} minutes` },
    { rule: "Driving", value: `${morning.minutesPerKm} minutes per km, east to west plus north to south` },
    { rule: "Shop not open yet", value: "The rep waits until it opens" },
    { rule: "Visit would end after closing", value: "Not placed there; tried on another day" },
    { rule: "Every route", value: "Starts and ends at the office, inside the shift" },
  ];
  const limits = [
    "Travel times are estimates. Traffic, one-way streets and lunch are not modelled.",
    "Working days are Monday to Friday. Public holidays are not on the calendar.",
    "Businesses with no listed hours are assumed open. Confirm before the trip.",
    "The plan is a strong search, not a proof that no better week exists.",
  ];
  return (
    <section aria-labelledby="rules" className="py-20 sm:py-28">
      <div className={cn(container, "grid items-start gap-14 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-20")}>
        <div className="flex flex-col gap-10">
          <SectionHeading id="rules" kicker="The rules" title="A day only counts if it fits.">
            <p>The planner rejects any arrangement that breaks one of these, so the list a rep gets is one they can finish.</p>
          </SectionHeading>
          <dl className="flex flex-col">
            {rules.map((entry) => (
              <div key={entry.rule} className="grid gap-1 border-t border-line py-3.5 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-6">
                <dt className="text-body font-medium text-fg">{entry.rule}</dt>
                <dd className="text-body text-fg-2">{entry.value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <aside aria-labelledby="limits" className="rounded-card bg-bg-subtle p-6 sm:p-8 lg:mt-36">
          <h3 id="limits" className="text-title font-semibold text-fg">
            Said plainly
          </h3>
          <p className="mt-2 text-body text-fg-2">What Rounds does not do yet, so nobody finds out on the road.</p>
          <ul className="mt-6 flex flex-col gap-4">
            {limits.map((limit) => (
              <li key={limit} className="flex gap-3 text-body text-fg-2">
                <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-fg-3" />
                {limit}
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </section>
  );
}

export function InTheField({ day }: { day: SampleDay }) {
  return (
    <section aria-labelledby="field" className="overflow-hidden bg-bg-subtle py-20 sm:py-28">
      <div className={cn(container, "grid items-center gap-14 lg:grid-cols-2 lg:gap-20")}>
        <div className="flex flex-col gap-8">
          <SectionHeading id="field" kicker="In the field" title="The rep sees one thing: the next stop.">
            <p>
              On the phone, the day is a list in visiting order with a call button and directions. Each stop gets an
              outcome and an optional note, saved as it happens.
            </p>
          </SectionHeading>
          <div className="flex flex-col gap-3 text-body text-fg-2">
            <p>
              <span className="font-medium text-fg">Try it.</span> Mark the stops on the phone. Nothing is saved here.
            </p>
            <p>
              Back at the office, <span className="font-medium text-fg">Re-plan remaining days</span> rebuilds today and the
              rest of the plan around what happened, and shows which visits moved.
            </p>
          </div>
        </div>
        <FieldPreview stops={day.stops} returnTime={day.totals.returnTime} />
      </div>
    </section>
  );
}

const PHONE_FACTS = [
  {
    icon: KeyRound,
    title: "One login from your admin",
    text: "Reps do not sign up. The admin gives each rep an email and password from the Reps screen.",
  },
  {
    icon: Route,
    title: "Only their own route",
    text: "A rep sees their days, stops and follow-ups, and marks each visit. Leads and plans stay with the admin.",
  },
  {
    icon: BellRing,
    title: "A notification when it changes",
    text: "A new plan, a re-plan or a booked follow-up arrives on the lock screen, even with the app closed.",
  },
] as const;

export function OnYourPhone() {
  return (
    <section aria-labelledby="phone" className="py-20 sm:py-28">
      <div className={cn(container, "grid items-start gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:gap-20")}>
        <div className="flex flex-col gap-10">
          <SectionHeading id="phone" kicker="On your phone" title="No app store. Add Rounds to the home screen.">
            <p>
              Rounds runs in the phone&rsquo;s browser and installs from there in a few taps. It opens full screen from its
              own icon, like any other app, and nothing needs updating.
            </p>
          </SectionHeading>
          <ul className="flex flex-col gap-6">
            {PHONE_FACTS.map((fact) => (
              <li key={fact.title} className="flex items-start gap-3.5">
                <fact.icon aria-hidden strokeWidth={1.5} className="mt-0.5 size-5 shrink-0 text-accent-text" />
                <div className="flex flex-col gap-1">
                  <h3 className="text-body font-medium text-fg">{fact.title}</h3>
                  <p className="max-w-[48ch] text-body text-fg-2">{fact.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-card bg-bg-subtle p-5 sm:p-7">
          <h3 className="mb-5 text-title font-semibold text-fg">Install it in under a minute</h3>
          <InstallGuide />
        </div>
      </div>
    </section>
  );
}

export function FinalCall() {
  return (
    <section aria-labelledby="start" className="bg-bg-subtle py-24 sm:py-32">
      <div className={cn(container, "flex flex-col items-start gap-8 md:items-center md:text-center")}>
        <h2 id="start" className="max-w-[18ch] text-section font-semibold text-fg">
          Give every rep a route before Monday.
        </h2>
        <p className="max-w-[52ch] text-lede text-fg-2">
          Admins sign in with their work email and password. Reps sign in with the login their admin gave them, on the
          phone they carry.
        </p>
        <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-3">
          <SignInLink />
          <a
            href="/signup"
            className="focus-ring inline-flex h-10 items-center rounded-control px-4 text-body max-sm:-ml-4 font-medium text-fg-2 transition-colors duration-quick hover:bg-hover hover:text-fg"
          >
            Create an account
          </a>
        </div>
      </div>
    </section>
  );
}

export function LandingFooter() {
  return (
    <footer className="border-t border-line">
      <div className={cn(container, "flex flex-col gap-2 py-8 text-small text-fg-3 sm:flex-row sm:items-center sm:justify-between")}>
        <p>Every team plans from its own office.</p>
        <p>Business details from Google Places. Road paths from OSRM.</p>
      </div>
    </footer>
  );
}
