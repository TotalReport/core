import { ValidationError } from "../errors/errors.js";

/**
 * Parse an `attr` query value: `key=value` or a bare `value` (keyless tag).
 */
export const parseAttrParam = (
  raw: string,
): { key?: string; value: string } => {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    throw new ValidationError("Attribute filter must not be empty.");
  }

  const eqIndex = trimmed.indexOf("=");
  if (eqIndex === -1) {
    return { value: trimmed };
  }

  const key = trimmed.slice(0, eqIndex);
  const value = trimmed.slice(eqIndex + 1);
  if (value.length === 0) {
    throw new ValidationError(
      `Attribute filter "${raw}" must have a non-empty value.`,
    );
  }
  if (key.length === 0) {
    return { value };
  }
  return { key, value };
};

export const parseAttrParams = (
  raw: string | string[] | undefined,
): { key?: string; value: string }[] => {
  if (raw === undefined) {
    return [];
  }
  const values = Array.isArray(raw) ? raw : [raw];
  return values.map(parseAttrParam);
};
