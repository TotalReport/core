import {
  createClient,
  createConfig,
  type Client,
  type Config,
} from "./generated/client/index.js";
import * as sdk from "./generated/sdk.gen.js";

export type ApiResult<TBody = unknown> = {
  status: number;
  body: TBody;
  headers: Headers;
};

type CallOptions = {
  body?: unknown;
  query?: Record<string, unknown>;
  /** ts-rest-compatible alias for path params */
  params?: Record<string, unknown>;
  path?: Record<string, unknown>;
  headers?: Record<string, string>;
};

type SdkFn = (options?: Record<string, unknown>) => Promise<{
  data?: unknown;
  error?: unknown;
  response?: Response;
}>;

const toHeyOptions = (options?: CallOptions) => {
  if (!options) {
    return {};
  }
  const { params, path, ...rest } = options;
  return {
    ...rest,
    path: path ?? params,
  };
};

const wrap = async <TBody>(
  run: () => ReturnType<SdkFn>,
): Promise<ApiResult<TBody>> => {
  const result = await run();
  const status =
    result.response?.status ?? (result.error !== undefined ? 500 : 200);
  const body = (
    result.data !== undefined ? result.data : result.error
  ) as TBody;
  const headers = result.response?.headers ?? new Headers();
  return { status, body, headers };
};

const bind =
  (client: Client, fn: SdkFn) =>
  (options?: CallOptions): Promise<ApiResult> =>
    wrap(() => fn({ ...toHeyOptions(options), client }));

/**
 * Thin client over the Hey API SDK that keeps the `{ status, body, headers }`
 * shape and `params` option used by tests / entities-generator / seed.
 */
