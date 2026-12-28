import bodyParser from "body-parser";
import cors from "cors";
import express, { NextFunction, Request, Response } from "express";
import * as OpenApiValidator from "express-openapi-validator";
import multer, { MulterError } from "multer";
import { ConflictError, NotFoundError, ValidationError } from "./errors/errors.js";
import { healthCheckRoute, setApiStarted } from "./routes/healthcheck.js";
import {
  createLaunchRoute,
  deleteLaunchRoute,
  findLaunchesCountRoute,
  findLaunchesRoute,
  patchLaunchRoute,
  readLaunchRoute,
} from "./routes/launches.js";
import { openapiSchema, openapiSpecPath } from "./routes/openapi_schema.js";
import {
  findLaunchAttributeKeysRoute,
  findLaunchAttributeValuesRoute,
  findTestArtifactAttributeKeysRoute,
  findTestArtifactAttributeValuesRoute,
  findTestAttributeKeysRoute,
  findTestAttributeValuesRoute,
} from "./routes/attribute-suggestions.js";
import { authMiddleware } from "./middleware/auth.js";
import { findUsersRoute, readUserRoute } from "./routes/users.js";
import {
  createArtifactTypeRoute,
  deleteArtifactTypeRoute,
  findArtifactTypesRoute,
  patchArtifactTypeRoute,
  readArtifactTypeRoute,
} from "./routes/artifact-types.js";
import {
  createCodeLanguageRoute,
  deleteCodeLanguageRoute,
  findCodeLanguagesRoute,
  patchCodeLanguageRoute,
  readCodeLanguageRoute,
} from "./routes/code-languages.js";
import {
  createTestArtifactRoute,
  deleteTestArtifactRoute,
  findTestArtifactsRoute,
  readTestArtifactRoute,
} from "./routes/test-artifacts.js";
import {
  findAttachmentStorageTypesRoute,
  readAttachmentStorageTypeRoute,
} from "./routes/attachment-storage-types.js";
import {
  createAttachmentStorageRoute,
  deleteAttachmentStorageRoute,
  findAttachmentStoragesRoute,
  patchAttachmentStorageRoute,
  readAttachmentStorageRoute,
} from "./routes/attachment-storages.js";
import {
  createTestAttachmentRoute,
  deleteTestAttachmentRoute,
  findTestAttachmentsRoute,
  readTestAttachmentContentRoute,
  readTestAttachmentRoute,
} from "./routes/test-attachments.js";
import {
  findTestStatusGroupsRoute,
  findTestStatusesRoute,
  readTestStatusGroupRoute,
  readTestStatusRoute,
} from "./routes/statuses.js";
import {
  registerRoute,
  loginRoute,
  refreshTokenRoute,
  logoutRoute,
  meRoute,
  oauthCallbackRoute,
  getProvidersRoute,
} from "./routes/auth.js";
import {
  countIssuesBySeverityRoute,
  findIssuesRoute,
  findTestIssuesRoute,
  patchIssueRoute,
  patchTestIssueRoute,
  readIssueRoute,
  reportTestIssueRoute,
} from "./routes/issues.js";
import {
  createTestErrorRoute,
  deleteTestErrorRoute,
  findTestErrorsRoute,
  readTestErrorRoute,
} from "./routes/test-errors.js";
import {
  createTestStepRoute,
  deleteTestStepRoute,
  findTestStepsRoute,
  patchTestStepRoute,
  readTestStepRoute,
} from "./routes/test-steps.js";
import {
  createTestRoute,
  deleteTestRoute,
  findBehaviorsRoute,
  findPackagesRoute,
  findTestEntitiesCountsByStatusesRoute,
  findTestsRoute,
  patchTestRoute,
  readTestRoute,
} from "./routes/tests.js";
import {
  findDashboardWidgetTypesRoute,
  readDashboardWidgetTypeRoute,
} from "./routes/dashboard-widget-types.js";
import {
  createDashboardWidgetRoute,
  createDashboardRoute,
  deleteDashboardWidgetRoute,
  deleteDashboardRoute,
  findDashboardsRoute,
  moveDashboardWidgetRoute,
  patchDashboardWidgetRoute,
  patchDashboardRoute,
  readDashboardWidgetRoute,
  readDashboardRoute,
  recalculateDashboardWidgetRoute,
  recalculateDashboardRoute,
  updateDashboardLayoutRoute,
} from "./routes/dashboards.js";
import {
  createPluginRoute,
  findPluginsRoute,
  installPluginRoute,
  pluginUiFilesHandler,
  readPluginRoute,
  readPluginUninstallImpactRoute,
  uninstallPluginRoute,
} from "./routes/plugins.js";
import {
  createSavedFilterRoute,
  deleteSavedFilterRoute,
  findSavedFiltersRoute,
  patchSavedFilterRoute,
  readSavedFilterRoute,
} from "./routes/saved-filters.js";
import { wrapRoute } from "./utils/route-handler.js";

