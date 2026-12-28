import { SearchTaskStatus, type LeadSearchTask, type Prisma, type PrismaClient } from "@prisma/client";

import {
  cellCenter,
  distanceKm,
  distanceToCellKm,
  splitCell,
  squareAround,
  type LatLng,
  type MapCell,
} from "@/lib/geo";

import { PLACES_PAGE_SIZE } from "./google-places";
import { findSearch, isInScopeCategory, type LeadSearch } from "./searches";

/**
 * The office pin and radius that a set of search tasks covers, and the searches this team runs in
 * it. Tasks are shared by every team with the same pin and radius, but a team only seeds, counts and
 * runs the ones whose label is in `labels`.
 */
export type SearchArea = { office: LatLng; radiusKm: number; labels: readonly string[] };

const ROOT_CELLS_PER_SIDE = 3;
const SPLIT_CELLS_PER_SIDE = 2;
// Three splits take a 2.7 km starting cell down to about 330 m.
const MAX_SPLIT_DEPTH = 3;

type NewTask = Prisma.LeadSearchTaskCreateManyInput;
type TaskPlacement = Pick<LeadSearchTask, "key" | "areaKey" | "searchLabel" | "cell" | "depth">;

/** Identifies a search area, so tasks made for an old office pin or radius are left alone. */
export function areaKeyFor(area: SearchArea): string {
  return `${area.office.lat.toFixed(5)},${area.office.lng.toFixed(5)},${area.radiusKm}km`;
}

function newTask(placement: TaskPlacement, area: SearchArea): NewTask {
  return {
    ...placement,
    inScope: isInScopeCategory(findSearch(placement.searchLabel)?.category ?? null),
    centerDistanceKm: distanceKm(area.office, cellCenter(placement.cell)),
  };
}

function rootTasks(area: SearchArea): NewTask[] {
  const areaKey = areaKeyFor(area);
  const cells = splitCell(squareAround(area.office, area.radiusKm), ROOT_CELLS_PER_SIDE);
  // Every label the team runs, including searches for product lines the admin typed.
  const searches = [...new Set(area.labels)].map(findSearch).filter((search): search is LeadSearch => search !== undefined);
  return cells.flatMap((cell, cellIndex) =>
    searches.map((search) =>
      newTask(
        { key: `${areaKey}|${search.label}|${cellIndex}`, areaKey, searchLabel: search.label, cell, depth: 0 },
        area,
      ),
    ),
  );
}

function childTasks(parent: TaskPlacement, area: SearchArea): NewTask[] {
  return splitCell(parent.cell, SPLIT_CELLS_PER_SIDE)
    .map((cell: MapCell, quadrant) => ({ cell, key: `${parent.key}.${quadrant}` }))
    .filter(({ cell }) => distanceToCellKm(area.office, cell) <= area.radiusKm)
    .map(({ cell, key }) =>
      newTask(
        { key, areaKey: parent.areaKey, searchLabel: parent.searchLabel, cell, depth: parent.depth + 1 },
        area,
      ),
    );
}

async function createMissingTasks(db: PrismaClient, tasks: NewTask[]): Promise<void> {
  if (tasks.length === 0) return;
  const existing = await db.leadSearchTask.findMany({
    where: { key: { in: tasks.map((task) => task.key) } },
    select: { key: true },
  });
  const existingKeys = new Set(existing.map((task) => task.key));
  const missing = tasks.filter((task) => !existingKeys.has(task.key));
  if (missing.length > 0) await db.leadSearchTask.createMany({ data: missing });
}

/** Create the starting grid of search tasks for an area. Safe to call every time. */
export async function seedRootTasks(db: PrismaClient, area: SearchArea): Promise<void> {
  await createMissingTasks(db, rootTasks(area));
}

/**
 * Count the searches that have not been run for an area. Reads only.
 *
 * @returns The pending tasks, or the size of the starting grid when the area has never been searched
 */
export async function countOpenSearches(db: PrismaClient, area: SearchArea): Promise<number> {
  const where = { areaKey: areaKeyFor(area), searchLabel: { in: [...area.labels] } };
  const [pending, total] = await Promise.all([
    db.leadSearchTask.count({ where: { ...where, status: SearchTaskStatus.PENDING } }),
    db.leadSearchTask.count({ where }),
  ]);
  return total === 0 ? rootTasks(area).length : pending;
}

/**
 * Pick the next search to run, from the ones this team chose.
 *
 * Searches for product lines the team sells go first, then wider cells before
 * narrower ones, then cells nearer the office.
 *
 * @returns The task, or null when every search in the area has been run
 */
export async function nextPendingTask(db: PrismaClient, area: SearchArea): Promise<LeadSearchTask | null> {
  return db.leadSearchTask.findFirst({
    where: { areaKey: areaKeyFor(area), searchLabel: { in: [...area.labels] }, status: SearchTaskStatus.PENDING },
    orderBy: [{ inScope: "desc" }, { depth: "asc" }, { centerDistanceKm: "asc" }, { key: "asc" }],
  });
}

/**
 * Mark a search as run. A full page means Google has more places in that
 * cell than one call returns, so the cell is split into smaller searches.
 *
 * @param resultCount - How many places the search returned
 */
export async function completeTask(
  db: PrismaClient,
  task: LeadSearchTask,
  resultCount: number,
  area: SearchArea,
): Promise<void> {
  const hasMoreResults = resultCount >= PLACES_PAGE_SIZE;
  if (hasMoreResults && task.depth < MAX_SPLIT_DEPTH) {
    // Children are saved before the parent is closed. If the process stops in
    // between, the parent runs again instead of its children being lost.
    await createMissingTasks(db, childTasks(task, area));
  }
  await db.leadSearchTask.update({
    where: { id: task.id },
    data: { status: SearchTaskStatus.DONE, resultCount, completedAt: new Date() },
  });
}
