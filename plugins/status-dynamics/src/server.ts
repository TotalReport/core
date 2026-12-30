import {
  defineWidgetPlugin,
  type AttributeFilter,
  type EntityType,
  type PluginDatabase,
  type TestStatusCount,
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

const queryUniqueTestStatusCounts = async (
  database: PluginDatabase,
  options: {
    entityTypes?: EntityType[];
    attributes: AttributeFilter[];
    uniqueness: CountsUniqueness;
  },
): Promise<TestStatusCount[]> => {
  const params: unknown[] = [];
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

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const partitionCols =
    options.uniqueness === "overall"
      ? "te.entity_type, te.external_parameters_hash, te.test_case_id, te.parameters_hash"
      : options.uniqueness === "testCaseId"
        ? "te.entity_type, te.test_case_id"
        : "te.entity_type, te.test_case_id, te.parameters_hash";

  return await database.query<TestStatusCount>(
    `
    WITH ranked AS (
      SELECT
        te.entity_type,
        te.status_id,
        ROW_NUMBER() OVER (
          PARTITION BY ${partitionCols}
          ORDER BY te.finished_timestamp DESC, te.id DESC
        ) AS repeat_counter
      FROM report.test_entities te
      ${whereSql}
    )
    SELECT
      r.entity_type AS "entityType",
      ts.group_id AS "statusGroupId",
      r.status_id AS "statusId",
      COUNT(*)::int AS "count"
    FROM ranked r
    LEFT JOIN report.test_statuses ts ON ts.id = r.status_id
    WHERE r.repeat_counter = 1
    GROUP BY r.entity_type, ts.group_id, r.status_id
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

const serializeFilter = (
  filter: NamedTestFilter,
  counts: TestStatusCount[],
) => ({
  name: filter.name,
  attributes: filter.attributes,
  uniqueness: filter.uniqueness,
  entityTypes: filter.entityTypes ?? null,
  counts,
});

export default defineWidgetPlugin({
  widgetTypes: {
    "status-dynamics": {
      title: "Status dynamics",
      configSchema: {
        type: "object",
        additionalProperties: false,
        required: ["filters"],
        properties: {
          filters: {
            type: "array",
            minItems: 2,
            items: {
              type: "object",
              additionalProperties: false,
              required: ["name"],
              properties: {
                name: {
                  type: "string",
                  minLength: 1,
                  maxLength: 256,
                  description: "Label shown on the chart X axis.",
                },
                entityTypes: {
                  type: "array",
                  items: ENTITY_TYPE_SCHEMA,
                  description:
                    "Limit to these test entity types. Omit for all.",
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
            },
            description:
              "Named test filters, left to right on the stacked area chart.",
          },
        },
      },
      dataSchema: {
        type: "object",
        additionalProperties: false,
        required: ["filters", "statuses", "statusGroups"],
        properties: {
          filters: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: [
                "name",
                "attributes",
                "uniqueness",
                "entityTypes",
                "counts",
              ],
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
                counts: {
                  type: "array",
                  items: {
                    type: "object",
                    additionalProperties: false,
                    required: [
                      "entityType",
                      "statusGroupId",
                      "statusId",
                      "count",
                    ],
                    properties: {
                      entityType: ENTITY_TYPE_SCHEMA,
                      statusGroupId: { type: "string", nullable: true },
                      statusId: { type: "string", nullable: true },
                      count: { type: "integer" },
                    },
                  },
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
        },
      },
      async compute({ config, database }) {
        const filters = normalizeFilters(config["filters"]);
        const [statuses, statusGroups, counts] = await Promise.all([
          queryStatuses(database),
          queryStatusGroups(database),
          Promise.all(
            filters.map((filter) =>
              queryUniqueTestStatusCounts(database, {
                entityTypes: filter.entityTypes,
                attributes: filter.attributes,
                uniqueness: filter.uniqueness,
              }),
            ),
          ),
        ]);
        return {
          filters: filters.map((filter, index) =>
            serializeFilter(filter, counts[index] ?? []),
          ),
          statuses,
          statusGroups,
        };
      },
    },
  },
});
