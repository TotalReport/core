import { InvalidBehaviorError } from "../errors/errors.js";

const MAX_SEGMENTS = 16;
const MAX_SEGMENT_LENGTH = 128;
const MAX_PATH_LENGTH = 1024;

/**
 * Normalize a business path string for storage and tree prefixes.
 * Empty / whitespace → "". Rejects empty segments and oversized paths.
 */
export const normalizeBehavior = (
  value: string | undefined | null,
): string => {
  if (value == null) {
    return "";
  }

  const trimmed = value.trim().replace(/^\/+|\/+$/g, "");
  if (trimmed.length === 0) {
    return "";
  }

  if (trimmed.length > MAX_PATH_LENGTH) {
    throw new InvalidBehaviorError(
      `Business path must be at most ${MAX_PATH_LENGTH} characters.`,
    );
  }

  const segments = trimmed.split("/");
  if (segments.length > MAX_SEGMENTS) {
    throw new InvalidBehaviorError(
      `Business path must have at most ${MAX_SEGMENTS} segments.`,
    );
  }

  for (const segment of segments) {
    if (segment.length === 0) {
      throw new InvalidBehaviorError(
        "Business path must not contain empty segments.",
      );
    }
    if (segment.length > MAX_SEGMENT_LENGTH) {
      throw new InvalidBehaviorError(
        `Each business path segment must be at most ${MAX_SEGMENT_LENGTH} characters.`,
      );
    }
  }

  return segments.join("/");
};

export const childBehavior = (prefix: string, segment: string): string =>
  prefix === "" ? segment : `${prefix}/${segment}`;

export const likePrefixPattern = (prefix: string): string => {
  const escaped = prefix.replace(/[%_\\]/g, (ch) => `\\${ch}`);
  return `${escaped}/%`;
};
