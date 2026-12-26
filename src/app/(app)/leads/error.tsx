"use client";

import * as React from "react";
import { PageContent, PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function LeadsError({ error, retry }: { error: unknown; retry: () => void }) {
  const [isRetrying, startRetry] = React.useTransition();
  React.useEffect(() => {
    console.error("The leads page did not load:", error);
  }, [error]);
  return (
    <>
      <PageHeader title="Leads" />
      <PageContent>
        <EmptyState
          role="alert"
          className="pt-10 md:pt-16"
          title="Your leads did not load"
          description="Rounds could not read the lead list. Nothing is lost. Check your connection, then try again."
          action={
            <Button variant="primary" loading={isRetrying} onClick={() => startRetry(() => retry())}>
              Try again
            </Button>
          }
        />
      </PageContent>
    </>
  );
}
