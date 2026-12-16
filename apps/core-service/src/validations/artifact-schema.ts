import { Ajv, type ErrorObject, type ValidateFunction } from "ajv";
import { ValidationError } from "../errors/errors.js";

const MAX_PAYLOAD_BYTES = 64 * 1024;

const ajv = new Ajv({
  allErrors: true,
  strict: false,
  validateSchema: true,
});

const compiledBySchema = new WeakMap<object, ValidateFunction>();

/**
 * Ensures a type schema can validate object payloads: compiles, requires
 * root type object, and rejects remote $ref.
 */
export const validateArtifactTypeSchema = (
  schema: Record<string, unknown>,
): void => {
  assertNoRemoteRefs(schema);
  if (schema.type !== "object") {
    throw new ValidationError(
      'Artifact type schema root "type" must be "object".',
    );
  }
  try {
    ajv.compile(schema);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown schema error.";
    throw new ValidationError(`Artifact type schema is invalid: ${message}`);
  }
};

/**
 * Validates a payload against a type schema and enforces the 64 KiB size cap.
 */
export const validateArtifactPayload = (
  schema: Record<string, unknown>,
  payload: Record<string, unknown>,
): void => {
  const size = Buffer.byteLength(JSON.stringify(payload), "utf8");
  if (size > MAX_PAYLOAD_BYTES) {
    throw new ValidationError(
      `Artifact payload exceeds ${MAX_PAYLOAD_BYTES} bytes.`,
    );
  }

  const validate = compileSchema(schema);
  if (!validate(payload)) {
    throw new ValidationError(
      `Artifact payload does not match type schema: ${formatAjvErrors(validate.errors)}`,
    );
  }
};

const compileSchema = (schema: Record<string, unknown>): ValidateFunction => {
  const cached = compiledBySchema.get(schema);
  if (cached !== undefined) {
    return cached;
  }
  assertNoRemoteRefs(schema);
  const validate = ajv.compile(schema);
  compiledBySchema.set(schema, validate);
  return validate;
};

const assertNoRemoteRefs = (value: unknown, path = "$"): void => {
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertNoRemoteRefs(item, `${path}[${index}]`));
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  const record = value as Record<string, unknown>;
  if (typeof record.$ref === "string") {
    const ref = record.$ref;
    if (/^https?:\/\//i.test(ref) || ref.startsWith("//")) {
      throw new ValidationError(
        `Artifact type schema must not use remote $ref at ${path} ($ref="${ref}").`,
      );
    }
  }
  for (const [key, child] of Object.entries(record)) {
    assertNoRemoteRefs(child, `${path}.${key}`);
  }
};

const formatAjvErrors = (errors: ErrorObject[] | null | undefined): string => {
  if (errors === undefined || errors === null || errors.length === 0) {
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
