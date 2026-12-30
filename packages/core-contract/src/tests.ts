import { z } from "zod";
import { AttrQuerySchema, AttributesSchema } from "./attributes.js";

/**
 * Slash-separated business ancestry (e.g. "Checkout/Cart").
 * Empty string = no business path (top-level leaf in the business tree).
 * Segments must not contain "/"; empty segments are rejected by the service.
 */
export const BehaviorSchema = z
  .string()
  .max(1024)
  .describe(
    'Slash-separated business path (e.g. "Checkout/Cart"). Empty = none.',
  );

export const TestUniquenessValues = [
  "none",
  "testCaseId",
  "params",
  "overall",
] as const;
export type TestUniqueness = (typeof TestUniquenessValues)[number];

export const TestUniquenessSchema = z
  .enum(TestUniquenessValues)
  .default("none")
  .describe(
    "Deduping mode. none = every matching entity; testCaseId = testCaseId only; params = testCaseId+parametersHash; overall also includes externalParametersHash.",
  );

export const BehaviorsTreeUniquenessValues = [
  "testCaseId",
  "params",
  "overall",
] as const;
export type BehaviorsTreeUniqueness =
  (typeof BehaviorsTreeUniquenessValues)[number];

export const BehaviorsTreeUniquenessSchema = z
  .enum(BehaviorsTreeUniquenessValues)
  .default("params")
  .describe(
    "Deduping mode for the unpaginated tree. testCaseId = testCaseId only; params = testCaseId+parametersHash; overall also includes externalParametersHash.",
  );

export const BehaviorsTreeBranchNodeSchema = z.object({
  type: z.literal("branch"),
  name: z.string(),
  behavior: BehaviorSchema,
  statusCounts: z.record(z.string(), z.number().int()),
  hasChildren: z.boolean(),
});

export const BehaviorsTreeTestNodeSchema = z.object({
  type: z.literal("test"),
  name: z.string(),
  behavior: BehaviorSchema,
  testId: z.string().uuid(),
  launchId: z.string().uuid(),
  statusId: z.string().optional(),
  entityType: z.enum(["setup", "test", "teardown"]),
});

export const BehaviorsTreeNodeSchema = z.discriminatedUnion("type", [
  BehaviorsTreeBranchNodeSchema,
  BehaviorsTreeTestNodeSchema,
]);

export const BehaviorsTreeResponseSchema = z.object({
  behaviorPrefix: BehaviorSchema,
  nodes: z.array(BehaviorsTreeNodeSchema),
});

export const StatusesCountsSchema = z.array(
  z.object({
    entityType: z.enum(["setup", "test", "teardown"]),
    statusGroupId: z.string().nullable(),
    statusId: z.string().nullable(),
    count: z.number().int(),
  }),
);

/** @deprecated Prefer OpenAPI-generated types; kept for shared domain filters. */
export const TestFiltersQuerySchema = z.object({
  "name~cnt": z
    .string()
    .optional()
    .describe("The title of the test entity contains the string."),
  attr: AttrQuerySchema,
  entityTypes: z.array(z.enum(["setup", "test", "teardown"])).optional(),
  launchId: z
    .string()
    .uuid()
    .optional()
    .describe("The launch ID the tests belong to."),
  statusIds: z.array(z.coerce.string()).optional(),
  testCaseId: z.coerce
    .string()
    .uuid()
    .optional()
    .describe("The correlation ID the tests have."),
  parametersHash: z.coerce
    .string()
    .optional()
    .describe("The parameters hash the tests have."),
  externalParametersHash: z.coerce
    .string()
    .optional()
    .describe("The external parameters hash the tests have."),
  uniqueness: TestUniquenessSchema,
});

/** @deprecated Prefer OpenAPI-generated CreateTest types. */
export const CreateTestSchema = z.object({
  id: z.string().uuid().describe("Client-provided test ID (must be UUIDv7)."),
  launchId: z.string().uuid(),
  entityType: z.enum(["setup", "test", "teardown"]),
  title: z.string().min(1).max(256),
  startedTimestamp: z.coerce.date(),
  finishedTimestamp: z.coerce.date().optional(),
  statusId: z.string().optional(),
  parameters: z
    .array(
      z.object({
        name: z.string(),
        type: z.string(),
        value: z.string().nullable(),
      }),
    )
    .optional(),
  externalParameters: z
    .array(
      z.object({
        name: z.string(),
        type: z.string(),
        value: z.string().nullable(),
      }),
    )
    .optional(),
  testCaseId: z.string().uuid().optional(),
  parametersHash: z.string().optional(),
  externalParametersHash: z.string().optional(),
  attributes: AttributesSchema.optional(),
  behavior: BehaviorSchema.optional(),
});
