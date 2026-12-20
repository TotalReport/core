import { definePlugin } from "@total-report/plugin-api";
import {
  normalizeAttributes,
  normalizeEntityTypes,
  normalizeUniqueness,
} from "./config.js";

const ENTITY_TYPE_SCHEMA = {
  type: "string",
  enum: ["beforeTest", "test", "afterTest"],
};

export default definePlugin({
  onload(ctx) {
    ctx.registerWidgetType({
      id: "unique-test-status-counts",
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
            enum: ["params", "overall"],
            default: "params",
            description:
              "Dedup mode: params = testCaseId+parametersHash; overall also includes externalParametersHash.",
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
          uniqueness: { type: "string", enum: ["params", "overall"] },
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
      async compute({ config }) {
        const entityTypes = normalizeEntityTypes(config["entityTypes"]);
        const attributes = normalizeAttributes(config["attributes"]);
        const uniqueness = normalizeUniqueness(config["uniqueness"]);
        const counts = await ctx.api.tests.countByStatus({
          entityTypes,
          attributes,
          uniqueness,
        });
        // Resolved filters are stored with the counts so drill-down links
        // match the calculation even when config holds ${var} placeholders.
        return {
          attributes,
          uniqueness,
          entityTypes: entityTypes ?? null,
          counts,
        };
      },
    });
  },
});
