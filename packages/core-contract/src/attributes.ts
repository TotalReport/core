import { z } from "zod";

/**
 * Custom searchable label on a launch or test.
 * `key` may be omitted; `value` is always required.
 */
export const AttributeSchema = z.object({
  key: z
    .string()
    .min(1)
    .max(256)
    .optional()
    .describe("Attribute key. Omit for a value-only tag analog."),
  value: z.string().min(1).max(256).describe("Attribute value. Required."),
});

export type Attribute = z.infer<typeof AttributeSchema>;

export const AttributesSchema = z.array(AttributeSchema);

/**
 * Query filter: `key=value` or a bare `value` (matches a keyless attribute).
 * Repeated params are AND-ed (the entity must have every listed attribute).
 */
export const AttrQuerySchema = z
  .union([z.string(), z.array(z.string())])
  .transform((value) => (Array.isArray(value) ? value : [value]))
  .optional()
  .describe(
    'Filter by attributes. Use `key=value` or a bare `value` (tag analog). Repeated values are AND-ed.',
  );
