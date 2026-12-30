import {
  defineWidgetPlugin,
  type AttributeFilter,
  type EntityType,
  type PluginDatabase,
} from "@total-report/widget-plugin-api";
import {
  type CountsUniqueness,
  type NamedTestFilter,
  normalizeFilters,
} from "./config.js";

const ENTITY_TYPE_SCHEMA = {
  type: "string",
  enum: ["setup", "test", "teardown"],
};

const ATTRIBUTE_ITEMS_SCHEMA = {
  oneOf: [
    {
      type: "string",
      minLength: 1,
      maxLength: 256,
      description: "Bare value (tag analog), same as test list attr filters.",
    },
    {
      type: "object",
      additionalProperties: false,
      required: ["value"],
      properties: {
        key: { type: "string", minLength: 1, maxLength: 256 },
        value: { type: "string", minLength: 1, maxLength: 256 },
      },
    },
  ],
};

type StatusRow = {
  id: string;
  title: string;
  groupId: string;
  color: string;
};

type StatusGroupRow = {
  id: string;
  title: string;
  color: string;
};

type TransitionKind = "unchanged" | "changed" | "appeared" | "disappeared";

type TransitionRow = {
  entityType: EntityType;
  kind: TransitionKind;
  fromStatusId: string | null;
  toStatusId: string | null;
  count: number;
  ids: string[];
};

const FILTER_ITEM_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["name"],
  properties: {
    name: {
      type: "string",
      minLength: 1,
      maxLength: 256,
      description: "Label for this side of the compare.",
    },
    entityTypes: {
      type: "array",
      items: ENTITY_TYPE_SCHEMA,
      description: "Limit to these test entity types. Omit for all.",
    },
    attributes: {
      type: "array",
      items: ATTRIBUTE_ITEMS_SCHEMA,
      description:
        'AND-ed test attribute filters. Use "release" or { "key": "suite", "value": "smoke" }.',
    },
    uniqueness: {
      type: "string",
      enum: ["testCaseId", "params", "overall"],
      default: "params",
      description:
        "Dedup mode: testCaseId = testCaseId only; params = testCaseId+parametersHash; overall also includes externalParametersHash.",
    },
  },
};

const appendFilterWhere = (
  params: unknown[],
  options: {
    entityTypes?: EntityType[];
    attributes: AttributeFilter[];
  },
): string => {
  const clauses: string[] = [];
  if (options.entityTypes !== undefined && options.entityTypes.length > 0) {
    params.push(options.entityTypes);
    clauses.push(`te.entity_type = ANY($${params.length}::text[])`);
  }
  for (const attr of options.attributes) {
    params.push(attr.key ?? "");
    const keyIdx = params.length;
    params.push(attr.value);
    const valIdx = params.length;
    clauses.push(
      `EXISTS (
        SELECT 1
        FROM report.test_entity_attributes ta
        JOIN report.attributes a ON a.id = ta.attribute_id
        WHERE ta.test_id = te.id
          AND a.key = $${keyIdx}
          AND a.value = $${valIdx}
      )`,
    );
  }
  return clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
};

const rankedCte = (
  alias: string,
  filter: NamedTestFilter,
  uniqueness: CountsUniqueness,
  params: unknown[],
): string => {
  const whereSql = appendFilterWhere(params, {
    entityTypes: filter.entityTypes,
    attributes: filter.attributes,
  });
  const partitionCols =
    uniqueness === "overall"
      ? "te.entity_type, te.external_parameters_hash, te.test_case_id, te.parameters_hash"
      : uniqueness === "testCaseId"
        ? "te.entity_type, te.test_case_id"
        : "te.entity_type, te.test_case_id, te.parameters_hash";
  return `
    ${alias}_ranked AS (
      SELECT
        te.id,
        te.entity_type,
        te.test_case_id,
        te.parameters_hash,
        te.external_parameters_hash,
        te.status_id,
        ROW_NUMBER() OVER (
          PARTITION BY ${partitionCols}
          ORDER BY te.finished_timestamp DESC, te.id DESC
        ) AS repeat_counter
      FROM report.test_entities te
      ${whereSql}
    ),
    ${alias}_unique AS (
      SELECT
        id,
        entity_type,
        test_case_id,
        parameters_hash,
        external_parameters_hash,
        status_id
      FROM ${alias}_ranked
      WHERE repeat_counter = 1
    )`;
};

const queryStatusTransitions = async (
  database: PluginDatabase,
  fromFilter: NamedTestFilter,
  toFilter: NamedTestFilter,
  uniqueness: CountsUniqueness,
): Promise<TransitionRow[]> => {
  const params: unknown[] = [];
  const identityJoin =
    uniqueness === "overall"
      ? `f.entity_type = t.entity_type
          AND f.test_case_id = t.test_case_id
          AND f.parameters_hash = t.parameters_hash
          AND f.external_parameters_hash = t.external_parameters_hash`
      : uniqueness === "testCaseId"
        ? `f.entity_type = t.entity_type
          AND f.test_case_id = t.test_case_id`
        : `f.entity_type = t.entity_type
          AND f.test_case_id = t.test_case_id
          AND f.parameters_hash = t.parameters_hash`;

  return await database.query<TransitionRow>(
    `
    WITH
    ${rankedCte("from", fromFilter, uniqueness, params)},
    ${rankedCte("to", toFilter, uniqueness, params)},
    joined AS (
      SELECT
        COALESCE(t.id, f.id) AS id,
        COALESCE(f.entity_type, t.entity_type) AS entity_type,
        f.status_id AS from_status_id,
        t.status_id AS to_status_id,
        CASE
          WHEN f.entity_type IS NULL THEN 'appeared'
          WHEN t.entity_type IS NULL THEN 'disappeared'
          WHEN f.status_id IS NOT DISTINCT FROM t.status_id THEN 'unchanged'
          ELSE 'changed'
        END AS kind
      FROM from_unique f
      FULL OUTER JOIN to_unique t
        ON ${identityJoin}
    )
    SELECT
      entity_type AS "entityType",
      kind,
      from_status_id AS "fromStatusId",
      to_status_id AS "toStatusId",
      COUNT(*)::int AS "count",
      array_agg(id ORDER BY id) AS ids
    FROM joined
    GROUP BY entity_type, kind, from_status_id, to_status_id
    `,
    params,
  );
};

