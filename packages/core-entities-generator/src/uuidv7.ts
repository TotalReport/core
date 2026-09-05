import { v7 as uuidv7 } from "uuid";

/**
 * Generates a UUIDv7 string for client-provided entity IDs
 * (launches, tests, steps).
 */
export function newUuidV7(): string {
  return uuidv7();
}
