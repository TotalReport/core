import { CoreEntititesGenerator } from "@total-report/core-entities-generator/core-entities";
import { closeUserGeneratorDb } from "@total-report/core-entities-generator/user-generator";

import { contract } from "@total-report/core-contract/contract";
import { CreateTestResponse } from "@total-report/core-entities-generator/test";
import { after } from "@total-report/core-entities-generator/utils";
import { DEFAULT_TEST_STATUSES } from "@total-report/core-schema/constants";
import { initClient } from "@ts-rest/core";
import { add, sub } from "date-fns";

const coreServiceBaseUrl = process.env["CORE_SERVICE_BASE_URL"]!;

const SEED_USER = {
  email: process.env["SEED_USER_EMAIL"] ?? "seed@total-report.local",
  password: process.env["SEED_USER_PASSWORD"] ?? "Passw0rd!",
  name: process.env["SEED_USER_NAME"] ?? "Dev Seed User",
};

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

const client = await ensureAuthenticatedClient();
const entities = new CoreEntititesGenerator(client);

const launchesCount = 20;
let passedTest: CreateTestResponse | undefined = undefined;
let failedTest: CreateTestResponse | undefined = undefined;
let flakyToInvestigateTest: CreateTestResponse | undefined = undefined;
let resolvedAutomationBugTest: CreateTestResponse | undefined = undefined;
let productBugTest: CreateTestResponse | undefined = undefined;
let systemIssueTest: CreateTestResponse | undefined = undefined;
let noDefectTest: CreateTestResponse | undefined = undefined;
let skippedTest: CreateTestResponse | undefined = undefined;
let abortedTest: CreateTestResponse | undefined = undefined;

