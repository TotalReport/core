import { Ajv, type ErrorObject, type ValidateFunction } from "ajv";
import { ValidationError } from "../errors/errors.js";

const ajv = new Ajv({
  allErrors: true,
  strict: false,
  validateSchema: true,
});

const compiledBySchema = new WeakMap<object, ValidateFunction>();

export const validateStorageSettings = (
  schema: Record<string, unknown>,
  settings: Record<string, unknown>,
): void => {
  if (schema.type !== "object") {
    throw new ValidationError(
      'Storage type settings schema root "type" must be "object".',
    );
  }

  const validate = compileSchema(schema);
  if (!validate(settings)) {
    throw new ValidationError(
      `Storage settings do not match type schema: ${formatAjvErrors(validate.errors)}`,
    );
  }
};

const compileSchema = (schema: Record<string, unknown>): ValidateFunction => {
  const cached = compiledBySchema.get(schema);
  if (cached !== undefined) {
    return cached;
  }
  const compiled = ajv.compile(schema);
  compiledBySchema.set(schema, compiled);
  return compiled;
};

const formatAjvErrors = (errors: ErrorObject[] | null | undefined): string => {
  if (errors === null || errors === undefined || errors.length === 0) {
    return "unknown validation error";
  }
  return errors
    .map((error) => `${error.instancePath || "/"} ${error.message ?? ""}`.trim())
    .join("; ");
};
