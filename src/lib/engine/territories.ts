import { OFFICE_NODE, type RouteContext } from "./context";
import { offsetKm, type LatLng } from "@/lib/geo";

const FULL_TURN = 2 * Math.PI;

/**
 * Split leads into one wedge per rep, like slices of a pie around the office,
 * with equal total points per slice. Wedges keep reps from crossing paths.
 *
 * @returns For each rep, the nodes in that rep's territory
 */
export function cutTerritories(
  ctx: RouteContext,
  office: LatLng,
  nodes: number[],
  repCount: number,
): number[][] {
  const territories: number[][] = Array.from({ length: repCount }, () => []);
  if (repCount === 0) return territories;
  const ordered = fromWidestGap(nodes.map((node) => ({ node, angle: compassAngle(ctx, office, node) })));
  const totalPoints = ordered.reduce((sum, entry) => sum + ctx.points[entry.node], 0);
  let pointsBefore = 0;
  for (const { node } of ordered) {
    // A lead belongs to the wedge its midpoint falls in, which keeps the cuts fair
    // when one lead straddles a boundary.
    const middle = pointsBefore + ctx.points[node] / 2;
    const rep = Math.min(repCount - 1, Math.floor((middle / totalPoints) * repCount));
    territories[rep].push(node);
    pointsBefore += ctx.points[node];
  }
  return territories;
}

function compassAngle(ctx: RouteContext, office: LatLng, node: number): number {
  if (node === OFFICE_NODE) return 0;
  const { eastKm, northKm } = offsetKm(office, ctx.leads[node - 1]);
  return Math.atan2(northKm, eastKm);
}

/**
 * Sort by angle and start the circle after its emptiest stretch, so the first
 * cut falls where there are no leads instead of through a cluster.
 */
function fromWidestGap(entries: { node: number; angle: number }[]): { node: number; angle: number }[] {
  const sorted = [...entries].sort((a, b) => a.angle - b.angle || a.node - b.node);
  let startAt = 0;
  let widest = -1;
  sorted.forEach((entry, index) => {
    const previous = sorted[(index + sorted.length - 1) % sorted.length];
    const gap = (entry.angle - previous.angle + FULL_TURN) % FULL_TURN;
    if (gap > widest) [widest, startAt] = [gap, index];
  });
  return [...sorted.slice(startAt), ...sorted.slice(0, startAt)];
}
