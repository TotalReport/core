import { CoreEntititesGenerator } from "@total-report/core-entities-generator/core-entities";
import { closeUserGeneratorDb } from "@total-report/core-entities-generator/user-generator";

import { createApiClient } from "@total-report/core-contract/api-client";
import { CreateTestResponse } from "@total-report/core-entities-generator/test";
import { after } from "@total-report/core-entities-generator/utils";
import { DEFAULT_TEST_STATUSES } from "@total-report/core-schema/constants";
import { sub } from "date-fns";

const coreServiceBaseUrl = process.env["CORE_SERVICE_BASE_URL"]!;

const SEED_USER = {
  email: process.env["SEED_USER_EMAIL"] ?? "seed@total-report.local",
  password: process.env["SEED_USER_PASSWORD"] ?? "Passw0rd!",
  name: process.env["SEED_USER_NAME"] ?? "Dev Seed User",
};

const S = DEFAULT_TEST_STATUSES;

const publicClient = createApiClient({
  baseUrl: coreServiceBaseUrl,
});

const createAuthenticatedClient = (accessToken: string) =>
  createApiClient({
    baseUrl: coreServiceBaseUrl,
    headers: { Authorization: `Bearer ${accessToken}` },
  });

async function ensureAuthenticatedClient() {
  const loginExisting = await publicClient.login({
    body: { email: SEED_USER.email, password: SEED_USER.password },
  });

  if (loginExisting.status === 200) {
    console.log(`Logged in as existing seed user ${SEED_USER.email}`);
    const tokens = (
      loginExisting.body as { tokens: { accessToken: string } }
    ).tokens;
    return createAuthenticatedClient(tokens.accessToken);
  }

  console.log(`Creating seed user ${SEED_USER.email}`);
  const generator = new CoreEntititesGenerator(publicClient);
  await generator.users.create({
    email: SEED_USER.email,
    password: SEED_USER.password,
    name: SEED_USER.name,
    isEmailVerified: true,
    isActive: true,
  });

  const loginCreated = await publicClient.login({
    body: { email: SEED_USER.email, password: SEED_USER.password },
  });

  if (loginCreated.status !== 200) {
    throw new Error(
      `Failed to login seed user after registration. Status ${loginCreated.status}, body ${JSON.stringify(loginCreated.body)}`,
    );
  }

  console.log(`Logged in as new seed user ${SEED_USER.email}`);
  const tokens = (
    loginCreated.body as { tokens: { accessToken: string } }
  ).tokens;
  return createAuthenticatedClient(tokens.accessToken);
}

type StatusId = string;
type Attribute = NonNullable<CreateTestResponse["attributes"]>[number];

const tag = (value: string): Attribute => ({ value });
const attr = (key: string, value: string): Attribute => ({ key, value });

type SuiteName = "web" | "api" | "client";
type Platform =
  | "web"
  | "server"
  | "android"
  | "ios"
  | "deb"
  | "rpm"
  | "windows";
type Channel = "nightly" | "release" | "debug";

type Scenario = {
  /** Human-readable name that describes expected history behavior. */
  title: string;
  /** Resolve status for launch index `i` in `0..launchesCount-1` (oldest → newest). */
  statusAt: (i: number, launchesCount: number) => StatusId;
  entityType?: "beforeTest" | "test" | "afterTest";
  arguments?: CreateTestResponse["arguments"];
  /** Tags / key=value attributes for list filters in the UI. */
  attributes?: Attribute[];
  /** Slash-separated business ancestry for the Business tree. */
  businessPath?: string;
  /** Native code location. Both fields are set together. */
  codeLanguage?: CreateTestResponse["codeLanguage"];
  codePath?: string;
  /** client, api, or web UI suite. */
  suite: SuiteName;
  platform: Platform;
  /** Ordered step titles for this run. */
  steps: string[];
  /** Shown on the last step when the test is not a clean pass or skip. */
  errorMessage?: string;
  process: string;
};

const arg = (
  name: string,
  type: string,
  value: string,
): NonNullable<CreateTestResponse["arguments"]>[number] => ({
  name,
  type,
  value,
});

