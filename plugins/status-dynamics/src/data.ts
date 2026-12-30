import type {
  EntityType,
  TestStatusCount,
} from "@total-report/widget-plugin-api";
import { isRecord, normalizeUniqueness } from "./config.js";

export type StatusMeta = {
  id: string;
  title: string;
  groupId: string;
  color: string;
};

export type StatusGroupMeta = {
  id: string;
  title: string;
  color: string;
};

export type DynamicsFilterData = {
  name: string;
  attributes: unknown;
  uniqueness: "testCaseId" | "params" | "overall";
  entityTypes: EntityType[] | null;
  counts: TestStatusCount[];
};

const ENTITY_TYPES = new Set<EntityType>(["setup", "test", "teardown"]);

const isEntityType = (value: unknown): value is EntityType =>
  typeof value === "string" && ENTITY_TYPES.has(value as EntityType);

const countsOf = (value: unknown): TestStatusCount[] => {
  if (!Array.isArray(value)) {
    return [];
  }
  const result: TestStatusCount[] = [];
  for (const item of value) {
    if (
      !isRecord(item) ||
      !isEntityType(item["entityType"]) ||
      typeof item["count"] !== "number"
    ) {
      continue;
    }
    const statusGroupId = item["statusGroupId"];
    const statusId = item["statusId"];
    if (
      !(statusGroupId === null || typeof statusGroupId === "string") ||
      !(statusId === null || typeof statusId === "string")
    ) {
      continue;
    }
    result.push({
      entityType: item["entityType"],
      statusGroupId,
      statusId,
      count: item["count"],
    });
  }
  return result;
};

export const filtersOf = (data: unknown): DynamicsFilterData[] => {
  if (!isRecord(data) || !Array.isArray(data["filters"])) {
    return [];
  }
  const result: DynamicsFilterData[] = [];
  for (const item of data["filters"]) {
    if (!isRecord(item) || typeof item["name"] !== "string") {
      continue;
    }
    result.push({
      name: item["name"],
      attributes: item["attributes"],
      uniqueness: normalizeUniqueness(item["uniqueness"]),
      entityTypes: Array.isArray(item["entityTypes"])
        ? item["entityTypes"].filter(isEntityType)
        : null,
      counts: countsOf(item["counts"]),
    });
  }
  return result;
};

export const statusesOf = (value: unknown): StatusMeta[] => {
  if (!Array.isArray(value)) {
    return [];
  }
  const result: StatusMeta[] = [];
  for (const item of value) {
    if (
      !isRecord(item) ||
      typeof item["id"] !== "string" ||
      typeof item["title"] !== "string" ||
      typeof item["groupId"] !== "string" ||
      typeof item["color"] !== "string"
    ) {
      continue;
    }
    result.push({
      id: item["id"],
      title: item["title"],
      groupId: item["groupId"],
      color: item["color"],
    });
  }
  return result;
};

export const statusGroupsOf = (value: unknown): StatusGroupMeta[] => {
  if (!Array.isArray(value)) {
    return [];
  }
  const result: StatusGroupMeta[] = [];
  for (const item of value) {
    if (
      !isRecord(item) ||
      typeof item["id"] !== "string" ||
      typeof item["title"] !== "string" ||
      typeof item["color"] !== "string"
    ) {
      continue;
    }
    result.push({
      id: item["id"],
      title: item["title"],
      color: item["color"],
    });
  }
  return result;
};
