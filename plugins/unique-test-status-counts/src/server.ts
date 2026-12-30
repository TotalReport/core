import {
  defineWidgetPlugin,
  type AttributeFilter,
  type EntityType,
  type PluginDatabase,
  type TestStatusCount,
} from "@total-report/widget-plugin-api";
import {
  type CountsUniqueness,
  normalizeAttributes,
  normalizeEntityTypes,
  normalizeUniqueness,
} from "./config.js";

const ENTITY_TYPE_SCHEMA = {
  type: "string",
  enum: ["setup", "test", "teardown"],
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

  const whereSql =
    clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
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

export default defineWidgetPlugin({
  widgetTypes: {
    "unique-test-status-counts": {
      title: "Unique test status counts",
      configSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          entityTypes: {
            type: "array",
            items: ENTITY_TYPE_SCHEMA,
            description: "Limit to these test entity types. Omit for all.",
          },
          attributes: {
            type: "array",
            items: {
              oneOf: [
                {
                  type: "string",
                  minLength: 1,
                  maxLength: 256,
                  description:
                    "Bare value (tag analog), same as test list attr filters.",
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
            },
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
      dataSchema: {
        type: "object",
        additionalProperties: false,
        required: ["attributes", "uniqueness", "counts"],
        properties: {
          attributes: {
            type: "array",
            description: "Resolved attribute filters used for this calculation.",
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
              required: ["entityType", "statusGroupId", "statusId", "count"],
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
      async compute({ config, database }) {
        const entityTypes = normalizeEntityTypes(config["entityTypes"]);
        const attributes = normalizeAttributes(config["attributes"]);
        const uniqueness = normalizeUniqueness(config["uniqueness"]);
        const counts = await queryUniqueTestStatusCounts(database, {
          entityTypes,
          attributes,
          uniqueness,
        });
        return {
          attributes,
          uniqueness,
          entityTypes: entityTypes ?? null,
          counts,
        };
      },
    },
  },
});