export const createApiClient = (
  config: Config & { baseUrl: string },
): ApiClient => {
  const client = createClient(createConfig(config));

  return {
    client,
    healthCheck: bind(client, sdk.healthCheck as SdkFn),
    createLaunch: bind(client, sdk.createLaunch as SdkFn),
    findLaunches: bind(client, sdk.findLaunches as SdkFn),
    findLaunchesCount: bind(client, sdk.findLaunchesCount as SdkFn),
    findLaunchAttributeKeys: bind(client, sdk.findLaunchAttributeKeys as SdkFn),
    findLaunchAttributeValues: bind(
      client,
      sdk.findLaunchAttributeValues as SdkFn,
    ),
    readLaunch: bind(client, sdk.readLaunch as SdkFn),
    patchLaunch: bind(client, sdk.patchLaunch as SdkFn),
    deleteLaunch: bind(client, sdk.deleteLaunch as SdkFn),
    createTest: bind(client, sdk.createTest as SdkFn),
    findTests: bind(client, sdk.findTests as SdkFn),
    findBehaviors: bind(client, sdk.findBehaviors as SdkFn),
    findPackages: bind(client, sdk.findPackages as SdkFn),
    findTestAttributeKeys: bind(client, sdk.findTestAttributeKeys as SdkFn),
    findTestAttributeValues: bind(client, sdk.findTestAttributeValues as SdkFn),
    findTestEntitiesCountsByStatuses: bind(
      client,
      sdk.findTestEntitiesCountsByStatuses as SdkFn,
    ),
    readTest: bind(client, sdk.readTest as SdkFn),
    patchTest: bind(client, sdk.patchTest as SdkFn),
    deleteTest: bind(client, sdk.deleteTest as SdkFn),
    createSavedFilter: bind(client, sdk.createSavedFilter as SdkFn),
    findSavedFilters: bind(client, sdk.findSavedFilters as SdkFn),
    readSavedFilter: bind(client, sdk.readSavedFilter as SdkFn),
    patchSavedFilter: bind(client, sdk.patchSavedFilter as SdkFn),
    deleteSavedFilter: bind(client, sdk.deleteSavedFilter as SdkFn),
    createTestStep: bind(client, sdk.createTestStep as SdkFn),
    findTestSteps: bind(client, sdk.findTestSteps as SdkFn),
    readTestStep: bind(client, sdk.readTestStep as SdkFn),
    patchTestStep: bind(client, sdk.patchTestStep as SdkFn),
    deleteTestStep: bind(client, sdk.deleteTestStep as SdkFn),
    findIssues: bind(client, sdk.findIssues as SdkFn),
    countIssuesBySeverity: bind(client, sdk.countIssuesBySeverity as SdkFn),
    readIssue: bind(client, sdk.readIssue as SdkFn),
    patchIssue: bind(client, sdk.patchIssue as SdkFn),
    reportTestIssue: bind(client, sdk.reportTestIssue as SdkFn),
    findTestIssues: bind(client, sdk.findTestIssues as SdkFn),
    patchTestIssue: bind(client, sdk.patchTestIssue as SdkFn),
    createTestError: bind(client, sdk.createTestError as SdkFn),
    findTestErrors: bind(client, sdk.findTestErrors as SdkFn),
    readTestError: bind(client, sdk.readTestError as SdkFn),
    deleteTestError: bind(client, sdk.deleteTestError as SdkFn),
    findArtifactTypes: bind(client, sdk.findArtifactTypes as SdkFn),
    createArtifactType: bind(client, sdk.createArtifactType as SdkFn),
    readArtifactType: bind(client, sdk.readArtifactType as SdkFn),
    patchArtifactType: bind(client, sdk.patchArtifactType as SdkFn),
    deleteArtifactType: bind(client, sdk.deleteArtifactType as SdkFn),
    createTestArtifact: bind(client, sdk.createTestArtifact as SdkFn),
    findTestArtifacts: bind(client, sdk.findTestArtifacts as SdkFn),
    findTestArtifactAttributeKeys: bind(
      client,
      sdk.findTestArtifactAttributeKeys as SdkFn,
    ),
    findTestArtifactAttributeValues: bind(
      client,
      sdk.findTestArtifactAttributeValues as SdkFn,
    ),
    readTestArtifact: bind(client, sdk.readTestArtifact as SdkFn),
    deleteTestArtifact: bind(client, sdk.deleteTestArtifact as SdkFn),
    findAttachmentStorageTypes: bind(
      client,
      sdk.findAttachmentStorageTypes as SdkFn,
    ),
    readAttachmentStorageType: bind(
      client,
      sdk.readAttachmentStorageType as SdkFn,
    ),
    findAttachmentStorages: bind(client, sdk.findAttachmentStorages as SdkFn),
    createAttachmentStorage: bind(client, sdk.createAttachmentStorage as SdkFn),
    readAttachmentStorage: bind(client, sdk.readAttachmentStorage as SdkFn),
    patchAttachmentStorage: bind(client, sdk.patchAttachmentStorage as SdkFn),
    deleteAttachmentStorage: bind(client, sdk.deleteAttachmentStorage as SdkFn),
    createTestAttachment: bind(client, sdk.createTestAttachment as SdkFn),
    findTestAttachments: bind(client, sdk.findTestAttachments as SdkFn),
    readTestAttachment: bind(client, sdk.readTestAttachment as SdkFn),
    readTestAttachmentContent: bind(
      client,
      sdk.readTestAttachmentContent as SdkFn,
    ),
    deleteTestAttachment: bind(client, sdk.deleteTestAttachment as SdkFn),
    findCodeLanguages: bind(client, sdk.findCodeLanguages as SdkFn),
    createCodeLanguage: bind(client, sdk.createCodeLanguage as SdkFn),
    readCodeLanguage: bind(client, sdk.readCodeLanguage as SdkFn),
    patchCodeLanguage: bind(client, sdk.patchCodeLanguage as SdkFn),
    deleteCodeLanguage: bind(client, sdk.deleteCodeLanguage as SdkFn),
    findTestStatusGroups: bind(client, sdk.findTestStatusGroups as SdkFn),
    findTestStatuses: bind(client, sdk.findTestStatuses as SdkFn),
    readTestStatusGroup: bind(client, sdk.readTestStatusGroup as SdkFn),
    readTestStatus: bind(client, sdk.readTestStatus as SdkFn),
    findDashboardWidgetTypes: bind(
      client,
      sdk.findDashboardWidgetTypes as SdkFn,
    ),
    readDashboardWidgetType: bind(client, sdk.readDashboardWidgetType as SdkFn),
    findPlugins: bind(client, sdk.findPlugins as SdkFn),
    createPlugin: bind(client, sdk.createPlugin as SdkFn),
    readPlugin: bind(client, sdk.readPlugin as SdkFn),
    uninstallPlugin: bind(client, sdk.uninstallPlugin as SdkFn),
    installPlugin: bind(client, sdk.installPlugin as SdkFn),
    readPluginUninstallImpact: bind(
      client,
      sdk.readPluginUninstallImpact as SdkFn,
    ),
    findDashboards: bind(client, sdk.findDashboards as SdkFn),
    createDashboard: bind(client, sdk.createDashboard as SdkFn),
    readDashboard: bind(client, sdk.readDashboard as SdkFn),
    patchDashboard: bind(client, sdk.patchDashboard as SdkFn),
    deleteDashboard: bind(client, sdk.deleteDashboard as SdkFn),
    updateDashboardLayout: bind(client, sdk.updateDashboardLayout as SdkFn),
    recalculateDashboard: bind(client, sdk.recalculateDashboard as SdkFn),
    createDashboardWidget: bind(client, sdk.createDashboardWidget as SdkFn),
    readDashboardWidget: bind(client, sdk.readDashboardWidget as SdkFn),
    patchDashboardWidget: bind(client, sdk.patchDashboardWidget as SdkFn),
    deleteDashboardWidget: bind(client, sdk.deleteDashboardWidget as SdkFn),
    moveDashboardWidget: bind(client, sdk.moveDashboardWidget as SdkFn),
    recalculateDashboardWidget: bind(
      client,
      sdk.recalculateDashboardWidget as SdkFn,
    ),
    register: bind(client, sdk.register as SdkFn),
    login: bind(client, sdk.login as SdkFn),
    refreshToken: bind(client, sdk.refreshToken as SdkFn),
    logout: bind(client, sdk.logout as SdkFn),
    me: bind(client, sdk.me as SdkFn),
    findUsers: bind(client, sdk.findUsers as SdkFn),
    readUser: bind(client, sdk.readUser as SdkFn),
    oauthCallback: bind(client, sdk.oauthCallback as SdkFn),
    getProviders: bind(client, sdk.getProviders as SdkFn),
  };
};

