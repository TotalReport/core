import { initContract } from "@ts-rest/core";
import { z } from "zod";
import { AttrQuerySchema, AttributesSchema } from "./attributes.js";
import { PAGINATION_DEFAULTS } from "./defaults.js";
import { zBoolean } from "./utils/z-types.js";

/**
 * Slash-separated business ancestry (e.g. "Checkout/Cart").
 * Empty string = no business path (top-level leaf in the business tree).
 * Segments must not contain "/"; empty segments are rejected by the service.
 */
export const BusinessPathSchema = z
  .string()
  .max(1024)
  .describe(
    'Slash-separated business path (e.g. "Checkout/Cart"). Empty = none.',
  );

export const CreateTestSchema = z.object({
  id: z.string().uuid().describe("Client-provided test ID (prefer UUIDv7)."),
  launchId: z.string().uuid(),
  entityType: z.enum(["beforeTest", "test", "afterTest"]),
  title: z.string().min(1).max(256),
  startedTimestamp: z.coerce.date(),
  finishedTimestamp: z.coerce.date().optional(),
  statusId: z.string().optional(),
  arguments: z
    .array(
      z.object({
        name: z.string(),
        type: z.string(),
        value: z.string().nullable(),
      }),
    )
    .optional(),
  externalArguments: z
    .array(
      z.object({
        name: z.string(),
        type: z.string(),
        value: z.string().nullable(),
      }),
    )
    .optional(),
  correlationId: z
    .string()
    .uuid()
    .optional()
    .describe(
      "The correlation ID is used together with arguments hash to identify the tests suitable for compare." +
        " If the correlation ID is not provided, it will be generated from the title.",
    ),
  argumentsHash: z
    .string()
    .optional()
    .describe(
      "The hash of the arguments. Together with the correlation ID, it is used to identify the tests suitable for compare." +
        " If the arguments hash is not provided, it will be generated from the arguments.",
    ),
  externalArgumentsHash: z
    .string()
    .optional()
    .describe(
      "The hash of the external arguments. Together with the correlation ID, it is used to identify the tests suitable for compare." +
        " If the external arguments hash is not provided, it will be generated from the external arguments.",
    ),
  attributes: AttributesSchema.optional().describe(
    "Custom key=value labels. Omit `key` for a tag analog.",
  ),
  businessPath: BusinessPathSchema.optional().describe(
    "Business ancestry for the business tree. Omit or empty for none.",
  ),
});

export const TestSchema = z.object({
  launchId: z.string().uuid(),
  id: z.string().uuid(),
  entityType: z.enum(["beforeTest", "test", "afterTest"]),
  title: z.string().min(1).max(256),
  startedTimestamp: z.string().datetime({ offset: true }),
  finishedTimestamp: z.string().datetime({ offset: true }).optional(),
  statusId: z.string().optional(),
  arguments: z
    .array(
      z.object({
        name: z.string(),
        type: z.string(),
        value: z.string().nullable(),
      }),
    )
    .optional(),
  externalArguments: z
    .array(
      z.object({
        name: z.string(),
        type: z.string(),
        value: z.string().nullable(),
      }),
    )
    .optional(),
  correlationId: z.string().uuid(),
  argumentsHash: z.string().uuid(),
  externalArgumentsHash: z.string().uuid(),
  attributes: AttributesSchema,
  businessPath: BusinessPathSchema,
});

export const PatchTestSchema = z.object({
  title: z.string().min(1).max(256).optional(),
  startedTimestamp: z.coerce.date().optional(),
  finishedTimestamp: z.coerce.date().nullish(),
  statusId: z.string().nullish(),
  attributes: AttributesSchema.optional().describe(
    "Replaces all test attributes when provided. Empty array clears them.",
  ),
  businessPath: BusinessPathSchema.optional().describe(
    "Replaces the business path when provided.",
  ),
});

export const TestUniquenessValues = ["none", "params", "overall"] as const;
export type TestUniqueness = (typeof TestUniquenessValues)[number];

export const TestUniquenessSchema = z
  .enum(TestUniquenessValues)
  .default("none")
  .describe(
    "Deduping mode. none = every matching entity; params = correlationId+argumentsHash; overall also includes externalArgumentsHash.",
  );

export const BusinessTreeUniquenessValues = ["params", "overall"] as const;
export type BusinessTreeUniqueness =
  (typeof BusinessTreeUniquenessValues)[number];

export const BusinessTreeUniquenessSchema = z
  .enum(BusinessTreeUniquenessValues)
  .default("params")
  .describe(
    "Deduping mode for the unpaginated tree. params = correlationId+argumentsHash; overall also includes externalArgumentsHash.",
  );