try {
  for (let i = 0; i < launchesCount; i++) {
    const launch = await entities.launches.create({
      startedTimestamp: sub(new Date(), { days: launchesCount - i }),
    });

    const beforeTest = await entities.tests.createBeforeTest({
      launchId: launch.id,
      statusId: DEFAULT_TEST_STATUSES.PASSED.id,
      startedTimestamp: add(new Date(launch.startedTimestamp!), {
        seconds: 1,
      }),
      finishedTimestamp: add(new Date(launch.startedTimestamp!), {
        seconds: 2,
      }),
      arguments: [
        {
          name: "arg1",
          type: "string",
          value: "value1",
        },
        {
          name: "arg2",
          type: "number",
          value: "2",
        },
      ],
    });

    passedTest =
      passedTest === undefined
        ? await entities.tests.createTest({
            launchId: launch.id,
            startedTimestamp: after({
              timestamp: beforeTest.finishedTimestamp!,
              delayMilliseconds: 1000,
            }),
            finishedTimestamp: after({
              timestamp: beforeTest.finishedTimestamp!,
              delayMilliseconds: 2000,
            }),
            statusId: DEFAULT_TEST_STATUSES.PASSED.id,
          })
        : await entities.tests.createBySample({
            sample: passedTest,
            launch: launch,
            startedTimestamp: after({
              timestamp: beforeTest.finishedTimestamp!,
              delayMilliseconds: 1000,
            }),
            finishedTimestamp: after({
              timestamp: beforeTest.finishedTimestamp!,
              delayMilliseconds: 2000,
            }),
            statusId: DEFAULT_TEST_STATUSES.PASSED.id,
          });

    failedTest =
      failedTest === undefined
        ? await entities.tests.createTest({
            launchId: launch.id,
            startedTimestamp: after({
              timestamp: passedTest.finishedTimestamp!,
              delayMilliseconds: 1,
            }),
            finishedTimestamp: after({
              timestamp: passedTest.finishedTimestamp!,
              delayMilliseconds: 2,
            }),
            statusId: DEFAULT_TEST_STATUSES.FAILED.id,
          })
        : await entities.tests.createBySample({
            sample: failedTest,
            launch: launch,
            startedTimestamp: after({
              timestamp: passedTest.finishedTimestamp!,
              delayMilliseconds: 1,
            }),
            finishedTimestamp: after({
              timestamp: passedTest.finishedTimestamp!,
              delayMilliseconds: 2,
            }),
            statusId: DEFAULT_TEST_STATUSES.FAILED.id,
          });

    const flakyStatus =
      i % 2 === 0
        ? DEFAULT_TEST_STATUSES.PASSED.id
        : DEFAULT_TEST_STATUSES.TO_INVESTIGATE.id;
    flakyToInvestigateTest =
      flakyToInvestigateTest === undefined
        ? await entities.tests.createTest({
            launchId: launch.id,

            startedTimestamp: after({
              timestamp: passedTest.finishedTimestamp!,
              delayMilliseconds: 1,
            }),
            finishedTimestamp: after({
              timestamp: passedTest.finishedTimestamp!,
              delayMilliseconds: 2,
            }),
            statusId: flakyStatus,
          })
        : await entities.tests.createBySample({
            sample: flakyToInvestigateTest,
            launch: launch,
            startedTimestamp: after({
              timestamp: passedTest.finishedTimestamp!,
              delayMilliseconds: 1,
            }),
            finishedTimestamp: after({
              timestamp: passedTest.finishedTimestamp!,
              delayMilliseconds: 2,
            }),
            statusId: flakyStatus,
          });

    const resolvedAutomationBugStatus =
      launchesCount - i <= 5
        ? DEFAULT_TEST_STATUSES.PASSED.id
        : DEFAULT_TEST_STATUSES.AUTOMATION_BUG.id;

    resolvedAutomationBugTest =
      resolvedAutomationBugTest === undefined
        ? await entities.tests.createTest({
            launchId: launch.id,
            statusId: resolvedAutomationBugStatus,

            startedTimestamp: after({
              timestamp: flakyToInvestigateTest.finishedTimestamp!,
              delayMilliseconds: 1,
            }),
            finishedTimestamp: after({
              timestamp: flakyToInvestigateTest.finishedTimestamp!,
              delayMilliseconds: 2,
            }),
          })
        : await entities.tests.createBySample({
            sample: resolvedAutomationBugTest,
            launch: launch,
            statusId: resolvedAutomationBugStatus,

            startedTimestamp: after({
              timestamp: flakyToInvestigateTest.finishedTimestamp!,
              delayMilliseconds: 1,
            }),
            finishedTimestamp: after({
              timestamp: flakyToInvestigateTest.finishedTimestamp!,
              delayMilliseconds: 2,
            }),
          });

    productBugTest =
      productBugTest === undefined
        ? await entities.tests.createTest({
            launchId: launch.id,
            statusId: DEFAULT_TEST_STATUSES.PRODUCT_BUG.id,
            startedTimestamp: after({
              timestamp: resolvedAutomationBugTest.finishedTimestamp!,
              delayMilliseconds: 1,
            }),
            finishedTimestamp: after({
              timestamp: resolvedAutomationBugTest.finishedTimestamp!,
              delayMilliseconds: 2,
            }),
          })
        : await entities.tests.createBySample({
            sample: productBugTest,
            launch: launch,
            statusId: DEFAULT_TEST_STATUSES.PRODUCT_BUG.id,
            startedTimestamp: after({
              timestamp: resolvedAutomationBugTest.finishedTimestamp!,
              delayMilliseconds: 1,
            }),
            finishedTimestamp: after({
              timestamp: resolvedAutomationBugTest.finishedTimestamp!,
              delayMilliseconds: 2,
            }),
          });

    systemIssueTest =
      systemIssueTest === undefined
        ? await entities.tests.createTest({
            launchId: launch.id,
            statusId: DEFAULT_TEST_STATUSES.SYSTEM_ISSUE.id,
            startedTimestamp: after({
              timestamp: productBugTest.finishedTimestamp!,
              delayMilliseconds: 1,
            }),
            finishedTimestamp: after({
              timestamp: productBugTest.finishedTimestamp!,
              delayMilliseconds: 2,
            }),
          })
        : await entities.tests.createBySample({
            sample: systemIssueTest,
            launch: launch,
            statusId: DEFAULT_TEST_STATUSES.SYSTEM_ISSUE.id,
            startedTimestamp: after({
              timestamp: productBugTest.finishedTimestamp!,
              delayMilliseconds: 1,
            }),
            finishedTimestamp: after({
              timestamp: productBugTest.finishedTimestamp!,
              delayMilliseconds: 2,
            }),
          });

    noDefectTest =
      noDefectTest === undefined
        ? await entities.tests.createTest({
            launchId: launch.id,
            statusId: DEFAULT_TEST_STATUSES.NO_DEFECT.id,
            startedTimestamp: after({
              timestamp: systemIssueTest.finishedTimestamp!,
              delayMilliseconds: 1,
            }),
            finishedTimestamp: after({
              timestamp: systemIssueTest.finishedTimestamp!,
              delayMilliseconds: 2,
            }),
          })
        : await entities.tests.createBySample({
            sample: noDefectTest,
            launch: launch,
            statusId: DEFAULT_TEST_STATUSES.NO_DEFECT.id,
            startedTimestamp: after({
              timestamp: systemIssueTest.finishedTimestamp!,
              delayMilliseconds: 1,
            }),
            finishedTimestamp: after({
              timestamp: systemIssueTest.finishedTimestamp!,
              delayMilliseconds: 2,
            }),
          });

    skippedTest =
      skippedTest === undefined
        ? await entities.tests.createTest({
            launchId: launch.id,
            statusId: DEFAULT_TEST_STATUSES.SKIPPED.id,
            startedTimestamp: after({
              timestamp: noDefectTest.finishedTimestamp!,
              delayMilliseconds: 1,
            }),
            finishedTimestamp: after({
              timestamp: noDefectTest.finishedTimestamp!,
              delayMilliseconds: 2,
            }),
          })
        : await entities.tests.createBySample({
            sample: skippedTest,
            launch: launch,
            statusId: DEFAULT_TEST_STATUSES.SKIPPED.id,
            startedTimestamp: after({
              timestamp: noDefectTest.finishedTimestamp!,
              delayMilliseconds: 1,
            }),
            finishedTimestamp: after({
              timestamp: noDefectTest.finishedTimestamp!,
              delayMilliseconds: 2,
            }),
          });

    abortedTest =
      abortedTest === undefined
        ? await entities.tests.createTest({
            launchId: launch.id,
            statusId: DEFAULT_TEST_STATUSES.ABORTED.id,
            startedTimestamp: after({
              timestamp: skippedTest.finishedTimestamp!,
              delayMilliseconds: 1,
            }),
            finishedTimestamp: after({
              timestamp: skippedTest.finishedTimestamp!,
              delayMilliseconds: 2,
            }),
          })
        : await entities.tests.createBySample({
            sample: abortedTest,
            launch: launch,
            statusId: DEFAULT_TEST_STATUSES.ABORTED.id,
            startedTimestamp: after({
              timestamp: skippedTest.finishedTimestamp!,
              delayMilliseconds: 1,
            }),
            finishedTimestamp: after({
              timestamp: skippedTest.finishedTimestamp!,
              delayMilliseconds: 2,
            }),
          });

    await client.patchLaunch({
      params: { id: launch.id },
      body: {
        finishedTimestamp: after({
          timestamp: abortedTest.finishedTimestamp!,
          delayMilliseconds: 2000,
        }),
      },
    });

    console.log(`Seeded launch ${i + 1}/${launchesCount} (id=${launch.id})`);
  }

  console.log("Dev data seed finished.");
} finally {
  await closeUserGeneratorDb();
}
