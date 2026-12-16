import { createHash } from "node:crypto";

/**
 * Git-style fan-out key: first two hex chars of SHA-256(id) as directory.
 * Uses a hash of the id so UUIDv7 time prefixes do not hot-spot one folder.
 */
export const buildAttachmentStorageKey = (attachmentId: string): string => {
  const idWithoutHyphens = attachmentId.replaceAll("-", "").toLowerCase();
  const hash = createHash("sha256").update(idWithoutHyphens).digest("hex");
  const shard = hash.slice(0, 2);
  return `${shard}/${idWithoutHyphens}`;
};
