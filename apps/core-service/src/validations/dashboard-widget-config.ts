import { Ajv, type ErrorObject, type ValidateFunction } from "ajv";
import { ValidationError } from "../errors/errors.js";

const ajv = new Ajv({
  allErrors: true,
  strict: false,
  validateSchema: true,
});

const compiledBySchema = new WeakMap<object, ValidateFunction>();

/**
 * Validates a dashboard widget config against the widget type configSchema.
 */
export const validateDashboardWidgetConfig = (
  configSchema: Record<string, unknown>,
  config: unknown,
): void => {
  if (config === null || typeof config !== "object" || Array.isArray(config)) {
    throw new ValidationError("Widget config must be a JSON object.");
  }

  if (configSchema.type !== "object") {
    throw new ValidationError(
      'Widget type config schema root "type" must be "object".',
    );
  }

  const validate = compileSchema(configSchema);
  if (!validate(config)) {
    throw new ValidationError(
      `Widget config does not match type schema: ${formatAjvErrors(validate.errors)}`,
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
    .map((error) => {
      const instancePath =
        error.instancePath.length > 0 ? error.instancePath : "/";
      return `${instancePath} ${error.message ?? "is invalid"}`;
    })
    .join("; ");
};
