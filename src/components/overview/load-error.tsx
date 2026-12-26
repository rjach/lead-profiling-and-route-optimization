"use client";

import { catchError, type ErrorInfo } from "next/error";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

interface LoadErrorProps {
  /** What did not load, to finish "We could not load ...": "the team". */
  what: string;
}

function LoadErrorFallback({ what }: LoadErrorProps, { retry }: ErrorInfo) {
  return (
    <div role="alert">
      <EmptyState
        className="pt-10"
        title={`We could not load ${what}`}
        description="The database did not answer. Nothing was changed. Check your connection and try again."
        action={<Button onClick={() => retry()}>Try again</Button>}
      />
    </div>
  );
}

/** Error boundary for one part of a screen: says what is missing and offers a retry. */
export const LoadErrorBoundary = catchError<LoadErrorProps>(LoadErrorFallback);
