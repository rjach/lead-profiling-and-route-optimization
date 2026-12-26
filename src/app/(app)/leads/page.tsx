import type { Metadata } from "next";
import Link from "next/link";
import { PageContent, PageHeader } from "@/components/shell/page-header";
import { RadiusSketch } from "@/components/shell/empty-visuals";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Leads" };

export default function LeadsPage() {
  return (
    <>
      <PageHeader title="Leads" />
      <PageContent>
        <EmptyState
          className="pt-10 md:pt-16"
          visual={<RadiusSketch />}
          title="No leads yet"
          description="Rounds searches the streets around your office for businesses that could buy from you, then ranks each one high, medium or low so the best visits get planned first."
          action={
            <Button variant="primary" nativeButton={false} render={<Link href="/leads?find=1" />}>
              Find leads nearby
            </Button>
          }
        />
      </PageContent>
    </>
  );
}
