import { PLAN_RULES_BY_SHIFT, type PlanShift } from "@/lib/config";
import type { PlanRules } from "@/lib/engine";
import { SettingsSection } from "./section";

const MINUTES_PER_HOUR = 60;

const SHIFTS: { id: PlanShift; name: string }[] = [
  { id: "MORNING", name: "Morning" },
  { id: "FULL_DAY", name: "Full day" },
];

const Mono = ({ children }: { children: React.ReactNode }) => <span className="font-mono tabular">{children}</span>;

const ROWS: { label: string; meaning: string; value: (rules: PlanRules) => React.ReactNode }[] = [
  {
    label: "Leaves the office",
    meaning: "The first drive starts then.",
    value: (rules) => <Mono>{rules.shiftStart}</Mono>,
  },
  {
    label: "Back by",
    meaning: "The drive home is included.",
    value: (rules) => <Mono>{rules.shiftEnd}</Mono>,
  },
  {
    label: "Stops a day",
    meaning: "Fewer when the drives are long.",
    value: (rules) => (
      <>
        up to <Mono>{rules.maxStopsPerDay}</Mono>
      </>
    ),
  },
  {
    label: "Each visit",
    meaning: "It has to end before the lead closes.",
    value: (rules) => (
      <>
        <Mono>{rules.visitMinutes}</Mono> min
      </>
    ),
  },
  {
    label: "Travel pace",
    meaning: "Used to time every drive.",
    value: (rules) => (
      <>
        <Mono>{MINUTES_PER_HOUR / rules.minutesPerKm}</Mono> km/h
      </>
    ),
  },
];

/** The two shift presets side by side. */
export function RulesSection() {
  return (
    <SettingsSection
      title="Working rules"
      description="You pick one of these two shifts when you make a plan, and every route in it keeps to that shift."
    >
      <table className="w-full border-collapse text-left text-body">
        <thead>
          <tr className="text-small text-fg-3">
            <th scope="col" className="pb-2 font-normal">
              <span className="sr-only">Rule</span>
            </th>
            {SHIFTS.map((shift) => (
              <th key={shift.id} scope="col" className="w-24 pb-2 pl-3 text-right font-medium text-fg sm:w-32">
                {shift.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => (
            <tr key={row.label} className="border-t border-line align-top">
              <th scope="row" className="py-3 font-normal text-fg">
                {row.label}
                <span className="block text-small text-fg-3">{row.meaning}</span>
              </th>
              {SHIFTS.map((shift) => (
                <td key={shift.id} className="py-3 pl-3 text-right whitespace-nowrap text-fg">
                  {row.value(PLAN_RULES_BY_SHIFT[shift.id])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="max-w-prose text-body text-fg-2">
        Plans run Monday to Friday. When a rep would arrive before a lead opens, the wait is counted in the day.
      </p>
    </SettingsSection>
  );
}
