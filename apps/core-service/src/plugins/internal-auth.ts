import { randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Bearer token for plugin calls to this service's own API. Regenerated on
 * every start and never leaves the process.
 */
export const INTERNAL_TOKEN = randomBytes(32).toString("base64url");

const expected = Buffer.from(INTERNAL_TOKEN);

export const isInternalToken = (token: string): boolean => {
  const actual = Buffer.from(token);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
};
