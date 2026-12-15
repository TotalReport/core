import { api } from "@/lib/api-client.js";
import { contract } from "@total-report/core-contract/contract";
import type { BusinessTreeUniqueness } from "@total-report/core-contract/tests";
import { ClientInferResponseBody } from "@ts-rest/core";

export type { BusinessTreeUniqueness };

export const useFindBusinessTree = ({
  filters,
  businessPathPrefix,
  enabled,
}: FindBusinessTreeParams) => {
  const uniqueness = filters.uniqueness ?? "params";

  return api.findBusinessTree.useQuery({
    queryKey: [
      "business-tree",
      businessPathPrefix ?? "",
      uniqueness,
      filters.launchId,
      filters.correlationId,
      filters.entityTypes,
      filters.statusIds,
      filters["title~cnt"],
      filters.attr,
    ],
    queryData: {
      query: {
        businessPathPrefix: businessPathPrefix || undefined,
        uniqueness,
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

export type FindBusinessTreeParams = {
  filters: {
    uniqueness?: BusinessTreeUniqueness;
    "title~cnt"?: string;
    attr?: string[];
    launchId?: string;
    correlationId?: string;
    entityTypes?: ("beforeTest" | "test" | "afterTest")[];
    statusIds?: string[];
  };
  businessPathPrefix?: string;
  enabled?: boolean;
};

export type BusinessTreeResponse = ClientInferResponseBody<
  typeof contract.findBusinessTree,
  200
>;

export type BusinessTreeNode = BusinessTreeResponse["nodes"][number];
