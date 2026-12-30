import { v7 as uuidv7 } from "uuid";
import { ValidationError } from "../errors/errors.js";

/**
 * OpenAPI already requires `format: uuid`. This checks the version nibble is 7.
 */
export const assertUuidV7 = (id: string, fieldName = "id"): void => {
  if (id.length !== 36 || id[14] !== "7") {
    throw new ValidationError(`${fieldName} must be a UUIDv7.`);
  }
};

export const newUuidV7 = (): string => uuidv7();
