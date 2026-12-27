import Link from "next/link";
import { Suspense } from "react";

import { RouteMap } from "@/components/landing/route-map";
import { buildSampleDay } from "@/components/landing/sample-day";
import { RoundsLogo } from "@/components/shell/logo";

import { AuthForm } from "./auth-form";

interface AuthLayoutProps {
  mode: "signin" | "signup";
  title: string;
  lede: string;
}

/**
 * The sign-in and sign-up screen: the form on the left, and on wide screens the example day's
 * route on a quieter background, so the page shows what the account is for.
 */
export function AuthLayout({ mode, title, lede }: AuthLayoutProps) {
  const day = buildSampleDay();
  return (
    <div className="grid min-h-dvh bg-bg lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <Link href="/" aria-label="Rounds, home" className="focus-ring self-start rounded-control">
          <RoundsLogo />
        </Link>
        <main className="flex flex-1 items-center py-12">
          <div className="mx-auto flex w-full max-w-[380px] flex-col gap-8">
            <div className="flex flex-col gap-2">
              <h1 className="text-display font-semibold text-fg">{title}</h1>
              <p className="text-body text-fg-2">{lede}</p>
            </div>
            {/* The form reads ?next and ?expired, which wait for the request. */}
            <Suspense fallback={<div className="h-[320px]" aria-hidden />}>
              <AuthForm mode={mode} />
            </Suspense>
          </div>
        </main>
      </div>
      <aside aria-label="Example day" className="hidden flex-col justify-center gap-4 bg-bg-subtle px-10 py-12 lg:flex">
        <RouteMap day={day} className="mx-auto w-full max-w-[520px]" />
        <p className="mx-auto max-w-[44ch] text-center text-small text-fg-3">
          An example {day.dateLabel} morning: {day.totals.visits} visits, {day.totals.km} km, back at{" "}
          <span className="font-mono tabular">{day.totals.returnTime}</span>.
        </p>
      </aside>
    </div>
  );
}
