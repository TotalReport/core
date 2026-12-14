import { extendZodWithOpenApi } from "@anatine/zod-openapi";
import { initContract } from "@ts-rest/core";
import { z } from "zod";
import { AttrQuerySchema, AttributesSchema } from "./attributes.js";
import { PAGINATION_DEFAULTS } from "./defaults.js";

extendZodWithOpenApi(z);

export const CreateLaunchSchema = z.object({
  id: z.string().uuid().describe("Client-provided launch ID (prefer UUIDv7)."),
  title: z.string().min(1).max(256),
  arguments: z
    .string()
    .optional()
    .describe("The arguments which were used to start the run."),
  startedTimestamp: z.coerce.date(),
  finishedTimestamp: z.coerce.date().optional(),
  attributes: AttributesSchema.optional().describe(
    "Custom key=value labels. Omit `key` for a tag analog.",
  ),
});

export const PatchLaunchSchema = z.object({
  title: z.string().min(1).max(256).optional(),
  startedTimestamp: z.coerce.date().optional(),
  finishedTimestamp: z.coerce.date().nullish(),
  attributes: AttributesSchema.optional().describe(
    "Replaces all launch attributes when provided. Empty array clears them.",
  ),
});

export const LaunchSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1).max(256),
  startedTimestamp: z.string().datetime({ offset: true }),
  finishedTimestamp: z.string().datetime({ offset: true }).optional(),
  arguments: z.string().optional(),
  attributes: AttributesSchema,
});

const contract = initContract();

export const createLaunch = contract.mutation({
  summary: "Create the launch.",
  method: "POST",
  path: "/v1/launches",
  body: CreateLaunchSchema,
  responses: {
    201: LaunchSchema,
  },
});

export const readLaunch = contract.query({
  summary: "Read the launch by ID.",
  method: "GET",
  path: "/v1/launches/:id",
  pathParams: z.object({
    id: z.string().uuid(),
  }),
  responses: {
    200: LaunchSchema,
    404: z.object({}),
  },
});

export const findLaunches = contract.query({
  summary: "Find the launches.",
  method: "GET",
  path: "/v1/launches",
  query: z.object({
    limit: z.coerce
      .number()
      .int()
      .optional()
      .default(PAGINATION_DEFAULTS.limit),
    offset: z.coerce
      .number()
      .int()
      .optional()
      .default(PAGINATION_DEFAULTS.offset),
    "title~cnt": z.string().optional().describe("Search by substring in the title."),
    attr: AttrQuerySchema,
  }),
  responses: {
    200: z.object({
      pagination: z.object({
        total: z.number().int(),
        limit: z.number().int(),
        offset: z.number().int(),
      }),
      items: z.array(LaunchSchema),
    }),
  },
});

export const findLaunchesCount = contract.query({
  summary: "Find the launches count.",
  method: "GET",
  path: "/v1/launches/count",
  query: z.object({
  }),
  responses: {
    200: z.object({count: z.number().int()}),
  },
});

export const patchLaunch = contract.mutation({
  summary: "Patch the launch fields.",
  method: "PATCH",
  path: "/v1/launches/:id",
  pathParams: z.object({
    id: z.string().uuid(),
  }),
  body: PatchLaunchSchema,
  responses: {
    200: LaunchSchema,
    404: z.object({}),
  },
});

export const deleteLaunch = contract.mutation({
  summary: "Delete the launch by ID.",
  method: "DELETE",
  path: "/v1/launches/:id",
  pathParams: z.object({
    id: z.string().uuid(),
  }),
  body: contract.noBody(),
  responses: {
    204: z.void(),
    404: z.object({}),
  },
});
