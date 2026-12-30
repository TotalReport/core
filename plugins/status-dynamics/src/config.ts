import type {
  AttributeFilter,
  EntityType,
} from "@total-report/widget-plugin-api";

export type CountsUniqueness = "testCaseId" | "params" | "overall";

export type NamedTestFilter = {
  name: string;
  entityTypes?: EntityType[];
  attributes: AttributeFilter[];
  uniqueness: CountsUniqueness;
};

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

export const normalizeNamedFilter = (
  value: unknown,
): NamedTestFilter | undefined => {
  if (!isRecord(value)) {
    return undefined;
  }
  const name = typeof value["name"] === "string" ? value["name"] : "";
  return {
    name,
    entityTypes: normalizeEntityTypes(value["entityTypes"]),
    attributes: normalizeAttributes(value["attributes"]),
    uniqueness: normalizeUniqueness(value["uniqueness"]),
  };
};

export const normalizeFilters = (value: unknown): NamedTestFilter[] => {
  if (!Array.isArray(value)) {
    return [];
  }
  const result: NamedTestFilter[] = [];
  for (const item of value) {
    const filter = normalizeNamedFilter(item);
    if (filter !== undefined) {
      result.push(filter);
    }
  }
  return result;
};

export const defaultNamedFilter = (name: string): NamedTestFilter => ({
  name,
  entityTypes: ["test"],
  attributes: [],
  uniqueness: "params",
});

export const toConfigFilter = (
  filter: NamedTestFilter,
): Record<string, unknown> => ({
  name: filter.name,
  ...(filter.entityTypes !== undefined &&
    filter.entityTypes.length > 0 && {
      entityTypes: filter.entityTypes,
    }),
  attributes: filter.attributes,
  uniqueness: filter.uniqueness,
});
