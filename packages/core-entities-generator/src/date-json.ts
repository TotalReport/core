/** Convert Date values to ISO strings for OpenAPI JSON bodies. */
export const toIso = (
  value: Date | string | null | undefined,
): string | null | undefined => {
  if (value === undefined || value === null) {
    return value;
  }
  return value instanceof Date ? value.toISOString() : value;
};
