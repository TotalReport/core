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
};

/**
 * Named scenarios for UI investigation:
 * - stable outcomes (always pass/fail/skip/…)
 * - periodic flips
 * - triage / fix timelines across launches
 *
 * Tags: bare values (`flaky`, `smoke`) and key=value (`area=checkout`, `behavior=always-pass`).
 */
const SCENARIOS: Scenario[] = [
  // --- Stable ---
  {
    title: "Always passes — checkout happy path",
    businessPath: "Checkout/Cart",
    codeLanguage: "java",
    codePath: "com.example.checkout.CartTest#addsItem",
    statusAt: () => S.PASSED.id,
    attributes: [
      tag("stable"),
      tag("smoke"),
      attr("behavior", "always-pass"),
      attr("area", "checkout"),
      attr("owner", "payments"),
      attr("priority", "P0"),
    ],
  },
  {
    title: "Always fails — broken assertion",
    businessPath: "Checkout/Cart",
    codeLanguage: "java",
    codePath: "com.example.checkout.CartTest#removesItem",
    statusAt: () => S.FAILED.id,
    attributes: [
      tag("stable"),
      tag("regression"),
      attr("behavior", "always-fail"),
      attr("area", "checkout"),
      attr("owner", "payments"),
      attr("priority", "P1"),
    ],
  },
  {
    title: "Always product bug — price rounding",
    businessPath: "Catalog/Pricing",
    codeLanguage: "python",
    codePath: "tests/test_pricing.py::TestRounding::test_half_up",
    statusAt: () => S.PRODUCT_BUG.id,
    attributes: [
      tag("stable"),
      tag("known-bug"),
      attr("behavior", "always-product-bug"),
      attr("area", "pricing"),
      attr("owner", "catalog"),
      attr("priority", "P1"),
    ],
  },
  {
    title: "Always system issue — payment gateway down",
    businessPath: "Checkout/Payment",
    statusAt: () => S.SYSTEM_ISSUE.id,
    attributes: [
      tag("stable"),
      tag("infra"),
      attr("behavior", "always-system-issue"),
      attr("area", "payments"),
      attr("owner", "platform"),
      attr("priority", "P0"),
    ],
  },
  {
    title: "Always automation bug — brittle selector",
    businessPath: "Storefront/UI",
    codeLanguage: "javascript",
    codePath: "src/storefront/cart.test.ts > Cart > selects a line",
    statusAt: () => S.AUTOMATION_BUG.id,
    attributes: [
      tag("stable"),
      tag("automation"),
      attr("behavior", "always-automation-bug"),
      attr("area", "ui"),
      attr("owner", "qa"),
      attr("priority", "P2"),
    ],
  },
  {
    title: "Always no defect — expected 404 for deleted SKU",
    businessPath: "Catalog/SKU",
    statusAt: () => S.NO_DEFECT.id,
    attributes: [
      tag("stable"),
      tag("negative"),
      attr("behavior", "always-no-defect"),
      attr("area", "catalog"),
      attr("owner", "catalog"),
      attr("priority", "P3"),
    ],
  },
  {
    title: "Always skipped — feature flag off",
    businessPath: "Experiments/Flags",
    statusAt: () => S.SKIPPED.id,
    attributes: [
      tag("stable"),
      tag("feature-flag"),
      attr("behavior", "always-skip"),
      attr("area", "experiments"),
      attr("owner", "growth"),
      attr("priority", "P3"),
    ],
  },
  {
    title: "Always aborted — suite timeout",
    businessPath: "CI/Timeouts",
    codeLanguage: "go",
    codePath: "github.com/example/repo/ci.TestSuite/timeout",
    statusAt: () => S.ABORTED.id,
    attributes: [
      tag("stable"),
      tag("timeout"),
      attr("behavior", "always-abort"),
      attr("area", "ci"),
      attr("owner", "platform"),
      attr("priority", "P2"),
    ],
  },
  {
    title: "Always passed with warning — soft console errors",
    businessPath: "Storefront/Frontend",
    codeLanguage: "javascript",
    codePath: "src/storefront/home.test.ts > Home > logs a warning",
    statusAt: () => S.PASSED_WITH_WARNING.id,
    attributes: [
      tag("stable"),
      tag("warning"),
      attr("behavior", "always-warning"),
      attr("area", "frontend"),
      attr("owner", "web"),
      attr("priority", "P2"),
    ],
  },
  {
    title: "Always to investigate — unclassified flake",
    statusAt: () => S.TO_INVESTIGATE.id,
    attributes: [
      tag("stable"),
      tag("triage"),
      attr("behavior", "always-to-investigate"),
      attr("area", "checkout"),
      attr("owner", "qa"),
      attr("priority", "P1"),
    ],
  },

  // --- Periodic ---
  {
    title: "Passes periodically — every 3rd launch green",
    statusAt: (i) => (i % 3 === 2 ? S.PASSED.id : S.FAILED.id),
    attributes: [
      tag("periodic"),
      tag("regression"),
      attr("behavior", "pass-every-3rd"),
      attr("area", "search"),
      attr("owner", "discovery"),
      attr("priority", "P1"),
    ],
  },
  {
    title: "Fails periodically — every 4th launch red",
    statusAt: (i) => (i % 4 === 3 ? S.FAILED.id : S.PASSED.id),
    attributes: [
      tag("periodic"),
      tag("smoke"),
      attr("behavior", "fail-every-4th"),
      attr("area", "auth"),
      attr("owner", "identity"),
      attr("priority", "P0"),
    ],
  },
  {
    title: "Skipped periodically — weekend maintenance skip",
    statusAt: (i) => (i % 5 === 0 ? S.SKIPPED.id : S.PASSED.id),
    attributes: [
      tag("periodic"),
      tag("maintenance"),
      attr("behavior", "skip-every-5th"),
      attr("area", "billing"),
      attr("owner", "finance"),
      attr("priority", "P2"),
    ],
  },
  {
    title: "Aborted periodically — intermittent runner kill",
    statusAt: (i) => (i % 6 === 5 ? S.ABORTED.id : S.PASSED.id),
    attributes: [
      tag("periodic"),
      tag("infra"),
      attr("behavior", "abort-every-6th"),
      attr("area", "ci"),
      attr("owner", "platform"),
      attr("priority", "P2"),
    ],
  },
  {
    title: "Warning periodically — noisy logs every other run",
    statusAt: (i) =>
      i % 2 === 0 ? S.PASSED.id : S.PASSED_WITH_WARNING.id,
    attributes: [
      tag("periodic"),
      tag("warning"),
      attr("behavior", "warning-every-other"),
      attr("area", "frontend"),
      attr("owner", "web"),
      attr("priority", "P3"),
    ],
  },
  {
    title: "Flaky pass / to-investigate — alternating",
    statusAt: (i) =>
      i % 2 === 0 ? S.PASSED.id : S.TO_INVESTIGATE.id,
    attributes: [
      tag("flaky"),
      tag("triage"),
      attr("behavior", "flaky-pass-investigate"),
      attr("area", "cart"),
      attr("owner", "payments"),
      attr("priority", "P1"),
    ],
  },
  {
    title: "Flaky pass / fail — classic flake",
    statusAt: (i) => (i % 2 === 0 ? S.PASSED.id : S.FAILED.id),
    attributes: [
      tag("flaky"),
      tag("smoke"),
      attr("behavior", "flaky-pass-fail"),
      attr("area", "auth"),
      attr("owner", "identity"),
      attr("priority", "P0"),
    ],
  },

  // --- Timeline / triage stories (oldest → newest) ---
  {
    title: "Recently fixed automation bug — green last 5 launches",
    statusAt: (i, n) =>
      n - i <= 5 ? S.PASSED.id : S.AUTOMATION_BUG.id,
    attributes: [
      tag("timeline"),
      tag("automation"),
      tag("fixed"),
      attr("behavior", "fixed-automation-bug"),
      attr("area", "ui"),
      attr("owner", "qa"),
      attr("priority", "P1"),
    ],
  },
  {
    title: "Newly failing — broke in last 3 launches",
    statusAt: (i, n) => (n - i <= 3 ? S.FAILED.id : S.PASSED.id),
    attributes: [
      tag("timeline"),
      tag("regression"),
      tag("new-failure"),
      attr("behavior", "newly-failing"),
      attr("area", "checkout"),
      attr("owner", "payments"),
      attr("priority", "P0"),
    ],
  },
  {
    title: "Triaged to product bug — TI then PB from mid-history",
    statusAt: (i, n) =>
      i < Math.floor(n / 2) ? S.TO_INVESTIGATE.id : S.PRODUCT_BUG.id,
    attributes: [
      tag("timeline"),
      tag("triage"),
      attr("behavior", "triaged-to-product-bug"),
      attr("area", "pricing"),
      attr("owner", "catalog"),
      attr("priority", "P1"),
    ],
  },
  {
    title: "Env noise then stable — SI early, then passed",
    statusAt: (i, n) =>
      i < Math.floor(n / 3) ? S.SYSTEM_ISSUE.id : S.PASSED.id,
    attributes: [
      tag("timeline"),
      tag("infra"),
      attr("behavior", "env-noise-then-stable"),
      attr("area", "payments"),
      attr("owner", "platform"),
      attr("priority", "P1"),
    ],
  },
  {
    title: "Skip then re-enabled — skipped first half, then passed",
    statusAt: (i, n) =>
      i < Math.floor(n / 2) ? S.SKIPPED.id : S.PASSED.id,
    attributes: [
      tag("timeline"),
      tag("feature-flag"),
      attr("behavior", "skip-then-enabled"),
      attr("area", "experiments"),
      attr("owner", "growth"),
      attr("priority", "P2"),
    ],
  },
  {
    title: "Pass → warning → fail — degrading trend",
    statusAt: (i, n) => {
      const third = Math.floor(n / 3);
      if (i < third) return S.PASSED.id;
      if (i < third * 2) return S.PASSED_WITH_WARNING.id;
      return S.FAILED.id;
    },
    attributes: [
      tag("timeline"),
      tag("degrading"),
      attr("behavior", "pass-warning-fail"),
      attr("area", "frontend"),
      attr("owner", "web"),
      attr("priority", "P1"),
    ],
  },
  {
    title: "Fail → investigate → no defect — closed as expected",
    statusAt: (i, n) => {
      const third = Math.floor(n / 3);
      if (i < third) return S.FAILED.id;
      if (i < third * 2) return S.TO_INVESTIGATE.id;
      return S.NO_DEFECT.id;
    },
    attributes: [
      tag("timeline"),
      tag("triage"),
      tag("closed"),
      attr("behavior", "fail-investigate-no-defect"),
      attr("area", "catalog"),
      attr("owner", "catalog"),
      attr("priority", "P2"),
    ],
  },

  // --- Hooks ---
  {
    title: "Before: always passes — open browser",
    entityType: "beforeTest",
    statusAt: () => S.PASSED.id,
    arguments: [
      { name: "browser", type: "string", value: "chromium" },
      { name: "headless", type: "boolean", value: "true" },
    ],
    attributes: [
      tag("hook"),
      tag("stable"),
      attr("behavior", "before-always-pass"),
      attr("area", "setup"),
      attr("owner", "qa"),
      attr("priority", "P0"),
    ],
  },
  {
    title: "Before: fails periodically — login flaky every 3rd",
    entityType: "beforeTest",
    statusAt: (i) => (i % 3 === 0 ? S.FAILED.id : S.PASSED.id),
    attributes: [
      tag("hook"),
      tag("periodic"),
      tag("flaky"),
      attr("behavior", "before-fail-every-3rd"),
      attr("area", "auth"),
      attr("owner", "identity"),
      attr("priority", "P0"),
    ],
  },
  {
    title: "After: always passes — close browser",
    entityType: "afterTest",
    statusAt: () => S.PASSED.id,
    attributes: [
      tag("hook"),
      tag("stable"),
      attr("behavior", "after-always-pass"),
      attr("area", "teardown"),
      attr("owner", "qa"),
      attr("priority", "P3"),
    ],
  },
  {
    title: "After: aborted periodically — teardown timeout",
    entityType: "afterTest",
    statusAt: (i) => (i % 4 === 3 ? S.ABORTED.id : S.PASSED.id),
    attributes: [
      tag("hook"),
      tag("periodic"),
      tag("timeout"),
      attr("behavior", "after-abort-every-4th"),
      attr("area", "teardown"),
      attr("owner", "platform"),
      attr("priority", "P2"),
    ],
  },
];

