import { createApiClient } from "@total-report/core-contract/api-client";
import {
  PluginApiError,
  type PluginApiClient,
  type TestStatusCount,
} from "@total-report/plugin-api";
import { INTERNAL_TOKEN } from "./internal-auth.js";

/**
 * Adapts the generated API client to the plugin-facing interface, so plugins
 * do not depend on the code generator.
 */
export const createPluginApiClient = (baseUrl: string): PluginApiClient => {
  const client = createApiClient({
    baseUrl,
    headers: { Authorization: `Bearer ${INTERNAL_TOKEN}` },
  });

  return {
    tests: {
      async countByStatus(filter = {}) {
        const result = await client.findTestEntitiesCountsByStatuses({
          query: {
            launchId: filter.launchId,
            entityTypes: filter.entityTypes,
            attr: filter.attributes?.map((attribute) =>
              attribute.key === undefined
                ? attribute.value
                : `${attribute.key}=${attribute.value}`,
            ),
            uniqueness: filter.uniqueness ?? "none",
          },
        });
        if (result.status !== 200) {
          throw new PluginApiError(
            `Counting tests by status failed with HTTP ${result.status}.`,
            result.status,
            result.body,
          );
        }
        return result.body as TestStatusCount[];
      },
    },
  };
};