const { urlencoded, json } = bodyParser;

const app = express();

app.use(cors());
app.use(urlencoded({ extended: false }));
const defaultJson = json();
const savedFilterJson = json({ limit: "10mb" });
const isSavedFilterWrite = (req: express.Request): boolean =>
  (req.method === "POST" || req.method === "PATCH") &&
  /^\/v1\/saved-filters(\/[^/]+)?\/?$/.test(req.path);

// Saved filters may contain many test ids. Parse those bodies after authentication.
app.use((req, res, next) => {
  if (isSavedFilterWrite(req)) {
    next();
    return;
  }
  defaultJson(req, res, next);
});

app.get("/openapi", openapiSchema);

// Authenticate requests for protected endpoints (whitelist openapi, healthcheck, auth, and plugin UI static assets)
app.use(authMiddleware);
app.use((req, res, next) => {
  if (isSavedFilterWrite(req)) {
    savedFilterJson(req, res, next);
    return;
  }
  next();
});

const attachmentUpload = multer({ storage: multer.memoryStorage() });
const pluginUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: Number(process.env.PLUGIN_MAX_UPLOAD_BYTES) || 52_428_800,
  },
});
// Multer must run before openapi-validator so the multipart stream is still available.
app.post("/v1/test-attachments", attachmentUpload.single("file"));
app.post("/v1/plugins", pluginUpload.single("file"));

app.get("/v1/plugins/:id/:version/ui/*", pluginUiFilesHandler);

// Query/path params are always type-coerced (e.g. limit/offset to numbers, defaults applied);
// `coerceTypes` would additionally coerce JSON bodies, so it stays off.
app.use(
  OpenApiValidator.middleware({
    apiSpec: openapiSpecPath,
    validateRequests: {
      allowUnknownQueryParameters: true,
    },
    validateResponses: false,
    ignoreUndocumented: true,
    fileUploader: false,
  }),
);

app.get("/healthcheck", wrapRoute(healthCheckRoute));

app.post("/v1/launches", wrapRoute(createLaunchRoute));
app.get("/v1/launches", wrapRoute(findLaunchesRoute));
app.get("/v1/launches/count", wrapRoute(findLaunchesCountRoute));
app.get(
  "/v1/launches/attributes/keys",
  wrapRoute(findLaunchAttributeKeysRoute),
);
app.get(
  "/v1/launches/attributes/values",
  wrapRoute(findLaunchAttributeValuesRoute),
);
app.get("/v1/launches/:id", wrapRoute(readLaunchRoute));
app.patch("/v1/launches/:id", wrapRoute(patchLaunchRoute));
app.delete("/v1/launches/:id", wrapRoute(deleteLaunchRoute));

app.post("/v1/tests", wrapRoute(createTestRoute));
app.get("/v1/tests", wrapRoute(findTestsRoute));
app.get("/v1/tests/behaviors", wrapRoute(findBehaviorsRoute));
app.get("/v1/tests/packages", wrapRoute(findPackagesRoute));
app.get("/v1/tests/attributes/keys", wrapRoute(findTestAttributeKeysRoute));
app.get(
  "/v1/tests/attributes/values",
  wrapRoute(findTestAttributeValuesRoute),
);
app.get(
  "/v1/tests/counts/statuses",
  wrapRoute(findTestEntitiesCountsByStatusesRoute),
);
app.get("/v1/tests/:id", wrapRoute(readTestRoute));
app.patch("/v1/tests/:id", wrapRoute(patchTestRoute));
app.delete("/v1/tests/:id", wrapRoute(deleteTestRoute));

