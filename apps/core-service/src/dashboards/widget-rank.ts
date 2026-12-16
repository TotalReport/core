/** Gap between assigned priorities (lower = higher on the page). */
export const RANK_GAP = 1000;

export type RankedItem = {
  id: string;
  priority: number;
};

/**
 * Next append rank for a new widget (end of list).
 */
export const nextAppendPriority = (items: RankedItem[]): number => {
  if (items.length === 0) {
    return RANK_GAP;
  }
  return Math.max(...items.map((item) => item.priority)) + RANK_GAP;
};

/**
 * Priority to place `movingId` immediately before or after `relativeToId`.
 * Returns null if relative target is missing or is the moving item.
 * When there is no integer between neighbors, returns `{ needsRebalance: true }`.
 */
export const computeMovePriority = (args: {
  items: RankedItem[];
  movingId: string;
  relativeToId: string;
  placement: "before" | "after";
}):
  | { ok: true; priority: number }
  | { ok: false; reason: "not_found" | "same_widget" }
  | { ok: true; needsRebalance: true; orderedIds: string[] } => {
  const sorted = [...args.items].sort((a, b) => a.priority - b.priority);
  const moving = sorted.find((item) => item.id === args.movingId);
  const relative = sorted.find((item) => item.id === args.relativeToId);
  if (moving === undefined || relative === undefined) {
    return { ok: false, reason: "not_found" };
  }
  if (args.movingId === args.relativeToId) {
    return { ok: false, reason: "same_widget" };
  }

  // Build order without the moving item, then insert at the target slot.
  const without = sorted.filter((item) => item.id !== args.movingId);
  const relativeIndex = without.findIndex(
    (item) => item.id === args.relativeToId,
  );
  if (relativeIndex < 0) {
    return { ok: false, reason: "not_found" };
  }
  const insertIndex =
    args.placement === "before" ? relativeIndex : relativeIndex + 1;

  const above = insertIndex > 0 ? without[insertIndex - 1] : undefined;
  const below = insertIndex < without.length ? without[insertIndex] : undefined;

  if (above === undefined && below === undefined) {
    return { ok: true, priority: RANK_GAP };
  }
  if (above === undefined && below !== undefined) {
    return { ok: true, priority: below.priority - RANK_GAP };
  }
  if (above !== undefined && below === undefined) {
    return { ok: true, priority: above.priority + RANK_GAP };
  }

  const mid = Math.floor((above!.priority + below!.priority) / 2);
  if (mid <= above!.priority || mid >= below!.priority) {
    const orderedIds = [
      ...without.slice(0, insertIndex).map((item) => item.id),
      args.movingId,
      ...without.slice(insertIndex).map((item) => item.id),
    ];
    return { ok: true, needsRebalance: true, orderedIds };
  }
  return { ok: true, priority: mid };
};

/** Evenly spaced priorities for a full-dashboard rebalance. */
export const rebalancePriorities = (
  orderedIds: string[],
): Array<{ id: string; priority: number }> =>
  orderedIds.map((id, index) => ({
    id,
    priority: (index + 1) * RANK_GAP,
  }));
