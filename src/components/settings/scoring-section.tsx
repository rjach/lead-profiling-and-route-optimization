import { Badge, type LeadBand } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { getLeadSummary } from "@/server/leads";
import { requireAdminPage } from "@/server/session";
import { getScoringFacts } from "./scoring-facts";
import { SettingsSection } from "./section";

type ScoringFacts = ReturnType<typeof getScoringFacts>;

function Points({ children }: { children: React.ReactNode }) {
  return <td className="py-3 pl-4 text-right align-top font-mono whitespace-nowrap text-fg tabular">{children}</td>;
}

function PointsTable({ facts }: { facts: ScoringFacts }) {
  const reviewDetail = facts.reviewSteps.map((step) => `${step.points} for ${step.reviews} or more`).join(", ");
  const mostReviewPoints = facts.reviewSteps.at(-1)?.points ?? 0;
  const rows = [
    {
      label: "Sells a product line your office sells",
      detail:
        "Counted once for each of your office's product lines the lead sells, up to two. Only the lines set on your office count, so a shoe office never earns points for a pharmacy.",
      points: `+${facts.packaging} each`,
    },
    { label: "Google reviews", detail: `${reviewDetail}.`, points: `up to +${mostReviewPoints}` },
    {
      label: `Rated below ${facts.poorRatingBelow.toFixed(1)}`,
      detail: "Taken off the points for reviews.",
      points: `-${facts.poorRatingPenalty}`,
    },
    { label: "Phone number listed", detail: "The rep can call ahead.", points: `+${facts.phone}` },
  ];
  return (
    <table className="w-full border-collapse text-left text-body">
      <caption className="sr-only">Points a lead gets</caption>
      <tbody>
        {rows.map((row) => (
          <tr key={row.label} className="border-t border-line first:border-t-0">
            <th scope="row" className="py-3 font-normal text-fg">
              {row.label}
              <span className="block text-small text-fg-3">{row.detail}</span>
            </th>
            <Points>{row.points}</Points>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const BAND_MEANING: Record<LeadBand, string> = {
  HIGH: "Worth the most on a route.",
  MEDIUM: "Visited when it fits a route.",
  LOW: "Kept in the lead book, never planned. So is any lead that sells none of your product lines.",
};

function bandRows({ bandFloors, maxPoints }: ScoringFacts): { band: LeadBand; range: string }[] {
  return [
    { band: "HIGH", range: `${bandFloors.HIGH} to ${maxPoints}` },
    { band: "MEDIUM", range: `${bandFloors.MEDIUM} to ${bandFloors.HIGH - 1}` },
    { band: "LOW", range: `${bandFloors.LOW} to ${bandFloors.MEDIUM - 1}` },
  ];
}

function BandTable({ facts, counts }: { facts: ScoringFacts; counts: Record<LeadBand, number> | null }) {
  return (
    <table className="w-full border-collapse text-left text-body">
      <thead>
        <tr className="text-small text-fg-3">
          <th scope="col" className="pb-2 font-normal">Band</th>
          <th scope="col" className="pb-2 pl-4 text-right font-normal">Points</th>
          <th scope="col" className="pb-2 pl-4 text-right font-normal whitespace-nowrap">Leads now</th>
        </tr>
      </thead>
      <tbody>
        {bandRows(facts).map(({ band, range }) => (
          <tr key={band} className="border-t border-line">
            <th scope="row" className="py-3 font-normal">
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="w-18">
                  <Badge variant="band" band={band} />
                </span>
                <span className="text-small text-fg-3">{BAND_MEANING[band]}</span>
              </span>
            </th>
            <Points>{range}</Points>
            <Points>{counts ? counts[band].toLocaleString("en-US") : <Skeleton className="my-1 ml-auto h-3 w-8" />}</Points>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ScoringLayout({ counts }: { counts: Record<LeadBand, number> | null }) {
  const facts = getScoringFacts();
  return (
    <SettingsSection
      title="Lead scoring"
      description={`Every lead gets 0 to ${facts.maxPoints} points from what it sells and what Google lists about it. The planner uses them to choose who is visited. Change what your office sells under Office.`}
    >
      <PointsTable facts={facts} />
      <BandTable facts={facts} counts={counts} />
    </SettingsSection>
  );
}

/** How points and bands are worked out, with the number of leads in each band now. */
export async function ScoringSection() {
  const { workspaceId } = await requireAdminPage();
  const { high, medium, low } = await getLeadSummary(workspaceId);
  return <ScoringLayout counts={{ HIGH: high, MEDIUM: medium, LOW: low }} />;
}

/** The same page while the counts load. */
export function ScoringSectionSkeleton() {
  return <ScoringLayout counts={null} />;
}