type SuiteKind = "nightly" | "release" | "manual";

type LaunchPlan = {
  kind: SuiteKind;
  title: string;
  /** Days ago relative to now (larger = older). */
  daysAgo: number;
  version: string;
  /** Index within this suite series (oldest → newest). */
  seriesIndex: number;
  seriesCount: number;
  scenarios: Scenario[];
  env: string;
};

const NIGHTLY_SNAPSHOT_VERSION = "3.2.0-SNAPSHOT";
const NIGHTLY_COUNT = 12;
const RELEASE_COUNT = 6;
const MANUAL_COUNT = 4;

/** Early releases run a subset; later releases add more scenarios. */
const RELEASE_MIN_SCENARIOS = 8;

const MANUAL_SCENARIOS = SCENARIOS.filter((s) =>
  s.attributes?.some(
    (a) =>
      a.value === "smoke" ||
      a.value === "flaky" ||
      a.value === "triage" ||
      (a.key === "priority" && a.value === "P0"),
  ),
);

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
      title: `Nightly CI #${String(launchNumber).padStart(2, "0")}`,
      daysAgo: NIGHTLY_COUNT - i,
      version: NIGHTLY_SNAPSHOT_VERSION,
      seriesIndex: i,
      seriesCount: NIGHTLY_COUNT,
      scenarios: SCENARIOS,
      env: launchNumber % 2 === 0 ? "staging" : "ci",
    });
  }

  for (let i = 0; i < RELEASE_COUNT; i++) {
    const launchNumber = i + 1;
    plans.push({
      kind: "release",
      title: `Release ${releaseVersion(i)}`,
      // Spread releases across the same window, slightly offset from nightlies.
      daysAgo: Math.max(1, Math.round(((RELEASE_COUNT - i) * NIGHTLY_COUNT) / RELEASE_COUNT)) - 0.25,
      version: releaseVersion(i),
      seriesIndex: i,
      seriesCount: RELEASE_COUNT,
      scenarios: releaseScenarios(i),
      env: "staging",
    });
  }

  const manualTitles = [
    "Manual debug — checkout",
    "Debug session — auth flake",
    "Manual verification — pricing",
    "Local debug — smoke subset",
  ];
  for (let i = 0; i < MANUAL_COUNT; i++) {
    plans.push({
      kind: "manual",
      title: manualTitles[i] ?? `Manual / Debug #${i + 1}`,
      daysAgo: Math.max(0.5, (MANUAL_COUNT - i) * 2.5 - 0.5),
      version: i === MANUAL_COUNT - 1 ? "local" : `debug-${String(i + 1).padStart(2, "0")}`,
      seriesIndex: i,
      seriesCount: MANUAL_COUNT,
      scenarios:
        MANUAL_SCENARIOS.length > 0
          ? MANUAL_SCENARIOS
          : SCENARIOS.slice(0, 6),
      env: i % 2 === 0 ? "local" : "staging",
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

function withVersionAttributes(
  base: Attribute[] | undefined,
  version: string,
  kind: SuiteKind,
): Attribute[] {
  return [
    ...(base ?? []),
    attr("version", version),
    attr("suite", kind),
    tag(kind),
  ];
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
  const attributes = withVersionAttributes(
    scenario.attributes,
    plan.version,
    plan.kind,
  );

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

  return { test, nextCursor: new Date(finishedTimestamp) };
}

try {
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
        attr("suite", plan.kind),
        attr("version", plan.version),
        attr("seed", "behavior-catalog"),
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
    `Suites: ${NIGHTLY_COUNT} nightly @ ${NIGHTLY_SNAPSHOT_VERSION}, ${RELEASE_COUNT} release (growing ${RELEASE_MIN_SCENARIOS}→${releaseScenarios(RELEASE_COUNT - 1).length}), ${MANUAL_COUNT} manual/debug.`,
  );
  console.log("Scenarios:");
  for (const scenario of SCENARIOS) {
    const tags =
      scenario.attributes
        ?.map((a) => (a.key ? `${a.key}=${a.value}` : a.value))
        .join(", ") ?? "";
    console.log(
      `  - [${scenario.entityType ?? "test"}] ${scenario.title}${tags ? ` [${tags}]` : ""}`,
    );
  }
} finally {
  await closeUserGeneratorDb();
}