const queryStatuses = async (database: PluginDatabase): Promise<StatusRow[]> =>
  await database.query<StatusRow>(
    `
    SELECT
      id,
      title,
      group_id AS "groupId",
      color
    FROM report.test_statuses
    `,
  );

const queryStatusGroups = async (
  database: PluginDatabase,
): Promise<StatusGroupRow[]> =>
  await database.query<StatusGroupRow>(
    `
    SELECT id, title, color
    FROM report.test_status_groups
    `,
  );

const serializeFilter = (filter: NamedTestFilter) => ({
  name: filter.name,
  attributes: filter.attributes,
  uniqueness: filter.uniqueness,
  entityTypes: filter.entityTypes ?? null,
});

export default defineWidgetPlugin({
  widgetTypes: {
    "status-transitions": {
      title: "Status transitions",
      configSchema: {
        type: "object",
        additionalProperties: false,
        required: ["filters"],
        properties: {
          filters: {
            type: "array",
            minItems: 2,
            maxItems: 2,
            items: FILTER_ITEM_SCHEMA,
            description:
              "Two named test filters. The first is from, the second is to.",
          },
        },
      },
      dataSchema: {
        type: "object",
        additionalProperties: false,
        required: ["filters", "statuses", "statusGroups", "transitions"],
        properties: {
          filters: {
            type: "array",
            minItems: 2,
            maxItems: 2,
            items: {
              type: "object",
              additionalProperties: false,
              required: ["name", "attributes", "uniqueness", "entityTypes"],
              properties: {
                name: { type: "string" },
                attributes: {
                  type: "array",
                  description:
                    "Resolved attribute filters used for this calculation.",
                },
                uniqueness: {
                  type: "string",
                  enum: ["testCaseId", "params", "overall"],
                },
                entityTypes: {
                  type: "array",
                  items: ENTITY_TYPE_SCHEMA,
                  nullable: true,
                },
              },
            },
          },
          statuses: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["id", "title", "groupId", "color"],
              properties: {
                id: { type: "string" },
                title: { type: "string" },
                groupId: { type: "string" },
                color: { type: "string" },
              },
            },
          },
          statusGroups: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["id", "title", "color"],
              properties: {
                id: { type: "string" },
                title: { type: "string" },
                color: { type: "string" },
              },
            },
          },
          transitions: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: [
                "entityType",
                "kind",
                "fromStatusId",
                "toStatusId",
                "count",
              ],
              properties: {
                entityType: ENTITY_TYPE_SCHEMA,
                kind: {
                  type: "string",
                  enum: ["unchanged", "changed", "appeared", "disappeared"],
                },
                fromStatusId: { type: "string", nullable: true },
                toStatusId: { type: "string", nullable: true },
                count: { type: "integer" },
                savedFilterId: { type: "string" },
              },
            },
          },
        },
      },
      async compute({ config, database, api, signal }) {
        const filters = normalizeFilters(config["filters"]);
        if (filters.length !== 2) {
          throw new Error("Status transitions requires exactly two filters.");
        }
        const fromFilter = filters[0];
        const toFilter = filters[1];
        if (fromFilter === undefined || toFilter === undefined) {
          throw new Error("Status transitions requires exactly two filters.");
        }
        if (fromFilter.uniqueness !== toFilter.uniqueness) {
          throw new Error("Both filters must use the same uniqueness.");
        }
        const [statuses, statusGroups, transitions] = await Promise.all([
          queryStatuses(database),
          queryStatusGroups(database),
          queryStatusTransitions(
            database,
            fromFilter,
            toFilter,
            fromFilter.uniqueness,
          ),
        ]);
        const statusTitle = (id: string | null): string =>
          id === null
            ? "Not set"
            : (statuses.find((status) => status.id === id)?.title ?? id);

        const result = [];
        for (const { ids, ...transition } of transitions) {
          if (signal.aborted) {
            throw new Error("Status transitions calculation was aborted.");
          }
          let label: string;
          switch (transition.kind) {
            case "changed":
              label = `${statusTitle(transition.fromStatusId)} → ${statusTitle(transition.toStatusId)}`;
              break;
            case "unchanged":
              label = `Unchanged: ${statusTitle(transition.toStatusId)}`;
              break;
            case "appeared":
              label = `Appeared: ${statusTitle(transition.toStatusId)}`;
              break;
            case "disappeared":
              label = `Disappeared: ${statusTitle(transition.fromStatusId)}`;
              break;
          }
          const name = `${label} (${fromFilter.name} → ${toFilter.name})`.slice(
            0,
            256,
          );
          const response = await api.request("/v1/saved-filters", {
            method: "POST",
            body: { name, type: "tests", filter: { ids } },
          });
          const body = response.body as { id?: unknown } | undefined;
          if (
            response.status !== 201 ||
            body === undefined ||
            body === null ||
            typeof body.id !== "string"
          ) {
            throw new Error(
              `Failed to create saved filter (HTTP ${response.status}).`,
            );
          }
          result.push({ ...transition, savedFilterId: body.id });
        }

        return {
          filters: filters.map(serializeFilter),
          statuses,
          statusGroups,
          transitions: result,
        };
      },
    },
  },
});
