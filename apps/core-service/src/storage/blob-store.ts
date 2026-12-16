import type { Readable } from "node:stream";

export type BlobPutOptions = {
  contentType: string;
  contentLength: number;
};

export type BlobGetResult = {
  stream: Readable;
  contentType?: string;
  contentLength?: number;
};

export interface BlobStore {
  put(
    key: string,
    body: Readable,
    opts: BlobPutOptions,
  ): Promise<void>;
  get(key: string): Promise<BlobGetResult>;
  delete(key: string): Promise<void>;
}

export type StorageDriver = {
  id: string;
  title: string;
  settingsSchema: Record<string, unknown>;
  create(settings: Record<string, unknown>): BlobStore;
};
