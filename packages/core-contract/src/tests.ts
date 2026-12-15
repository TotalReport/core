import { z } from "zod";
import { AttrQuerySchema, AttributesSchema } from "./attributes.js";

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

export const StatusesCountsSchema = z.array(
  z.object({
    entityType: z.enum(["beforeTest", "test", "afterTest"]),
    statusGroupId: z.string().nullable(),
    statusId: z.string().nullable(),
    count: z.number().int(),
  }),
);

/** @deprecated Prefer OpenAPI-generated types; kept for shared domain filters. */
export const TestFiltersQuerySchema = z.object({
  "title~cnt": z
    .string()
    .optional()
    .describe("The title of the test entity contains the string."),
  attr: AttrQuerySchema,
  entityTypes: z.array(z.enum(["beforeTest", "test", "afterTest"])).optional(),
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

/** @deprecated Prefer OpenAPI-generated CreateTest types. */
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
  correlationId: z.string().uuid().optional(),
  argumentsHash: z.string().optional(),
  externalArgumentsHash: z.string().optional(),
  attributes: AttributesSchema.optional(),
  businessPath: BusinessPathSchema.optional(),
});
