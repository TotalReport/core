/**
 * Request `date-time` fields arrive as ISO strings; DAOs expect `Date`.
 * `null` maps to the epoch, matching `new Date(null)`.
 */
export const toDate = (value: string | null): Date => new Date(value ?? 0);

/**
 * Like {@link toDate}, but keeps `null` / `undefined` (e.g. clearing or omitting a field).
 */
export const toOptionalDate = <T extends null | undefined>(
  value: string | T,
): Date | T => (value != null ? new Date(value) : (value as T));
