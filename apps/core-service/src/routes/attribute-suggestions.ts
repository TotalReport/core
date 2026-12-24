import type {
  FindLaunchAttributeKeysData,
  FindLaunchAttributeValuesData,
  FindTestArtifactAttributeKeysData,
  FindTestArtifactAttributeValuesData,
  FindTestAttributeKeysData,
  FindTestAttributeValuesData,
} from "@total-report/core-contract/client/types";
import type { AttributeSuggestionQuery } from "../db/attributes.js";
import { LaunchAttributesDAO } from "../db/launch-attributes.js";
import { TestArtifactAttributesDAO } from "../db/test-artifact-attributes.js";
import { TestAttributesDAO } from "../db/test-attributes.js";
import { RouteHandler } from "../utils/route-handler.js";

const DEFAULT_LIMIT = 20;

type SuggestionSource = {
  findKeys(query: AttributeSuggestionQuery): Promise<string[]>;
  findValues(
    query: AttributeSuggestionQuery & { key?: string },
  ): Promise<string[]>;
};

type KeysQuery = { search?: string; limit?: number | null };
type ValuesQuery = KeysQuery & { key?: string };

const keysRoute =
  (source: () => SuggestionSource) =>
  async ({ query }: { query: KeysQuery }) => ({
    status: 200 as const,
    body: {
      items: await source().findKeys({
        search: query.search,
        limit: query.limit ?? DEFAULT_LIMIT,
      }),
    },
  });

const valuesRoute =
  (source: () => SuggestionSource) =>
  async ({ query }: { query: ValuesQuery }) => ({
    status: 200 as const,
    body: {
      items: await source().findValues({
        key: query.key,
        search: query.search,
        limit: query.limit ?? DEFAULT_LIMIT,
      }),
    },
  });

export const findLaunchAttributeKeysRoute: RouteHandler<FindLaunchAttributeKeysData> =
  keysRoute(() => new LaunchAttributesDAO());
export const findLaunchAttributeValuesRoute: RouteHandler<FindLaunchAttributeValuesData> =
  valuesRoute(() => new LaunchAttributesDAO());

export const findTestAttributeKeysRoute: RouteHandler<FindTestAttributeKeysData> =
  keysRoute(() => new TestAttributesDAO());
export const findTestAttributeValuesRoute: RouteHandler<FindTestAttributeValuesData> =
  valuesRoute(() => new TestAttributesDAO());

export const findTestArtifactAttributeKeysRoute: RouteHandler<FindTestArtifactAttributeKeysData> =
  keysRoute(() => new TestArtifactAttributesDAO());
export const findTestArtifactAttributeValuesRoute: RouteHandler<FindTestArtifactAttributeValuesData> =
  valuesRoute(() => new TestArtifactAttributesDAO());
