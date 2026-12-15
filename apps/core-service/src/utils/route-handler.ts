import type { RequestHandler } from "express";
import type { IncomingHttpHeaders } from "node:http";

/**
 * Request shape of a generated `*Data` type from `@total-report/core-contract/client/types`.
 */
type OperationData = {
  body?: unknown;
  path?: unknown;
  query?: unknown;
};

export type RouteRequest<TData extends OperationData = OperationData> = {
  body: NonNullable<TData["body"]>;
  params: NonNullable<TData["path"]>;
  query: NonNullable<TData["query"]>;
  headers: IncomingHttpHeaders;
};

export type RouteResponse = {
  status: number;
  body?: unknown;
};

export type RouteHandler<TData extends OperationData = OperationData> = (
  request: RouteRequest<TData>,
) => Promise<RouteResponse>;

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
      const { status, body } = await handler({
        body: req.body,
        params: req.params,
        query: req.query,
        headers: req.headers,
      } as RouteRequest<TData>);

      if (body === undefined || status === 204) {
        res.status(status).end();
      } else {
        res.status(status).json(body);
      }
    } catch (error) {
      next(error);
    }
  };
