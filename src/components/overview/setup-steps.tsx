import Link from "next/link";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import type { OverviewView } from "@/server/types";
import { countOf } from "./format";

interface SetupStep {
  title: string;
  detail: string;
  done: boolean;
  action: { label: string; href: string };
}

function officeStep({ office }: OverviewView): SetupStep {
  return {
    title: office ? "Your office is set" : "Set your office",
    detail: office
      ? office.name
      : "Routes start and end here, and leads are searched for around it. Paste its pin or use where you are.",
    done: office !== null,
    action: { label: "Set office", href: "/settings?section=office" },
  };
}

function leadStep({ leads }: OverviewView): SetupStep {
  const done = leads.total > 0;
  return {
    title: done ? "Leads are loaded" : "Find leads",
    detail: done
      ? `${countOf(leads.total, "business", "businesses")} around your office, ${leads.high} rated high.`
      : "Search Google for businesses around your office that buy packaging or cleaning supplies. They are your team's own.",
    done,
    action: { label: "Find leads", href: "/leads?find=1" },
  };
}

function repStep({ repCount, activeRepCount }: OverviewView): SetupStep {
  const everyoneIsOff = repCount > 0 && activeRepCount === 0;
  if (everyoneIsOff) {
    return {
      title: "Switch a rep on",
      detail: "Every rep is inactive, and a plan needs at least one who is active.",
      done: false,
      action: { label: "Open reps", href: "/reps" },
    };
  }
  const done = repCount > 0;
  return {
    title: done ? "Reps are on the team" : "Add your reps",
    detail: done
      ? `${countOf(activeRepCount, "rep")} ready to be planned.`
      : "Make each rep an email and password, then send it to them. They sign in and see their routes.",
    done,
    action: { label: "Add reps", href: "/reps?new=1" },
  };
}

function planStep({ plan }: OverviewView): SetupStep {
  return {
    title: plan ? "A plan is built" : "Build a plan",
    detail: plan ? plan.name : "Pick a week or a month. Rounds chooses the leads, the days and the order of each route.",
    done: plan !== null,
    action: { label: "New plan", href: "/plans?new=1" },
  };
}

/** What is left before the first round, in the order it has to happen. The primary button is on the next step. */
export function SetupSteps({ overview }: { overview: OverviewView }) {
  const steps = [officeStep(overview), leadStep(overview), repStep(overview), planStep(overview)];
  const nextIndex = steps.findIndex((step) => !step.done);
  const left = steps.filter((step) => !step.done).length;
  return (
    <div className="flex max-w-xl flex-col gap-8 pt-4 md:pt-8">
      <h2 className="text-heading font-semibold text-fg sm:text-display">
        {left === 1 ? "One step left" : `${left} steps left`} before the first round.
      </h2>
      <ol className="flex flex-col">
        {steps.map((step, index) => {
          const isNext = index === nextIndex;
          return (
            <li key={step.title} aria-current={isNext ? "step" : undefined} className="relative flex gap-4 pb-8 last:pb-0">
              {index < steps.length - 1 ? (
                <span aria-hidden className="absolute top-7 bottom-1 left-[11.5px] w-px bg-line-strong" />
              ) : null}
              <span
                aria-hidden
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-caption",
                  step.done && "bg-accent text-accent-fg",
                  !step.done && (isNext ? "border-2 border-accent text-accent-text" : "border border-line-strong text-fg-3"),
                )}
              >
                {step.done ? <Check className="size-3.5 stroke-2!" /> : index + 1}
              </span>
              <div className="flex min-w-0 flex-1 flex-col items-start gap-3 pt-0.5">
                <div className="flex flex-col gap-0.5">
                  <h3 className={cn("text-body font-medium", step.done || isNext ? "text-fg" : "text-fg-2")}>
                    {step.title}
                    {step.done ? <span className="sr-only">, done</span> : null}
                  </h3>
                  <p className={cn("text-body", isNext ? "text-fg-2" : "text-fg-3")}>{step.detail}</p>
                </div>
                {isNext ? (
                  <Button variant="primary" nativeButton={false} render={<Link href={step.action.href} />}>
                    {step.action.label}
                  </Button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
