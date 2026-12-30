import type { AttributeFilter, EntityType } from "@total-report/widget-plugin-api";

export type CountsUniqueness = "testCaseId" | "params" | "overall";

const ENTITY_TYPES = new Set<EntityType>(["setup", "test", "teardown"]);

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

/** Empty or missing means all entity types. */
export const normalizeEntityTypes = (
  value: unknown,
): EntityType[] | undefined => {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const result = value.filter(
    (item): item is EntityType =>
      typeof item === "string" && ENTITY_TYPES.has(item as EntityType),
  );
  return result.length > 0 ? result : undefined;
};

/** Accepts `"tag"` and `{ key?, value }` items. */
export const normalizeAttributes = (value: unknown): AttributeFilter[] => {
  if (!Array.isArray(value)) {
    return [];
  }
  const result: AttributeFilter[] = [];
  for (const item of value) {
    if (typeof item === "string" && item.length > 0) {
      result.push({ value: item });
      continue;
    }
    if (!isRecord(item) || typeof item["value"] !== "string") {
      continue;
    }
    const key = item["key"];
    result.push(
      typeof key === "string" && key.length > 0
        ? { key, value: item["value"] }
        : { value: item["value"] },
    );
  }
  return result;
};

export const normalizeUniqueness = (value: unknown): CountsUniqueness =>
  value === "overall" || value === "testCaseId" ? value : "params";
