import { api } from "@/lib/api-client.js";
import { contract } from "@total-report/core-contract/contract";
import type { TestUniqueness } from "@total-report/core-contract/tests";
import { ClientInferResponseBody } from "@ts-rest/core";

export const useFindTestEntities = ({
  pagination,
  filters,
  enabled,
}: FindTestEntitiesParams) => {
  const uniqueness = filters.uniqueness ?? "none";

  return api.findTests.useQuery({
    queryKey: [
      "test-entities",
      pagination.offset,
      pagination.limit,
      uniqueness,
      filters.launchId,
      filters.correlationId,
      filters.argumentsHash,
      filters.externalArgumentsHash,
      filters.entityTypes,
      filters.statusIds,
      filters["title~cnt"],
      filters.attr,
    ],
    queryData: {
      query: {
        offset: pagination.offset,
        limit: pagination.limit,
        uniqueness,
        launchId: filters.launchId,
        correlationId: filters.correlationId,
        argumentsHash: filters.argumentsHash,
        externalArgumentsHash: filters.externalArgumentsHash,
        entityTypes: filters.entityTypes,
        statusIds: filters.statusIds,
        "title~cnt": filters["title~cnt"],
        attr: filters.attr,
      },
    },
    enabled: enabled !== false,
  });
};

export type FindTestEntitiesParams = {
  filters: {
    uniqueness?: TestUniqueness;
    "title~cnt"?: string;
    attr?: string[];
    launchId?: string;
    correlationId?: string;
    argumentsHash?: string;
    externalArgumentsHash?: string;
    entityTypes?: ("beforeTest" | "test" | "afterTest")[];
    statusIds?: string[];
  };
  pagination: {
    offset: number;
    limit: number;
  };
  enabled?: boolean;
};

export type TestEntity = FindTestEntitiesResponseData["items"][0];

export type FindTestEntitiesResponseData = ClientInferResponseBody<
  typeof contract.findTests,
  200
>;
