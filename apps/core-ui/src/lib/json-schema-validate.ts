import { Ajv, type ErrorObject } from 'ajv';

const ajv = new Ajv({
  allErrors: true,
  strict: false,
  validateSchema: true,
});

export type JsonSchemaValidationResult =
  | { ok: true; value: Record<string, unknown> }
  | { ok: false; error: string };

/**
 * Parse JSON text and validate against a JSON Schema (object root).
 */
export const parseAndValidateJsonObject = (
  text: string,
  schema: Record<string, unknown> | undefined,
): JsonSchemaValidationResult => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    const detail =
      error instanceof SyntaxError ? error.message : 'Unknown parse error.';
    return {
      ok: false,
      error: `Config is not valid JSON: ${detail}`,
    };
  }

  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Widget config must be a JSON object.' };
  }

  const value = parsed as Record<string, unknown>;
  if (schema === undefined) {
    return { ok: true, value };
  }

  try {
    const validate = ajv.compile(schema);
    if (!validate(value)) {
      return {
        ok: false,
        error: `Widget config does not match type schema: ${formatAjvErrors(validate.errors)}`,
      };
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unknown schema error.';
    return { ok: false, error: `Type schema is invalid: ${message}` };
  }

  return { ok: true, value };
};

const formatAjvErrors = (errors: ErrorObject[] | null | undefined): string => {
  if (errors === null || errors === undefined || errors.length === 0) {
    return 'unknown validation error';
  }
  return errors
    .map(error => {
      const instancePath =
        error.instancePath.length > 0 ? error.instancePath : '/';
      return `${instancePath} ${error.message ?? 'is invalid'}`;
    })
    .join('; ');
};

export const mutationErrorMessage = (error: unknown): string => {
  if (typeof error === 'object' && error !== null) {
    const record = error as { message?: unknown; error?: unknown };
    if (typeof record.message === 'string' && record.message.length > 0) {
      return record.message;
    }
    if (
      typeof record.error === 'object' &&
      record.error !== null &&
      typeof (record.error as { message?: unknown }).message === 'string'
    ) {
      return (record.error as { message: string }).message;
    }
  }
  if (error instanceof Error && error.message.length > 0) {
    return error.message;
  }
  return 'Request failed.';
};
