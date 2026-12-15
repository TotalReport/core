import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Request, Response } from "express";

export const openapiSpecPath = fileURLToPath(
  import.meta.resolve("@total-report/core-contract/openapi"),
);

const openapiDocument = readFileSync(openapiSpecPath, "utf8");

export const openapiSchema = (_req: Request, res: Response) => {
  res.type("application/yaml").send(openapiDocument);
};
