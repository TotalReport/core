import type { EntityType } from "@total-report/widget-plugin-api";
import { isRecord } from "./config.js";

export type StatusMeta = {
  id: string;
  title: string;
  groupId: string;
  color: string;
};

export type TransitionKind =
  "unchanged" | "changed" | "appeared" | "disappeared";

export type TransitionCount = {
  entityType: EntityType;
  kind: TransitionKind;
  fromStatusId: string | null;
  toStatusId: string | null;
  count: number;
  savedFilterId?: string;
};

const ENTITY_TYPES = new Set<EntityType>(["beforeTest", "test", "afterTest"]);
const KINDS = new Set<TransitionKind>([
  "unchanged",
  "changed",
  "appeared",
  "disappeared",
]);

const isEntityType = (value: unknown): value is EntityType =>
  typeof value === "string" && ENTITY_TYPES.has(value as EntityType);

const isKind = (value: unknown): value is TransitionKind =>
  typeof value === "string" && KINDS.has(value as TransitionKind);

const isNullableString = (value: unknown): value is string | null =>
  value === null || typeof value === "string";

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

export const transitionsOf = (value: unknown): TransitionCount[] => {
  if (!Array.isArray(value)) {
    return [];
  }
  const result: TransitionCount[] = [];
  for (const item of value) {
    if (
      !isRecord(item) ||
      !isEntityType(item["entityType"]) ||
      !isKind(item["kind"]) ||
      !isNullableString(item["fromStatusId"]) ||
      !isNullableString(item["toStatusId"]) ||
      typeof item["count"] !== "number"
    ) {
      continue;
    }
    result.push({
      entityType: item["entityType"],
      kind: item["kind"],
      fromStatusId: item["fromStatusId"],
      toStatusId: item["toStatusId"],
      count: item["count"],
      ...(typeof item["savedFilterId"] === "string" && {
        savedFilterId: item["savedFilterId"],
      }),
    });
  }
  return result;
};
