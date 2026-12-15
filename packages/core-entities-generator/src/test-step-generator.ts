import { faker } from "@faker-js/faker";
import type { CreateTestStepData } from "@total-report/core-contract/client";
import { toIso } from "./date-json.js";
import { ClientType } from "./types.js";
import { capitalizeFirstLetter } from "./utils-string.js";
import { firstDefined, newUuidV7 } from "./utils.js";

type TestStepBody = NonNullable<CreateTestStepData["body"]>;

/**
 * This class is responsible for generating test steps.
 */
export class TestStepsGenerator {
  client: ClientType;

  constructor(client: ClientType) {
    this.client = client;
  }

  async create(args: GenerateTestStepArgs) {
    const title =
      args?.title ??
      capitalizeFirstLetter(
        faker.word.adjective() +
          " " +
          faker.word.noun() +
          " " +
          faker.word.verb() +
          " " +
          faker.word.adverb(),
      );

    const startedTimestamp = toIso(
      firstDefined(
        args?.startedTimestamp,
        args?.finishedTimestamp,
        new Date(),
      ),
    )!;

    const response = await this.client.createTestStep({
      body: {
        ...args,
        title,
        id: args?.id ?? newUuidV7(),
        startedTimestamp,
        finishedTimestamp: toIso(args?.finishedTimestamp),
      },
    });
    if (response.status !== 201) {
      throw new Error(
        `Failed to create test step. Server response status ${response.status} body ${JSON.stringify(response.body)}`,
      );
    }
    return response.body;
  }
}

export type GenerateTestStepArgs = Omit<
  Partial<TestStepBody>,
  "startedTimestamp" | "finishedTimestamp" | "testId"
> &
  Pick<TestStepBody, "testId"> & {
    startedTimestamp?: Date | string;
    finishedTimestamp?: Date | string;
  };

export type CreateTestStepRequest = TestStepBody;
