import { createReadStream } from "node:fs";
import { ValidationError } from "../errors/errors.js";
import type { AttachmentStorageEntity } from "../db/attachment-storages.js";
import { createBlobStore, hasStorageDriver } from "./registry.js";
import { buildAttachmentStorageKey } from "./keys.js";

export type SuccessfulWrite = {
  storageId: string;
  storageKey: string;
};

/**
 * Ordered failover: try enabled stores by priority until put succeeds.
 */
export const writeAttachmentBlob = async (args: {
  attachmentId: string;
  contentType: string;
  contentLength: number;
  filePath: string;
  candidates: AttachmentStorageEntity[];
}): Promise<SuccessfulWrite> => {
  const eligible = args.candidates.filter(
    (storage) =>
      storage.enabled &&
      storage.maxUploadBytes >= args.contentLength &&
      hasStorageDriver(storage.typeId),
  );

  if (eligible.length === 0) {
    throw new ValidationError(
      "No writable attachment storage is available for this file.",
    );
  }

  const storageKey = buildAttachmentStorageKey(args.attachmentId);
  const errors: string[] = [];

  for (const storage of eligible) {
    try {
      const store = createBlobStore(storage.typeId, storage.settings);
      await store.put(storageKey, createReadStream(args.filePath), {
        contentType: args.contentType,
        contentLength: args.contentLength,
      });
      return { storageId: storage.id, storageKey };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unknown storage error.";
      errors.push(`${storage.id}: ${message}`);
      console.error(
        `Attachment write failed for storage "${storage.id}":`,
        error,
      );
      if (!storage.skipOnError) {
        throw new ValidationError(
          `Failed to store attachment on "${storage.id}": ${message}`,
        );
      }
    }
  }

  throw new ValidationError(
    `Failed to store attachment on all candidates: ${errors.join("; ")}`,
  );
};
