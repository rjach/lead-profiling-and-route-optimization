"use client";

import * as React from "react";
import Link from "next/link";
import { PageContent, PageHeader } from "@/components/shell";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function ItineraryError({ error, retry }: { error: unknown; retry: () => void }) {
  React.useEffect(() => {
    console.error("The itinerary could not be shown:", error);
  }, [error]);

  return (
    <>
      <PageHeader title="Itinerary" />
      <PageContent>
        <EmptyState
          className="pt-10 md:pt-16"
          title="We could not load this route"
          description="Check your connection and try again. Visits you already recorded are safe."
          action={
            <Button variant="primary" size="lg" onClick={retry}>
              Try again
            </Button>
          }
          secondaryAction={
            <Button variant="ghost" size="lg" nativeButton={false} render={<Link href="/plans" />}>
              Go to plans
            </Button>
          }
        />
      </PageContent>
    </>
  );
}