/**
 * Nimbus is a hosted workspace service: a web console, an HTTP API, and
 * clients for Android, iOS, deb, rpm, and Windows.
 *
 * Each scenario keeps a history shape (stable, periodic, or a timeline) and
 * is tagged with its suite and platform. Code paths use that surface's
 * language. Most scenarios have a code path, and more than half take arguments.
 *
 * Order is interleaved so an early release still includes web, API, and client.
 */
const SCENARIOS: Scenario[] = [
  {
    title: "Always passes — web sign-in",
    suite: "web",
    platform: "web",
    process: "chrome",
    businessPath: "Web/Sign-in",
    codeLanguage: "javascript",
    codePath: "src/web/sign-in.test.ts > Sign in > accepts a valid email",
    statusAt: () => S.PASSED.id,
    arguments: [
      arg("email", "string", "ada@nimbus.dev"),
      arg("remember", "boolean", "true"),
    ],
    steps: [
      "Open the sign-in page",
      "Submit the email and password",
      "Land on the workspace",
    ],
    attributes: [
      tag("stable"),
      tag("smoke"),
      attr("behavior", "always-pass"),
      attr("area", "sign-in"),
      attr("owner", "web"),
      attr("priority", "P0"),
    ],
  },
  {
    title: "Always passes — API creates a document",
    suite: "api",
    platform: "server",
    process: "junit",
    businessPath: "API/Documents",
    codeLanguage: "java",
    codePath: "com.nimbus.api.documents.DocumentTest#createsDocument",
    statusAt: () => S.PASSED.id,
    arguments: [arg("title", "string", "Notes"), arg("folder", "string", "inbox")],
    steps: [
      "Authorize the client",
      "POST /documents",
      "Read the created document",
    ],
    attributes: [
      tag("stable"),
      tag("smoke"),
      attr("behavior", "always-pass"),
      attr("area", "documents"),
      attr("owner", "api"),
      attr("priority", "P0"),
    ],
  },
  {
    title: "Always passes — Android uploads local changes",
    suite: "client",
    platform: "android",
    process: "android",
    businessPath: "Client/Android/Sync",
    codeLanguage: "kotlin",
    codePath: "com.nimbus.client.sync.SyncTest.uploadsLocalChanges",
    statusAt: () => S.PASSED.id,
    arguments: [
      arg("account", "string", "ada@nimbus.dev"),
      arg("pending", "int", "3"),
    ],
    steps: [
      "Sign in on the device",
      "Edit a document offline",
      "Upload local changes",
    ],
    attributes: [
      tag("stable"),
      tag("smoke"),
      attr("behavior", "always-pass"),
      attr("area", "sync"),
      attr("owner", "android"),
      attr("priority", "P0"),
    ],
  },
  {
    title: "Always passed with warning — web document list",
    suite: "web",
    platform: "web",
    process: "chrome",
    businessPath: "Web/Workspace",
    codeLanguage: "javascript",
    codePath: "src/web/workspace.test.ts > Workspace > loads the document list",
    statusAt: () => S.PASSED_WITH_WARNING.id,
    arguments: [arg("workspaceId", "string", "ws-14")],
    steps: [
      "Open the workspace",
      "Load the document list",
      "Check the browser console",
    ],
    attributes: [
      tag("stable"),
      tag("warning"),
      attr("behavior", "always-warning"),
      attr("area", "workspace"),
      attr("owner", "web"),
      attr("priority", "P2"),
    ],
  },
  {
    title: "Always fails — API deletes a document",
    suite: "api",
    platform: "server",
    process: "junit",
    businessPath: "API/Documents",
    codeLanguage: "java",
    codePath: "com.nimbus.api.documents.DocumentTest#deletesDocument",
    statusAt: () => S.FAILED.id,
    arguments: [arg("documentId", "string", "doc-42")],
    errorMessage: "Document doc-42 was still returned by GET",
    steps: [
      "Create a document",
      "DELETE /documents/{id}",
      "Confirm it is gone",
    ],
    attributes: [
      tag("stable"),
      tag("regression"),
      attr("behavior", "always-fail"),
      attr("area", "documents"),
      attr("owner", "api"),
      attr("priority", "P1"),
    ],
  },
  {
    title: "Flaky pass / to-investigate — iOS offline queue",
    suite: "client",
    platform: "ios",
    process: "xctest",
    businessPath: "Client/iOS/Offline",
    codeLanguage: "swift",
    codePath: "NimbusTests.OfflineTest/replaysQueue()",
    statusAt: (i) => (i % 2 === 0 ? S.PASSED.id : S.TO_INVESTIGATE.id),
    arguments: [arg("pending", "int", "4")],
    errorMessage: "One edit was still pending after replay",
    steps: ["Queue four edits", "Drop the network", "Replay the queue"],
    attributes: [
      tag("flaky"),
      tag("triage"),
      attr("behavior", "flaky-pass-investigate"),
      attr("area", "sync"),
      attr("owner", "ios"),
      attr("priority", "P1"),
    ],
  },
  {
    title: "Always automation bug — web billing plan card",
    suite: "web",
    platform: "web",
    process: "chrome",
    businessPath: "Web/Billing",
    codeLanguage: "javascript",
    codePath: "src/web/billing.test.ts > Billing > reads the current plan",
    statusAt: () => S.AUTOMATION_BUG.id,
    arguments: [arg("plan", "string", "pro")],
    errorMessage: "Could not find [data-plan]",
    steps: ["Open billing", "Locate the plan card", "Read the plan name"],
    attributes: [
      tag("stable"),
      tag("automation"),
      attr("behavior", "always-automation-bug"),
      attr("area", "billing"),
      attr("owner", "web"),
      attr("priority", "P2"),
    ],
  },
  {
    title: "Always product bug — API invoice rounding",
    suite: "api",
    platform: "server",
    process: "junit",
    businessPath: "API/Billing",
    codeLanguage: "java",
    codePath: "com.nimbus.api.billing.InvoiceTest#roundsHalfUp",
    statusAt: () => S.PRODUCT_BUG.id,
    arguments: [arg("amount", "decimal", "10.5"), arg("currency", "string", "USD")],
    errorMessage: "Invoice total was 10, expected 11",
    steps: [
      "Price a line at 10.5",
      "Apply half-up rounding",
      "Compare with the invoice total",
    ],
    attributes: [
      tag("stable"),
      tag("known-bug"),
      attr("behavior", "always-product-bug"),
      attr("area", "billing"),
      attr("owner", "api"),
      attr("priority", "P1"),
    ],
  },
  {
    title: "Recently fixed — Windows silent install",
    suite: "client",
    platform: "windows",
    process: "vstest",
    businessPath: "Client/Windows/Setup",
    codeLanguage: "dotnet",
    codePath: "Nimbus.Client.Setup.InstallerTests.InstallsSilently",
    statusAt: (i, n) => (n - i <= 5 ? S.PASSED.id : S.AUTOMATION_BUG.id),
    arguments: [arg("silent", "boolean", "true")],
    errorMessage: "Installer exited with code 1603",
    steps: [
      "Run the installer",
      "Wait for the client",
      "Open the local workspace",
    ],
    attributes: [
      tag("timeline"),
      tag("automation"),
      tag("fixed"),
      attr("behavior", "fixed-automation-bug"),
      attr("area", "install"),
      attr("owner", "desktop"),
      attr("priority", "P1"),
    ],
  },
  {
    title: "Always system issue — API identity provider timeout",
    suite: "api",
    platform: "server",
    process: "junit",
    businessPath: "API/Auth",
    statusAt: () => S.SYSTEM_ISSUE.id,
    arguments: [arg("timeoutMs", "int", "5000")],
    errorMessage: "Identity provider timed out",
    steps: ["Call the identity provider", "Wait for the token", "Give up"],
    attributes: [
      tag("stable"),
      tag("infra"),
      attr("behavior", "always-system-issue"),
      attr("area", "auth"),
      attr("owner", "platform"),
      attr("priority", "P0"),
    ],
  },
  {
    title: "Flaky pass / fail — web session refresh",
    suite: "web",
    platform: "web",
    process: "chrome",
    businessPath: "Web/Sign-in",
    codeLanguage: "javascript",
    codePath: "src/web/session.test.ts > Session > refreshes an expired token",
    statusAt: (i) => (i % 2 === 0 ? S.PASSED.id : S.FAILED.id),
    arguments: [arg("sessionId", "string", "sess-9")],
    errorMessage: "Refresh returned 401",
    steps: ["Expire the access token", "Call refresh", "Open a document"],
    attributes: [
      tag("flaky"),
      tag("smoke"),
      attr("behavior", "flaky-pass-fail"),
      attr("area", "sign-in"),
      attr("owner", "web"),
      attr("priority", "P0"),
    ],
  },
  {
    title: "Always passes — deb package installs",
    suite: "client",
    platform: "deb",
    process: "ctest",
    businessPath: "Client/Linux/Deb",
    codeLanguage: "cpp",
    codePath: "nimbus::install::DebPackageTest::installs",
    statusAt: () => S.PASSED.id,
    arguments: [arg("arch", "string", "amd64"), arg("version", "string", "3.2.0")],
    steps: ["Install the deb", "Start the user service", "Check the version"],
    attributes: [
      tag("stable"),
      tag("smoke"),
      attr("behavior", "always-pass"),
      attr("area", "install"),
      attr("owner", "desktop"),
      attr("priority", "P1"),
    ],
  },
  {
    title: "Always no defect — API unknown document",
    suite: "api",
    platform: "server",
    process: "junit",
    businessPath: "API/Documents",
    codeLanguage: "java",
    codePath: "com.nimbus.api.documents.DocumentTest#rejectsUnknownId",
    statusAt: () => S.NO_DEFECT.id,
    arguments: [arg("documentId", "string", "missing")],
    errorMessage: "Response included an unexpected stack trace",
    steps: ["GET /documents/missing", "Assert the status is 404"],
    attributes: [
      tag("stable"),
      tag("negative"),
      attr("behavior", "always-no-defect"),
      attr("area", "documents"),
      attr("owner", "api"),
      attr("priority", "P3"),
    ],
  },
  {
    title: "Pass → warning → fail — web activity feed",
    suite: "web",
    platform: "web",
    process: "chrome",
    businessPath: "Web/Workspace",
    codeLanguage: "javascript",
    codePath: "src/web/workspace.test.ts > Workspace > renders the activity feed",
    statusAt: (i, n) => {
      const third = Math.floor(n / 3);
      if (i < third) return S.PASSED.id;
      if (i < third * 2) return S.PASSED_WITH_WARNING.id;
      return S.FAILED.id;
    },
    arguments: [arg("limit", "int", "20")],
    errorMessage: "Newest event was older than the previous row",
    steps: [
      "Request the feed",
      "Render the rows",
      "Assert the newest event",
    ],
    attributes: [
      tag("timeline"),
      tag("degrading"),
      attr("behavior", "pass-warning-fail"),
      attr("area", "workspace"),
      attr("owner", "web"),
      attr("priority", "P1"),
    ],
  },
  {
    title: "Aborted periodically — rpm package start",
    suite: "client",
    platform: "rpm",
    process: "ctest",
    businessPath: "Client/Linux/Rpm",
    codeLanguage: "cpp",
    codePath: "nimbus::install::RpmPackageTest::installs",
    statusAt: (i) => (i % 6 === 5 ? S.ABORTED.id : S.PASSED.id),
    arguments: [arg("arch", "string", "x86_64")],
    errorMessage: "Service did not become active before the timeout",
    steps: [
      "Install the rpm",
      "Start the user service",
      "Wait until it is active",
    ],
    attributes: [
      tag("periodic"),
      tag("timeout"),
      attr("behavior", "abort-every-6th"),
      attr("area", "install"),
      attr("owner", "desktop"),
      attr("priority", "P2"),
    ],
  },
  {
    title: "Fails periodically — API token refresh",
    suite: "api",
    platform: "server",
    process: "junit",
    businessPath: "API/Auth",
    codeLanguage: "java",
    codePath: "com.nimbus.api.auth.TokenTest#refreshesAccessToken",
    statusAt: (i) => (i % 4 === 3 ? S.FAILED.id : S.PASSED.id),
    arguments: [arg("clientId", "string", "console")],
    errorMessage: "Token endpoint returned 503",
    steps: [
      "Present the refresh token",
      "Request a new access token",
      "Call /documents with it",
    ],
    attributes: [
      tag("periodic"),
      tag("smoke"),
      attr("behavior", "fail-every-4th"),
      attr("area", "auth"),
      attr("owner", "api"),
      attr("priority", "P0"),
    ],
  },
  {
    title: "Skipped periodically — Android offline sync flag",
    suite: "client",
    platform: "android",
    process: "android",
    businessPath: "Client/Android/Sync",
    codeLanguage: "kotlin",
    codePath: "com.nimbus.client.flags.FlagTest.skipsWhenDisabled",
    statusAt: (i) => (i % 5 === 0 ? S.SKIPPED.id : S.PASSED.id),
    arguments: [arg("flag", "string", "offline-sync")],
    steps: ["Read the flag", "Skip when it is off", "Sync when it is on"],
    attributes: [
      tag("periodic"),
      tag("feature-flag"),
      attr("behavior", "skip-every-5th"),
      attr("area", "sync"),
      attr("owner", "android"),
      attr("priority", "P2"),
    ],
  },
  {
    title: "Newly failing — API quota check",
    suite: "api",
    platform: "server",
    process: "junit",
    businessPath: "API/Documents",
    codeLanguage: "java",
    codePath: "com.nimbus.api.documents.QuotaTest#rejectsWhenFull",
    statusAt: (i, n) => (n - i <= 3 ? S.FAILED.id : S.PASSED.id),
    arguments: [arg("plan", "string", "free")],
    errorMessage: "Create returned 201 after the quota was exhausted",
    steps: [
      "Fill the workspace to the plan limit",
      "Create one more document",
      "Read the error code",
    ],
    attributes: [
      tag("timeline"),
      tag("regression"),
      tag("new-failure"),
      attr("behavior", "newly-failing"),
      attr("area", "documents"),
      attr("owner", "api"),
      attr("priority", "P0"),
    ],
  },
  {
    title: "Before: always passes — open the web console",
    suite: "web",
    platform: "web",
    process: "chrome",
    entityType: "beforeTest",
    businessPath: "Web/Sign-in",
    codeLanguage: "javascript",
    codePath: "src/web/support/browser.test.ts > Browser > opens chromium",
    statusAt: () => S.PASSED.id,
    arguments: [
      arg("browser", "string", "chromium"),
      arg("headless", "boolean", "true"),
    ],
    steps: ["Launch Chromium", "Open the console origin"],
    attributes: [
      tag("hook"),
      tag("stable"),
      attr("behavior", "before-always-pass"),
      attr("area", "setup"),
      attr("owner", "web"),
      attr("priority", "P0"),
    ],
  },
  {
    title: "Triaged to product bug — API tax region",
    suite: "api",
    platform: "server",
    process: "junit",
    businessPath: "API/Billing",
    codeLanguage: "java",
    codePath: "com.nimbus.api.billing.TaxTest#appliesRegionRate",
    statusAt: (i, n) =>
      i < Math.floor(n / 2) ? S.TO_INVESTIGATE.id : S.PRODUCT_BUG.id,
    arguments: [arg("region", "string", "EU")],
    errorMessage: "EU rate was 0",
    steps: ["Set the billing region", "Compute tax", "Compare with the rate card"],
    attributes: [
      tag("timeline"),
      tag("triage"),
      attr("behavior", "triaged-to-product-bug"),
      attr("area", "billing"),
      attr("owner", "api"),
      attr("priority", "P1"),
    ],
  },
  {
    title: "Fail → investigate → no defect — API idempotent create",
    suite: "api",
    platform: "server",
    process: "junit",
    businessPath: "API/Documents",
    codeLanguage: "java",
    codePath: "com.nimbus.api.documents.DocumentTest#replaysCreate",
    statusAt: (i, n) => {
      const third = Math.floor(n / 3);
      if (i < third) return S.FAILED.id;
      if (i < third * 2) return S.TO_INVESTIGATE.id;
      return S.NO_DEFECT.id;
    },
    arguments: [arg("requestId", "string", "req-7")],
    errorMessage: "Second response created another document",
    steps: [
      "POST /documents with the request id",
      "Repeat the same request",
      "Compare the two responses",
    ],
    attributes: [
      tag("timeline"),
      tag("triage"),
      tag("closed"),
      attr("behavior", "fail-investigate-no-defect"),
      attr("area", "documents"),
      attr("owner", "api"),
      attr("priority", "P2"),
    ],
  },
  {
    title: "Env noise then stable — API gateway",
    suite: "api",
    platform: "server",
    process: "junit",
    businessPath: "API/Auth",
    statusAt: (i, n) =>
      i < Math.floor(n / 3) ? S.SYSTEM_ISSUE.id : S.PASSED.id,
    errorMessage: "Gateway reset the connection",
    steps: ["Resolve the gateway", "Check health"],
    attributes: [
      tag("timeline"),
      tag("infra"),
      attr("behavior", "env-noise-then-stable"),
      attr("area", "auth"),
      attr("owner", "platform"),
      attr("priority", "P1"),
    ],
  },
  {
    title: "After: always passes — close the web console",
    suite: "web",
    platform: "web",
    process: "chrome",
    entityType: "afterTest",
    businessPath: "Web/Sign-in",
    statusAt: () => S.PASSED.id,
    steps: ["Close the page", "Stop the browser"],
    attributes: [
      tag("hook"),
      tag("stable"),
      attr("behavior", "after-always-pass"),
      attr("area", "teardown"),
      attr("owner", "web"),
      attr("priority", "P3"),
    ],
  },
  {
    title: "Skip then re-enabled — Windows background sync",
    suite: "client",
    platform: "windows",
    process: "vstest",
    businessPath: "Client/Windows/Sync",
    codeLanguage: "dotnet",
    codePath: "Nimbus.Client.Sync.SyncTests.RunsInBackground",
    statusAt: (i, n) => (i < Math.floor(n / 2) ? S.SKIPPED.id : S.PASSED.id),
    steps: [
      "Enable background sync",
      "Lock the session",
      "Confirm the queue drained",
    ],
    attributes: [
      tag("timeline"),
      tag("feature-flag"),
      attr("behavior", "skip-then-enabled"),
      attr("area", "sync"),
      attr("owner", "desktop"),
      attr("priority", "P2"),
    ],
  },
];

