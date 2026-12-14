import { CoreEntititesGenerator } from "@total-report/core-entities-generator/core-entities";
import { closeUserGeneratorDb } from "@total-report/core-entities-generator/user-generator";

import { contract } from "@total-report/core-contract/contract";
import { CreateTestResponse } from "@total-report/core-entities-generator/test";
import { after } from "@total-report/core-entities-generator/utils";
import { DEFAULT_TEST_STATUSES } from "@total-report/core-schema/constants";
import { initClient } from "@ts-rest/core";
import { sub } from "date-fns";

const coreServiceBaseUrl = process.env["CORE_SERVICE_BASE_URL"]!;

const SEED_USER = {
  email: process.env["SEED_USER_EMAIL"] ?? "seed@total-report.local",
  password: process.env["SEED_USER_PASSWORD"] ?? "Passw0rd!",
  name: process.env["SEED_USER_NAME"] ?? "Dev Seed User",
};

const S = DEFAULT_TEST_STATUSES;

const publicClient = initClient(contract, {
  baseUrl: coreServiceBaseUrl,
  baseHeaders: {},
});

const createAuthenticatedClient = (accessToken: string) =>
  initClient(contract, {
    baseUrl: coreServiceBaseUrl,
    baseHeaders: { Authorization: `Bearer ${accessToken}` },
  });

async function ensureAuthenticatedClient() {
  const loginExisting = await publicClient.login({
    body: { email: SEED_USER.email, password: SEED_USER.password },
  });

  if (loginExisting.status === 200) {
    console.log(`Logged in as existing seed user ${SEED_USER.email}`);
    return createAuthenticatedClient(loginExisting.body.tokens.accessToken);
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
  return createAuthenticatedClient(loginCreated.body.tokens.accessToken);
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

const launchesCount = 20;

const client = await ensureAuthenticatedClient();
const entities = new CoreEntititesGenerator(client);

const samples = new Map<string, CreateTestResponse>();

async function upsertScenario(
  scenario: Scenario,
  launch: { id: string; startedTimestamp: string | Date },
  cursor: Date,
  launchIndex: number,
): Promise<{ test: CreateTestResponse; nextCursor: Date }> {
  const startedTimestamp = after({
    timestamp: cursor,
    delayMilliseconds: 1000,
  });
  const finishedTimestamp = after({
    timestamp: startedTimestamp,
    delayMilliseconds: 1500,
  });
  const statusId = scenario.statusAt(launchIndex, launchesCount);
  const entityType = scenario.entityType ?? "test";
  const sample = samples.get(scenario.title);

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
          attributes: scenario.attributes,
          businessPath: scenario.businessPath,
        })
      : await entities.tests.createBySample({
          sample,
          launch,
          startedTimestamp,
          finishedTimestamp,
          statusId,
        });

  if (sample === undefined) {
    samples.set(scenario.title, test);
  }

  return { test, nextCursor: new Date(finishedTimestamp) };
}

try {
  for (let i = 0; i < launchesCount; i++) {
    const launchNumber = i + 1;
    const launch = await entities.launches.create({
      title: `Nightly CI #${String(launchNumber).padStart(2, "0")}`,
      startedTimestamp: sub(new Date(), { days: launchesCount - i }),
      attributes: [
        tag("nightly"),
        attr("suite", "nightly"),
        attr("seed", "behavior-catalog"),
        attr("env", launchNumber % 2 === 0 ? "staging" : "ci"),
        ...(launchNumber % 5 === 0 ? [tag("milestone")] : []),
        ...(launchNumber === launchesCount ? [tag("latest")] : []),
      ],
    });

    let cursor = new Date(launch.startedTimestamp!);
    let lastTest: CreateTestResponse | undefined;

    for (const scenario of SCENARIOS) {
      const result = await upsertScenario(scenario, launch, cursor, i);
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
      `Seeded launch ${launchNumber}/${launchesCount} (${launch.title}, id=${launch.id}) with ${SCENARIOS.length} scenarios`,
    );
  }

  console.log("Dev data seed finished.");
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
