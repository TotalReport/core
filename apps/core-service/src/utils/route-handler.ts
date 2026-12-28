import type { Request, RequestHandler } from "express";
import { mkdir, writeFile } from "node:fs/promises";
import type { IncomingHttpHeaders } from "node:http";
import os from "node:os";
import path from "node:path";
import type { Readable } from "node:stream";
import { randomUUID } from "node:crypto";

/**
 * Request shape of a generated `*Data` type from `@total-report/core-contract/client/types`.
 */
type OperationData = {
  body?: unknown;
  path?: unknown;
  query?: unknown;
};

export type UploadedFile = {
  path: string;
  originalname: string;
  mimetype: string;
  size: number;
  /** When true, caller should delete path after use. */
  ephemeral?: boolean;
};

export type RouteRequest<TData extends OperationData = OperationData> = {
  body: NonNullable<TData["body"]>;
  params: NonNullable<TData["path"]>;
  query: NonNullable<TData["query"]>;
  headers: IncomingHttpHeaders;
  file?: UploadedFile;
  userId?: number;
};

export const requireUserId = (userId: number | undefined): number => {
  if (userId === undefined) {
    throw new Error("Authenticated user is required.");
  }
  return userId;
};

export type RouteResponse = {
  status: number;
  body?: unknown;
  headers?: Record<string, string>;
  stream?: Readable;
};

export type RouteHandler<TData extends OperationData = OperationData> = (
  request: RouteRequest<TData>,
) => Promise<RouteResponse>;

type MulterLikeFile = {
  path?: string;
  buffer?: Buffer;
  originalname?: string;
  mimetype?: string;
  size?: number;
};

const normalizeMulterFile = async (
  file: MulterLikeFile,
): Promise<UploadedFile> => {
  const originalname = file.originalname ?? "upload";
  const mimetype = file.mimetype ?? "application/octet-stream";
  if (typeof file.path === "string" && file.path.length > 0) {
    return {
      path: file.path,
      originalname,
      mimetype,
      size: file.size ?? 0,
    };
  }
  if (file.buffer !== undefined) {
    const dir = path.join(os.tmpdir(), "total-report-uploads");
    await mkdir(dir, { recursive: true });
    const tempPath = path.join(dir, `${randomUUID()}-${originalname}`);
    await writeFile(tempPath, file.buffer);
    return {
      path: tempPath,
      originalname,
      mimetype,
      size: file.size ?? file.buffer.byteLength,
      ephemeral: true,
    };
  }
  throw new Error("Uploaded file has neither path nor buffer.");
};

const extractMulterFile = (req: Request): MulterLikeFile | undefined => {
  const anyReq = req as Request & {
    file?: MulterLikeFile;
    files?: MulterLikeFile[] | Record<string, MulterLikeFile | MulterLikeFile[]>;
  };

  if (anyReq.file !== undefined) {
    return anyReq.file;
  }

  const files = anyReq.files;
  if (files === undefined) {
    return undefined;
  }
  if (Array.isArray(files)) {
    return files[0];
  }

  const named = files.file;
  if (Array.isArray(named)) {
    return named[0];
  }
  return named;
};

/**
 * Adapts a route handler to Express. Requests must already be validated
 * (and query params coerced) by `express-openapi-validator`.
 */
export const wrapRoute =
  <TData extends OperationData>(
    handler: RouteHandler<TData>,
  ): RequestHandler =>
  async (req, res, next) => {
    try {
      const rawFile = extractMulterFile(req);
      const file =
        rawFile === undefined ? undefined : await normalizeMulterFile(rawFile);

      const { status, body, headers, stream } = await handler({
        body: req.body,
        params: req.params,
        query: req.query,
        headers: req.headers,
        file,
        userId: (req as Request & { user?: { sub?: number } }).user?.sub,
      } as RouteRequest<TData>);

      if (headers !== undefined) {
        for (const [key, value] of Object.entries(headers)) {
          res.setHeader(key, value);
        }
      }

      if (stream !== undefined) {
        res.status(status);
        stream.pipe(res);
        return;
      }

      if (body === undefined || status === 204) {
        res.status(status).end();
      } else {
        res.status(status).json(body);
      }
    } catch (error) {
      next(error);
    }
  };