type LaunchPlan = {
  kind: Channel;
  title: string;
  /** Days ago relative to now (larger = older). */
  daysAgo: number;
  version: string;
  /** Index within this channel series (oldest → newest). */
  seriesIndex: number;
  seriesCount: number;
  scenarios: Scenario[];
  env: string;
};

const NIGHTLY_SNAPSHOT_VERSION = "3.2.0-SNAPSHOT";
const DEBUG_VERSION = "3.2.0-debug";
const NIGHTLY_COUNT = 12;
const RELEASE_COUNT = 6;
const DEBUG_COUNT = 4;

/** Early releases run a subset; later releases add more scenarios. */
const RELEASE_MIN_SCENARIOS = 8;

const DEBUG_SCENARIOS = SCENARIOS.filter((scenario) =>
  scenario.attributes?.some(
    (attribute) =>
      attribute.value === "smoke" ||
      attribute.value === "flaky" ||
      attribute.value === "triage" ||
      (attribute.key === "priority" && attribute.value === "P0"),
  ),
);

const STEP_FAILURE_STATUSES = new Set<StatusId>([
  S.FAILED.id,
  S.PRODUCT_BUG.id,
  S.AUTOMATION_BUG.id,
  S.SYSTEM_ISSUE.id,
  S.NO_DEFECT.id,
  S.TO_INVESTIGATE.id,
  S.ABORTED.id,
]);