export type ApiClient = {
  client: Client;
  healthCheck: (options?: CallOptions) => Promise<ApiResult>;
  createLaunch: (options?: CallOptions) => Promise<ApiResult>;
  findLaunches: (options?: CallOptions) => Promise<ApiResult>;
  findLaunchesCount: (options?: CallOptions) => Promise<ApiResult>;
  findLaunchAttributeKeys: (options?: CallOptions) => Promise<ApiResult>;
  findLaunchAttributeValues: (options?: CallOptions) => Promise<ApiResult>;
  readLaunch: (options?: CallOptions) => Promise<ApiResult>;
  patchLaunch: (options?: CallOptions) => Promise<ApiResult>;
  deleteLaunch: (options?: CallOptions) => Promise<ApiResult>;
  createTest: (options?: CallOptions) => Promise<ApiResult>;
  findTests: (options?: CallOptions) => Promise<ApiResult>;
  findBehaviors: (options?: CallOptions) => Promise<ApiResult>;
  findPackages: (options?: CallOptions) => Promise<ApiResult>;
  findTestAttributeKeys: (options?: CallOptions) => Promise<ApiResult>;
  findTestAttributeValues: (options?: CallOptions) => Promise<ApiResult>;
  findTestEntitiesCountsByStatuses: (
    options?: CallOptions,
  ) => Promise<ApiResult>;
  readTest: (options?: CallOptions) => Promise<ApiResult>;
  patchTest: (options?: CallOptions) => Promise<ApiResult>;
  deleteTest: (options?: CallOptions) => Promise<ApiResult>;
  createSavedFilter: (options?: CallOptions) => Promise<ApiResult>;
  findSavedFilters: (options?: CallOptions) => Promise<ApiResult>;
  readSavedFilter: (options?: CallOptions) => Promise<ApiResult>;
  patchSavedFilter: (options?: CallOptions) => Promise<ApiResult>;
  deleteSavedFilter: (options?: CallOptions) => Promise<ApiResult>;
  createTestStep: (options?: CallOptions) => Promise<ApiResult>;
  findTestSteps: (options?: CallOptions) => Promise<ApiResult>;
  readTestStep: (options?: CallOptions) => Promise<ApiResult>;
  patchTestStep: (options?: CallOptions) => Promise<ApiResult>;
  deleteTestStep: (options?: CallOptions) => Promise<ApiResult>;
  findIssues: (options?: CallOptions) => Promise<ApiResult>;
  countIssuesBySeverity: (options?: CallOptions) => Promise<ApiResult>;
  readIssue: (options?: CallOptions) => Promise<ApiResult>;
  patchIssue: (options?: CallOptions) => Promise<ApiResult>;
  reportTestIssue: (options?: CallOptions) => Promise<ApiResult>;
  findTestIssues: (options?: CallOptions) => Promise<ApiResult>;
  patchTestIssue: (options?: CallOptions) => Promise<ApiResult>;
  createTestError: (options?: CallOptions) => Promise<ApiResult>;
  findTestErrors: (options?: CallOptions) => Promise<ApiResult>;
  readTestError: (options?: CallOptions) => Promise<ApiResult>;
  deleteTestError: (options?: CallOptions) => Promise<ApiResult>;
  findArtifactTypes: (options?: CallOptions) => Promise<ApiResult>;
  createArtifactType: (options?: CallOptions) => Promise<ApiResult>;
  readArtifactType: (options?: CallOptions) => Promise<ApiResult>;
  patchArtifactType: (options?: CallOptions) => Promise<ApiResult>;
  deleteArtifactType: (options?: CallOptions) => Promise<ApiResult>;
  createTestArtifact: (options?: CallOptions) => Promise<ApiResult>;
  findTestArtifacts: (options?: CallOptions) => Promise<ApiResult>;
  findTestArtifactAttributeKeys: (options?: CallOptions) => Promise<ApiResult>;
  findTestArtifactAttributeValues: (
    options?: CallOptions,
  ) => Promise<ApiResult>;
  readTestArtifact: (options?: CallOptions) => Promise<ApiResult>;
  deleteTestArtifact: (options?: CallOptions) => Promise<ApiResult>;
  findAttachmentStorageTypes: (options?: CallOptions) => Promise<ApiResult>;
  readAttachmentStorageType: (options?: CallOptions) => Promise<ApiResult>;
  findAttachmentStorages: (options?: CallOptions) => Promise<ApiResult>;
  createAttachmentStorage: (options?: CallOptions) => Promise<ApiResult>;
  readAttachmentStorage: (options?: CallOptions) => Promise<ApiResult>;
  patchAttachmentStorage: (options?: CallOptions) => Promise<ApiResult>;
  deleteAttachmentStorage: (options?: CallOptions) => Promise<ApiResult>;
  createTestAttachment: (options?: CallOptions) => Promise<ApiResult>;
  findTestAttachments: (options?: CallOptions) => Promise<ApiResult>;
  readTestAttachment: (options?: CallOptions) => Promise<ApiResult>;
  readTestAttachmentContent: (options?: CallOptions) => Promise<ApiResult>;
  deleteTestAttachment: (options?: CallOptions) => Promise<ApiResult>;
  findCodeLanguages: (options?: CallOptions) => Promise<ApiResult>;
  createCodeLanguage: (options?: CallOptions) => Promise<ApiResult>;
  readCodeLanguage: (options?: CallOptions) => Promise<ApiResult>;
  patchCodeLanguage: (options?: CallOptions) => Promise<ApiResult>;
  deleteCodeLanguage: (options?: CallOptions) => Promise<ApiResult>;
  findTestStatusGroups: (options?: CallOptions) => Promise<ApiResult>;
  findTestStatuses: (options?: CallOptions) => Promise<ApiResult>;
  readTestStatusGroup: (options?: CallOptions) => Promise<ApiResult>;
  readTestStatus: (options?: CallOptions) => Promise<ApiResult>;
  findDashboardWidgetTypes: (options?: CallOptions) => Promise<ApiResult>;
  readDashboardWidgetType: (options?: CallOptions) => Promise<ApiResult>;
  findPlugins: (options?: CallOptions) => Promise<ApiResult>;
  createPlugin: (options?: CallOptions) => Promise<ApiResult>;
  readPlugin: (options?: CallOptions) => Promise<ApiResult>;
  uninstallPlugin: (options?: CallOptions) => Promise<ApiResult>;
  installPlugin: (options?: CallOptions) => Promise<ApiResult>;
  readPluginUninstallImpact: (options?: CallOptions) => Promise<ApiResult>;
  findDashboards: (options?: CallOptions) => Promise<ApiResult>;
  createDashboard: (options?: CallOptions) => Promise<ApiResult>;
  readDashboard: (options?: CallOptions) => Promise<ApiResult>;
  patchDashboard: (options?: CallOptions) => Promise<ApiResult>;
  deleteDashboard: (options?: CallOptions) => Promise<ApiResult>;
  updateDashboardLayout: (options?: CallOptions) => Promise<ApiResult>;
  recalculateDashboard: (options?: CallOptions) => Promise<ApiResult>;
  createDashboardWidget: (options?: CallOptions) => Promise<ApiResult>;
  readDashboardWidget: (options?: CallOptions) => Promise<ApiResult>;
  patchDashboardWidget: (options?: CallOptions) => Promise<ApiResult>;
  deleteDashboardWidget: (options?: CallOptions) => Promise<ApiResult>;
  moveDashboardWidget: (options?: CallOptions) => Promise<ApiResult>;
  recalculateDashboardWidget: (options?: CallOptions) => Promise<ApiResult>;
  register: (options?: CallOptions) => Promise<ApiResult>;
  login: (options?: CallOptions) => Promise<ApiResult>;
  refreshToken: (options?: CallOptions) => Promise<ApiResult>;
  logout: (options?: CallOptions) => Promise<ApiResult>;
  me: (options?: CallOptions) => Promise<ApiResult>;
  findUsers: (options?: CallOptions) => Promise<ApiResult>;
  readUser: (options?: CallOptions) => Promise<ApiResult>;
  oauthCallback: (options?: CallOptions) => Promise<ApiResult>;
  getProviders: (options?: CallOptions) => Promise<ApiResult>;
};
