/**
 * One-shot / maintenance helper: enrich dumped OpenAPI with operationIds
 * and write openapi.yaml (source of truth going forward).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse, stringify } from "yaml";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const jsonPath = join(root, "openapi/openapi.json");
const yamlPath = join(root, "openapi/openapi.yaml");

/** path + METHOD -> operationId (matches former ts-rest contract keys) */
const OPERATION_IDS = {
  "GET /healthcheck": "healthCheck",
  "POST /v1/launches": "createLaunch",
  "GET /v1/launches": "findLaunches",
  "GET /v1/launches/count": "findLaunchesCount",
  "GET /v1/launches/{id}": "readLaunch",
  "PATCH /v1/launches/{id}": "patchLaunch",
  "DELETE /v1/launches/{id}": "deleteLaunch",
  "POST /v1/tests": "createTest",
  "GET /v1/tests": "findTests",
  "GET /v1/tests/business-tree": "findBusinessTree",
  "GET /v1/tests/counts/statuses": "findTestEntitiesCountsByStatuses",
  "GET /v1/tests/{id}": "readTest",
  "PATCH /v1/tests/{id}": "patchTest",
  "DELETE /v1/tests/{id}": "deleteTest",
  "POST /v1/test-steps": "createTestStep",
  "GET /v1/test-steps": "findTestSteps",
  "GET /v1/test-steps/{id}": "readTestStep",
  "PATCH /v1/test-steps/{id}": "patchTestStep",
  "DELETE /v1/test-steps/{id}": "deleteTestStep",
  "GET /v1/test-status-groups": "findTestStatusGroups",
  "GET /v1/test-statuses": "findTestStatuses",
  "GET /v1/test-status-groups/{id}": "readTestStatusGroup",
  "GET /v1/test-statuses/{id}": "readTestStatus",
  "POST /v1/auth/register": "register",
  "POST /v1/auth/login": "login",
  "POST /v1/auth/refresh": "refreshToken",
  "POST /v1/auth/logout": "logout",
  "GET /v1/auth/me": "me",
  "GET /v1/auth/oauth2/callback": "oauthCallback",
  "GET /v1/auth/providers": "getProviders",
};

const doc = JSON.parse(readFileSync(jsonPath, "utf8"));
doc.openapi = "3.0.3";
doc.info = {
  title: "Total Report API",
  version: "1.0.0",
  description:
    "Contract source of truth for Total Report. Edit this document; regenerate clients with `pnpm generate`.",
};

for (const [path, methods] of Object.entries(doc.paths ?? {})) {
  for (const [method, operation] of Object.entries(methods)) {
    if (method.startsWith("x-") || typeof operation !== "object") continue;
    const key = `${method.toUpperCase()} ${path}`;
    const operationId = OPERATION_IDS[key];
    if (!operationId) {
      throw new Error(`Missing operationId mapping for ${key}`);
    }
    operation.operationId = operationId;
  }
}

writeFileSync(yamlPath, stringify(doc, { lineWidth: 100 }));
console.log(`Wrote ${yamlPath}`);