function releaseVersion(seriesIndex: number): string {
  return `1.${seriesIndex}.0`;
}

function releaseScenarios(seriesIndex: number): Scenario[] {
  const count = Math.min(
    SCENARIOS.length,
    RELEASE_MIN_SCENARIOS + seriesIndex * 4,
  );
  return SCENARIOS.slice(0, count);
}

function buildLaunchPlans(): LaunchPlan[] {
  const plans: LaunchPlan[] = [];

  for (let i = 0; i < NIGHTLY_COUNT; i++) {
    const launchNumber = i + 1;
    plans.push({
      kind: "nightly",
      title: `Nightly ${NIGHTLY_SNAPSHOT_VERSION} #${String(launchNumber).padStart(2, "0")}`,
      daysAgo: NIGHTLY_COUNT - i,
      version: NIGHTLY_SNAPSHOT_VERSION,
      seriesIndex: i,
      seriesCount: NIGHTLY_COUNT,
      scenarios: SCENARIOS,
      env: launchNumber % 2 === 0 ? "staging" : "ci",
    });
  }

  for (let i = 0; i < RELEASE_COUNT; i++) {
    plans.push({
      kind: "release",
      title: `Release ${releaseVersion(i)}`,
      daysAgo:
        Math.max(
          1,
          Math.round(((RELEASE_COUNT - i) * NIGHTLY_COUNT) / RELEASE_COUNT),
        ) - 0.25,
      version: releaseVersion(i),
      seriesIndex: i,
      seriesCount: RELEASE_COUNT,
      scenarios: releaseScenarios(i),
      env: "staging",
    });
  }

  const debugTitles = [
    "Debug — web sign-in",
    "Debug — API documents",
    "Debug — Android sync",
    "Debug — Windows installer",
  ];
  for (let i = 0; i < DEBUG_COUNT; i++) {
    plans.push({
      kind: "debug",
      title: debugTitles[i] ?? `Debug #${i + 1}`,
      daysAgo: Math.max(0.5, (DEBUG_COUNT - i) * 2.5 - 0.5),
      version: DEBUG_VERSION,
      seriesIndex: i,
      seriesCount: DEBUG_COUNT,
      scenarios:
        DEBUG_SCENARIOS.length > 0 ? DEBUG_SCENARIOS : SCENARIOS.slice(0, 6),
      env: "local",
    });
  }

  return plans.sort((a, b) => b.daysAgo - a.daysAgo);
}

