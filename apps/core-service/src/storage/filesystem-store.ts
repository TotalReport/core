import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, unlink } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import type { Readable } from "node:stream";
import { ValidationError } from "../errors/errors.js";
import type { BlobGetResult, BlobPutOptions, BlobStore } from "./blob-store.js";

export class FilesystemBlobStore implements BlobStore {
  private readonly basePath: string;

  constructor(settings: Record<string, unknown>) {
    const raw = settings.path;
    if (typeof raw !== "string" || raw.trim().length === 0) {
      throw new ValidationError(
        'Filesystem storage settings require a non-empty "path".',
      );
    }
    this.basePath = path.resolve(raw.trim());
  }

  async put(
    key: string,
    body: Readable,
    _opts: BlobPutOptions,
  ): Promise<void> {
    const filePath = this.resolveKey(key);
    await mkdir(path.dirname(filePath), { recursive: true });
    await pipeline(body, createWriteStream(filePath));
  }

  async get(key: string): Promise<BlobGetResult> {
    const filePath = this.resolveKey(key);
    return { stream: createReadStream(filePath) };
  }

  async delete(key: string): Promise<void> {
    const filePath = this.resolveKey(key);
    try {
      await unlink(filePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        return;
      }
      throw error;
    }
  }

  private resolveKey(key: string): string {
    const normalized = key.replaceAll("\\", "/");
    if (
      normalized.includes("..") ||
      path.isAbsolute(normalized) ||
      normalized.startsWith("/")
    ) {
      throw new ValidationError("Invalid storage key.");
    }
    const resolved = path.resolve(this.basePath, normalized);
    if (
      resolved !== this.basePath &&
      !resolved.startsWith(this.basePath + path.sep)
    ) {
      throw new ValidationError("Invalid storage key.");
    }
    return resolved;
  }
}
