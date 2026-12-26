import type { Metadata } from "next";
import Link from "next/link";
import { PageContent, PageHeader } from "@/components/shell/page-header";
import { RepsSketch } from "@/components/shell/empty-visuals";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Reps" };

export default function RepsPage() {
  return (
    <>
      <PageHeader title="Reps" />
      <PageContent>
        <EmptyState
          className="pt-10 md:pt-16"
          visual={<RepsSketch />}
          title="No reps yet"
          description="Add the people who make the visits. Each rep gets a colour, and that colour marks their stops on the map and their days on the calendar."
          action={
            <Button variant="primary" nativeButton={false} render={<Link href="/reps?new=1" />}>
              Add rep
            </Button>
          }
        />
      </PageContent>
    </>
  );
}