const client = await ensureAuthenticatedClient();
const entities = new CoreEntititesGenerator(client);

/** Stable identity samples keyed by scenario title (correlation + arguments). */
const samples = new Map<string, CreateTestResponse>();

function versionExternalArguments(version: string) {
  return [{ name: "version", type: "string", value: version }];
}

function withRunAttributes(
  scenario: Scenario,
  version: string,
  kind: Channel,
): Attribute[] {
  return [
    ...(scenario.attributes ?? []),
    attr("suite", scenario.suite),
    attr("platform", scenario.platform),
    attr("version", version),
    attr("channel", kind),
    tag(scenario.suite),
    tag(kind),
  ];
}

async function seedSteps(
  testId: string,
  scenario: Scenario,
  statusId: StatusId,
  started: Date,
  finished: Date,
) {
  const steps = scenario.steps;
  if (steps.length === 0) {
    return;
  }
  const startMs = started.getTime();
  const span = Math.max(finished.getTime() - startMs, steps.length);
  const failed = STEP_FAILURE_STATUSES.has(statusId);
  for (let i = 0; i < steps.length; i++) {
    const unsuccessful = failed && i === steps.length - 1;
    await entities.testSteps.create({
      testId,
      title: steps[i]!,
      startedTimestamp: new Date(startMs + Math.floor((span * i) / steps.length)),
      finishedTimestamp: new Date(
        startMs + Math.floor((span * (i + 1)) / steps.length),
      ),
      isSuccessful: !unsuccessful,
      errorMessage: unsuccessful
        ? (scenario.errorMessage ?? "Step failed")
        : undefined,
      thread: "main",
      process: scenario.process,
    });
  }
}