app.get("/v1/saved-filters", wrapRoute(findSavedFiltersRoute));
app.post("/v1/saved-filters", wrapRoute(createSavedFilterRoute));
app.get("/v1/saved-filters/:id", wrapRoute(readSavedFilterRoute));
app.patch("/v1/saved-filters/:id", wrapRoute(patchSavedFilterRoute));
app.delete("/v1/saved-filters/:id", wrapRoute(deleteSavedFilterRoute));

app.post("/v1/test-steps", wrapRoute(createTestStepRoute));
app.get("/v1/test-steps", wrapRoute(findTestStepsRoute));
app.get("/v1/test-steps/:id", wrapRoute(readTestStepRoute));
app.patch("/v1/test-steps/:id", wrapRoute(patchTestStepRoute));
app.delete("/v1/test-steps/:id", wrapRoute(deleteTestStepRoute));

app.get("/v1/artifact-types", wrapRoute(findArtifactTypesRoute));
app.post("/v1/artifact-types", wrapRoute(createArtifactTypeRoute));
app.get("/v1/artifact-types/:id", wrapRoute(readArtifactTypeRoute));
app.patch("/v1/artifact-types/:id", wrapRoute(patchArtifactTypeRoute));
app.delete("/v1/artifact-types/:id", wrapRoute(deleteArtifactTypeRoute));

app.post("/v1/test-artifacts", wrapRoute(createTestArtifactRoute));
app.get("/v1/test-artifacts", wrapRoute(findTestArtifactsRoute));
app.get(
  "/v1/test-artifacts/attributes/keys",
  wrapRoute(findTestArtifactAttributeKeysRoute),
);
app.get(
  "/v1/test-artifacts/attributes/values",
  wrapRoute(findTestArtifactAttributeValuesRoute),
);
app.get("/v1/test-artifacts/:id", wrapRoute(readTestArtifactRoute));
app.delete("/v1/test-artifacts/:id", wrapRoute(deleteTestArtifactRoute));

app.get(
  "/v1/attachment-storage-types",
  wrapRoute(findAttachmentStorageTypesRoute),
);
app.get(
  "/v1/attachment-storage-types/:id",
  wrapRoute(readAttachmentStorageTypeRoute),
);

app.get("/v1/attachment-storages", wrapRoute(findAttachmentStoragesRoute));
app.post("/v1/attachment-storages", wrapRoute(createAttachmentStorageRoute));
app.get("/v1/attachment-storages/:id", wrapRoute(readAttachmentStorageRoute));
app.patch("/v1/attachment-storages/:id", wrapRoute(patchAttachmentStorageRoute));
app.delete(
  "/v1/attachment-storages/:id",
  wrapRoute(deleteAttachmentStorageRoute),
);

app.post("/v1/test-attachments", wrapRoute(createTestAttachmentRoute));
app.get("/v1/test-attachments", wrapRoute(findTestAttachmentsRoute));
app.get("/v1/test-attachments/:id", wrapRoute(readTestAttachmentRoute));
app.get(
  "/v1/test-attachments/:id/content",
  wrapRoute(readTestAttachmentContentRoute),
);
app.delete("/v1/test-attachments/:id", wrapRoute(deleteTestAttachmentRoute));

app.get("/v1/code-languages", wrapRoute(findCodeLanguagesRoute));
app.post("/v1/code-languages", wrapRoute(createCodeLanguageRoute));
app.get("/v1/code-languages/:id", wrapRoute(readCodeLanguageRoute));
app.patch("/v1/code-languages/:id", wrapRoute(patchCodeLanguageRoute));
app.delete("/v1/code-languages/:id", wrapRoute(deleteCodeLanguageRoute));

app.get("/v1/test-status-groups", wrapRoute(findTestStatusGroupsRoute));
app.get("/v1/test-statuses", wrapRoute(findTestStatusesRoute));
app.get("/v1/test-status-groups/:id", wrapRoute(readTestStatusGroupRoute));
app.get("/v1/test-statuses/:id", wrapRoute(readTestStatusRoute));

app.get("/v1/dashboard-widget-types", wrapRoute(findDashboardWidgetTypesRoute));
app.get(
  "/v1/dashboard-widget-types/:id",
  wrapRoute(readDashboardWidgetTypeRoute),
);

app.get("/v1/users", wrapRoute(findUsersRoute));
app.get("/v1/users/:id", wrapRoute(readUserRoute));

