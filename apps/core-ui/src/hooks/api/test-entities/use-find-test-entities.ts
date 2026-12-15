import { api } from "@/lib/api-client.js";
import { contract } from "@total-report/core-contract/contract";
import { ClientInferResponseBody } from "@ts-rest/core";

export const useFindTestEntities = ({
  pagination,
  filters,
  enabled,
}: FindTestEntitiesParams) => {
  return api.findTests.useQuery({
    queryKey: [
      "test-entities",
      pagination.offset,
      pagination.limit,
      filters.launchId,
      filters.correlationId,
      filters.entityTypes,
      filters.statusIds,
      filters["title~cnt"],
      filters.attr,
    ],
    queryData: {
      query: {
        offset: pagination.offset,
        limit: pagination.limit,
        launchId: filters.launchId,
        correlationId: filters.correlationId,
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
    "title~cnt"?: string;
    attr?: string[];
    launchId?: string;
    correlationId?: string;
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
