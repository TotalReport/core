import { api } from "@/lib/api-client.js";
import { contract } from "@total-report/core-contract/contract";
import { ClientInferResponseBody } from "@ts-rest/core";

export const useFindBusinessTree = ({
  filters,
  businessPathPrefix,
  enabled,
}: FindBusinessTreeParams) => {
  return api.findBusinessTree.useQuery({
    queryKey: [
      "business-tree",
      businessPathPrefix ?? "",
      filters.launchId,
      filters.entityTypes,
      filters.statusIds,
      filters["title~cnt"],
      filters.attr,
    ],
    queryData: {
      query: {
        businessPathPrefix: businessPathPrefix || undefined,
        launchId: filters.launchId,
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
    "title~cnt"?: string;
    attr?: string[];
    launchId?: string;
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
