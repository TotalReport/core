import { extendZodWithOpenApi } from "@anatine/zod-openapi";
import { initContract } from "@ts-rest/core";
import { z } from "zod";
import {
  createLaunch,
  deleteLaunch,
  findLaunches,
  findLaunchesCount,
  patchLaunch,
  readLaunch,
} from "./launches.js";
import {
  findTestStatusGroups,
  findTestStatuses,
  readTestStatus,
  readTestStatusGroup,
} from "./statuses.js";
import {
  createTestStep,
  deleteTestStep,
  findTestSteps,
  patchTestStep,
  readTestStep,
} from "./test-steps.js";
import {
  createTest,
  deleteTest,
  findBusinessTree,
  findTestEntitiesCountsByStatuses,
  findTests,
  patchTest,
  readTest,
} from "./tests.js";
import {
  register,
  login,
  refreshToken,
  logout,
  me as meAuth,
  oauthCallback,
  getProviders,
} from "./auth.js";

extendZodWithOpenApi(z);

const HealthCheckSchema = z.object({
  apiStarted: z.boolean(),
  databaseAccessible: z.boolean(),
});

const c = initContract();

export const contract = c.router({
  healthCheck: {
    method: "GET",
    path: "/healthcheck",
    responses: {
      200: HealthCheckSchema,
      503: HealthCheckSchema,
    },
    summary: "Get a health check status.",
  },

  createLaunch: createLaunch,
  findLaunchesCount: findLaunchesCount,
  readLaunch: readLaunch,
  findLaunches: findLaunches,
  patchLaunch: patchLaunch,
  deleteLaunch: deleteLaunch,

  createTest: createTest,
  findTests: findTests,
  findBusinessTree: findBusinessTree,
  findTestEntitiesCountsByStatuses: findTestEntitiesCountsByStatuses,
  readTest: readTest,
  patchTest: patchTest,
  deleteTest: deleteTest,

  createTestStep: createTestStep,
  readTestStep: readTestStep,
  findTestSteps: findTestSteps,
  patchTestStep: patchTestStep,
  deleteTestStep: deleteTestStep,

  findTestStatusGroups: findTestStatusGroups,
  findTestStatuses: findTestStatuses,
  readTestStatusGroup: readTestStatusGroup,
  readTestStatus: readTestStatus,
  // Auth
  register: register,
  login: login,
  refreshToken: refreshToken,
  logout: logout,
  me: meAuth,
  oauthCallback: oauthCallback,
  getProviders: getProviders,
});