const TestFiltersQuerySchema = z.object({
  "title~cnt": z
    .string()
    .optional()
    .describe("The title of the test entity contains the string."),
  attr: AttrQuerySchema,
  entityTypes: z
    .array(z.enum(["beforeTest", "test", "afterTest"]))
    .optional(),
  launchId: z
    .string()
    .uuid()
    .optional()
    .describe("The launch ID the tests belong to."),
  statusIds: z.array(z.coerce.string()).optional(),
  correlationId: z.coerce
    .string()
    .uuid()
    .optional()
    .describe("The correlation ID the tests have."),
  argumentsHash: z.coerce
    .string()
    .optional()
    .describe("The arguments hash the tests have."),
  externalArgumentsHash: z.coerce
    .string()
    .optional()
    .describe("The external arguments hash the tests have."),
  uniqueness: TestUniquenessSchema,
});

export const BusinessTreeBranchNodeSchema = z.object({
  type: z.literal("branch"),
  name: z.string(),
  businessPath: BusinessPathSchema,
  statusCounts: z.record(z.string(), z.number().int()),
  hasChildren: z.boolean(),
});

export const BusinessTreeTestNodeSchema = z.object({
  type: z.literal("test"),
  name: z.string(),
  businessPath: BusinessPathSchema,
  testId: z.string().uuid(),
  launchId: z.string().uuid(),
  statusId: z.string().optional(),
  entityType: z.enum(["beforeTest", "test", "afterTest"]),
});

export const BusinessTreeNodeSchema = z.discriminatedUnion("type", [
  BusinessTreeBranchNodeSchema,
  BusinessTreeTestNodeSchema,
]);

export const BusinessTreeResponseSchema = z.object({
  businessPathPrefix: BusinessPathSchema,
  nodes: z.array(BusinessTreeNodeSchema),
});

const contract = initContract();

export const createTest = contract.mutation({
  summary: "Create the test.",
  method: "POST",
  path: "/v1/tests",
  body: CreateTestSchema,
  responses: {
    201: TestSchema,
  },
});

export const readTest = contract.query({
  summary: "Read the test by ID.",
  method: "GET",
  path: "/v1/tests/:id",
  pathParams: z.object({
    id: z.string().uuid(),
  }),
  responses: {
    200: TestSchema,
    404: z.object({}),
  },
});

export const findTests = contract.query({
  summary: "Find the tests.",
  method: "GET",
  path: "/v1/tests",
  query: TestFiltersQuerySchema.extend({
    limit: z.coerce
      .number()
      .int()
      .optional()
      .default(PAGINATION_DEFAULTS.limit)
      .describe("The number of items to return."),
    offset: z.coerce
      .number()
      .int()
      .optional()
      .default(PAGINATION_DEFAULTS.offset)
      .describe("The number of items to skip."),
  }),
  responses: {
    200: z.object({
      pagination: z.object({
        total: z.number().int(),
        limit: z.number().int(),
        offset: z.number().int(),
      }),
      items: z.array(TestSchema),
    }),
  },
});

export const findBusinessTree = contract.query({
  summary:
    "Immediate children of a business-path prefix within a filtered test set (lazy tree).",
  method: "GET",
  path: "/v1/tests/business-tree",
  query: TestFiltersQuerySchema.extend({
    businessPathPrefix: BusinessPathSchema.optional().describe(
      "Parent business path to expand. Omit or empty for the root level.",
    ),
    uniqueness: BusinessTreeUniquenessSchema,
  }),
  responses: {
    200: BusinessTreeResponseSchema,
  },
});

export const patchTest = contract.mutation({
  summary: "Patch the test fields.",
  method: "PATCH",
  path: "/v1/tests/:id",
  pathParams: z.object({
    id: z.string().uuid(),
  }),
  body: PatchTestSchema,
  responses: {
    200: TestSchema,
    404: z.object({}),
  },
});

export const deleteTest = contract.mutation({
  summary: "Delete the test by ID.",
  method: "DELETE",
  path: "/v1/tests/:id",
  pathParams: z.object({
    id: z.string().uuid(),
  }),
  body: contract.noBody(),
  responses: {
    204: z.void(),
    404: z.object({}),
  },
});

export const StatusesCountsSchema = z.array(
  z.object({
    entityType: z.enum(["beforeTest", "test", "afterTest"]),
    statusGroupId: z.string().nullable(),
    statusId: z.string().nullable(),
    count: z.number().int(),
  })
);

export const findTestEntitiesCountsByStatuses = contract.query({
  summary:
    "Get the tests counts grouped by status and test entity type.",
  method: "GET",
  path: "/v1/tests/counts/statuses",
  query: z.object({
    launchId: z.string().uuid().optional(),
    distinct: zBoolean(z),
  }),
  responses: {
    200: StatusesCountsSchema,
    404: z.object({}),
  },
});
