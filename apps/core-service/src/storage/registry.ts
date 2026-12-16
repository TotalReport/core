import { DEFAULT_ATTACHMENT_STORAGE_TYPES } from "@total-report/core-schema/constants";
import { ValidationError } from "../errors/errors.js";
import type { BlobStore, StorageDriver } from "./blob-store.js";
import { FilesystemBlobStore } from "./filesystem-store.js";

const filesystemType = DEFAULT_ATTACHMENT_STORAGE_TYPES.FILESYSTEM;

const drivers = new Map<string, StorageDriver>([
  [
    filesystemType.id,
    {
      id: filesystemType.id,
      title: filesystemType.title,
      settingsSchema: filesystemType.settingsSchema,
      create: (settings) => new FilesystemBlobStore(settings),
    },
  ],
]);

export const listStorageDrivers = (): StorageDriver[] =>
  [...drivers.values()];

export const getStorageDriver = (
  typeId: string,
): StorageDriver | undefined => drivers.get(typeId);

export const requireStorageDriver = (typeId: string): StorageDriver => {
  const driver = drivers.get(typeId);
  if (driver === undefined) {
    throw new ValidationError(
      `No storage driver registered for type "${typeId}".`,
    );
  }
  return driver;
};

export const createBlobStore = (
  typeId: string,
  settings: Record<string, unknown>,
): BlobStore => requireStorageDriver(typeId).create(settings);

export const hasStorageDriver = (typeId: string): boolean =>
  drivers.has(typeId);