async function upsertScenario(
  scenario: Scenario,
  launch: { id: string },
  cursor: Date,
  plan: LaunchPlan,
): Promise<{ test: CreateTestResponse; nextCursor: Date }> {
  const startedTimestamp = after({
    timestamp: cursor,
    delayMilliseconds: 1000,
  });
  const finishedTimestamp = after({
    timestamp: startedTimestamp,
    delayMilliseconds: 1500,
  });
  const statusId = scenario.statusAt(plan.seriesIndex, plan.seriesCount);
  const entityType = scenario.entityType ?? "test";
  const sample = samples.get(scenario.title);
  const externalArguments = versionExternalArguments(plan.version);
  const attributes = withRunAttributes(scenario, plan.version, plan.kind);

  const test =
    sample === undefined
      ? await entities.tests.create({
          launchId: launch.id,
          entityType,
          title: scenario.title,
          statusId,
          startedTimestamp,
          finishedTimestamp,
          arguments: scenario.arguments,
          externalArguments,
          attributes,
          businessPath: scenario.businessPath,
          codeLanguage: scenario.codeLanguage,
          codePath: scenario.codePath,
        })
      : await entities.tests.create({
          launchId: launch.id,
          entityType: sample.entityType,
          title: sample.title,
          correlationId: sample.correlationId,
          arguments: sample.arguments,
          argumentsHash: sample.argumentsHash,
          externalArguments,
          attributes,
          businessPath: sample.businessPath,
          codeLanguage: sample.codeLanguage,
          codePath: sample.codePath,
          statusId,
          startedTimestamp,
          finishedTimestamp,
        });

  if (sample === undefined) {
    samples.set(scenario.title, test);
  }

  await seedSteps(
    test.id,
    scenario,
    statusId,
    new Date(startedTimestamp),
    new Date(finishedTimestamp),
  );

  return { test, nextCursor: new Date(finishedTimestamp) };
}

