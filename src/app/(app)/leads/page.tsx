import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { LeadsScreen } from "@/components/leads/leads-screen";
import { LeadsSkeleton } from "@/components/leads/leads-skeleton";
import { MAX_LEADS_PER_REQUEST } from "@/lib/leads/find-more-leads";
import { getLeadSearchStatus, listLeads } from "@/server/leads";

export const metadata: Metadata = { title: "Leads" };

type SearchParams = PageProps<"/leads">["searchParams"];

const FOREVER = new Promise<never>(() => {});

/** In development `?state=loading|empty|error` shows a state that real data would not reach. */
async function readPreviewState(searchParams: SearchParams) {
  if (process.env.NODE_ENV === "production") return null;
  return (await searchParams).state ?? null;
}

async function LeadBook({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const preview = await readPreviewState(searchParams);
  if (preview === "loading") await FOREVER;
  if (preview === "error") throw new Error("Previewing the error state of the leads page");

  const [leads, searchStatus] = await Promise.all([
    preview === "empty" ? [] : listLeads(),
    // The list is still worth showing when only the search status fails.
    getLeadSearchStatus().catch(() => null),
  ]);
  return (
    <LeadsScreen
      leads={leads}
      searchStatus={searchStatus}
      maxPerRequest={MAX_LEADS_PER_REQUEST}
      now={new Date().toISOString()}
    />
  );
}

export default function LeadsPage({ searchParams }: PageProps<"/leads">) {
  return (
    <Suspense fallback={<LeadsSkeleton />}>
      <LeadBook searchParams={searchParams} />
    </Suspense>
  );
}