app.get("/v1/plugins", wrapRoute(findPluginsRoute));
app.post("/v1/plugins", wrapRoute(createPluginRoute));
app.get("/v1/plugins/:id", wrapRoute(readPluginRoute));
app.delete("/v1/plugins/:id", wrapRoute(uninstallPluginRoute));
app.post("/v1/plugins/:id/install", wrapRoute(installPluginRoute));
app.get(
  "/v1/plugins/:id/uninstall-impact",
  wrapRoute(readPluginUninstallImpactRoute),
);

app.get("/v1/dashboards", wrapRoute(findDashboardsRoute));
app.post("/v1/dashboards", wrapRoute(createDashboardRoute));
app.get("/v1/dashboards/:id", wrapRoute(readDashboardRoute));
app.patch("/v1/dashboards/:id", wrapRoute(patchDashboardRoute));
app.delete("/v1/dashboards/:id", wrapRoute(deleteDashboardRoute));
app.put("/v1/dashboards/:id/layout", wrapRoute(updateDashboardLayoutRoute));
app.post(
  "/v1/dashboards/:id/recalculate",
  wrapRoute(recalculateDashboardRoute),
);
app.post(
  "/v1/dashboards/:dashboardId/widgets",
  wrapRoute(createDashboardWidgetRoute),
);
app.get(
  "/v1/dashboards/:dashboardId/widgets/:widgetId",
  wrapRoute(readDashboardWidgetRoute),
);
app.patch(
  "/v1/dashboards/:dashboardId/widgets/:widgetId",
  wrapRoute(patchDashboardWidgetRoute),
);
app.delete(
  "/v1/dashboards/:dashboardId/widgets/:widgetId",
  wrapRoute(deleteDashboardWidgetRoute),
);
app.post(
  "/v1/dashboards/:dashboardId/widgets/:widgetId/move",
  wrapRoute(moveDashboardWidgetRoute),
);
app.post(
  "/v1/dashboards/:dashboardId/widgets/:widgetId/recalculate",
  wrapRoute(recalculateDashboardWidgetRoute),
);

app.get("/v1/issues/counts", wrapRoute(countIssuesBySeverityRoute));
app.get("/v1/issues", wrapRoute(findIssuesRoute));
app.get("/v1/issues/:id", wrapRoute(readIssueRoute));
app.patch("/v1/issues/:id", wrapRoute(patchIssueRoute));
app.post("/v1/test-issues", wrapRoute(reportTestIssueRoute));
app.get("/v1/test-issues", wrapRoute(findTestIssuesRoute));
app.patch("/v1/test-issues/:id", wrapRoute(patchTestIssueRoute));

app.post("/v1/test-errors", wrapRoute(createTestErrorRoute));
app.get("/v1/test-errors", wrapRoute(findTestErrorsRoute));
app.get("/v1/test-errors/:id", wrapRoute(readTestErrorRoute));
app.delete("/v1/test-errors/:id", wrapRoute(deleteTestErrorRoute));

app.post("/v1/auth/register", wrapRoute(registerRoute));
app.post("/v1/auth/login", wrapRoute(loginRoute));
app.post("/v1/auth/refresh", wrapRoute(refreshTokenRoute));
app.post("/v1/auth/logout", wrapRoute(logoutRoute));
app.get("/v1/auth/me", wrapRoute(meRoute));
app.get("/v1/auth/oauth2/callback", wrapRoute(oauthCallbackRoute));
app.get("/v1/auth/providers", wrapRoute(getProvidersRoute));

app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  if (err instanceof MulterError) {
    const status = err.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    res.status(status).send({ message: err.message });
    return;
  }

  if (err instanceof ValidationError) {
    res.status(400).send({ message: err.message });
    return;
  }

  if (err instanceof NotFoundError) {
    res.status(404).send({ message: err.message });
    return;
  }

  if (err instanceof ConflictError) {
    res.status(409).send({ message: err.message });
    return;
  }

  // express-openapi-validator errors
  const status = (err as any).status || (err as any).statusCode;
  if (typeof status === "number" && status >= 400 && status < 600) {
    res.status(status).send({
      message: err.message,
      errors: (err as any).errors,
    });
    return;
  }

  console.error(err);
  res.status(500).send({ message: "Something went wrong." });
});

const port = process.env.CORE_SERVICE_PORT || 3333;

app.listen(port, () => {
  console.log(`Listening at http://localhost:${port}`);
  setApiStarted(true);
});