try {
  const withCodePath = SCENARIOS.filter((scenario) => scenario.codePath).length;
  const withArguments = SCENARIOS.filter(
    (scenario) => (scenario.arguments?.length ?? 0) > 0,
  ).length;
  if (withCodePath * 2 < SCENARIOS.length) {
    throw new Error("Most seed scenarios must set a code path.");
  }
  if (withArguments * 2 < SCENARIOS.length) {
    throw new Error("At least half of the seed scenarios must set arguments.");
  }

  const plans = buildLaunchPlans();

  for (let i = 0; i < plans.length; i++) {
    const plan = plans[i]!;
    const launch = await entities.launches.create({
      title: plan.title,
      startedTimestamp: sub(new Date(), {
        days: Math.floor(plan.daysAgo),
        hours: Math.round((plan.daysAgo % 1) * 24),
      }),
      attributes: [
        tag(plan.kind),
        attr("channel", plan.kind),
        attr("version", plan.version),
        attr("seed", "nimbus"),
        attr("env", plan.env),
        ...(i === plans.length - 1 ? [tag("latest")] : []),
      ],
    });

    let cursor = new Date(launch.startedTimestamp!);
    let lastTest: CreateTestResponse | undefined;

    for (const scenario of plan.scenarios) {
      const result = await upsertScenario(scenario, launch, cursor, plan);
      cursor = result.nextCursor;
      lastTest = result.test;
    }

    await client.patchLaunch({
      params: { id: launch.id },
      body: {
        finishedTimestamp: after({
          timestamp: lastTest!.finishedTimestamp!,
          delayMilliseconds: 2000,
        }),
      },
    });

    console.log(
      `Seeded ${plan.kind} launch ${i + 1}/${plans.length} (${plan.title}, version=${plan.version}, tests=${plan.scenarios.length}, id=${launch.id})`,
    );
  }

  console.log("Dev data seed finished.");
  console.log(
    `Channels: ${NIGHTLY_COUNT} nightly @ ${NIGHTLY_SNAPSHOT_VERSION}, ${RELEASE_COUNT} release (growing ${RELEASE_MIN_SCENARIOS}→${releaseScenarios(RELEASE_COUNT - 1).length}), ${DEBUG_COUNT} debug @ ${DEBUG_VERSION}.`,
  );
  console.log(
    `Scenarios: ${SCENARIOS.length}, code paths ${withCodePath}, with arguments ${withArguments}. Suites: web, api, client. Platforms: web, server, android, ios, deb, rpm, windows.`,
  );
  console.log("Scenarios:");
  for (const scenario of SCENARIOS) {
    const tags =
      scenario.attributes
        ?.map((attribute) =>
          attribute.key ? `${attribute.key}=${attribute.value}` : attribute.value,
        )
        .join(", ") ?? "";
    console.log(
      `  - [${scenario.suite}/${scenario.platform}] ${scenario.title}${tags ? ` [${tags}]` : ""}`,
    );
  }
} finally {
  await closeUserGeneratorDb();
}
