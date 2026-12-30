import { faker } from "@faker-js/faker";
import { ClientType } from "./types.js";
import { LaunchesGenerator } from "./launch-generator.js";
import { assertEquals, firstDefined, newUuidV7 } from "./utils.js";
import type {
  CreateTestData,
  CreateTestResponse,
} from "@total-report/core-contract/client";
import { toIso } from "./date-json.js";
import { capitalizeFirstLetter } from "./utils-string.js";

/**
 * This class is responsible for generating tests.
 */
export class TestsGenerator {
  client: ClientType;

  constructor(client: ClientType) {
    this.client = client;
    this.create = this.create.bind(this);
    this.createMultiple = this.createMultiple.bind(this);
  }

  /**
   * Creates a new setup with default values.
   *
   * @param args The parameters to create the setup with.
   * @return The created setup.
   */
  async createSetup(
    args: GenerateTestArgs | undefined,
  ): Promise<CreateTestResponse> {
    return await this.create({
      ...args,
      entityType: "setup",
    });
  }

  /**
   * Creates a new test with default values.
   *
   * @param args The parameters to create the test with.
   * @return The created test.
   */
  async createTest(
    args: GenerateTestArgs | undefined,
  ): Promise<CreateTestResponse> {
    return await this.create({
      ...args,
      entityType: "test",
    });
  }

  /**
   * Creates a new teardown with default values.
   *
   * @param args The parameters to create the teardown with.
   * @return The created teardown.
   */
  async createTeardown(
    args: GenerateTestArgs | undefined,
  ): Promise<CreateTestResponse> {
    return await this.create({
      ...args,
      entityType: "teardown",
    });
  }

  /**
   * Creates a new test.
   *
   * @param args The parameters to create the test with.
   * @returns The created test.
   */
  async create(args: GenerateTestEntityArgs): Promise<CreateTestResponse> {
    const launchId =
      args?.launchId ?? (await new LaunchesGenerator(this.client).create()).id;

    const name =
      args?.name ??
      capitalizeFirstLetter(
        faker.word.adjective() +
          " " +
          faker.word.noun() +
          " " +
          faker.word.verb() +
          " " +
          faker.word.adverb(),
      );

    const now = new Date();
    const startedTimestamp = firstDefined(
      args?.startedTimestamp,
      args?.finishedTimestamp,
      now,
    );
    const finishedTimestamp =
      args?.statusId === undefined
        ? args?.finishedTimestamp
        : firstDefined(args?.finishedTimestamp, args?.startedTimestamp, now);

    const response = await this.client.createTest({
      body: {
        ...args,
        id: args?.id ?? newUuidV7(),
        startedTimestamp: toIso(startedTimestamp as Date | string)!,
        finishedTimestamp: toIso(finishedTimestamp as Date | string | undefined),
        launchId: launchId,
        name: name,
      },
    });

    assertEquals(
      response.status,
      201,
      `Failed to create test. Server response status ${response.status}, body ${JSON.stringify(response.body)}`,
    );

    return response.body as CreateTestResponse;
  }

  /**
   * Creates multiple setups.
   *
   * @param count The number of setups to create.
   * @param argsProvider The function that provides the parameters for each setup.
   * @returns The created setups.
   */
  async createMultipleSetups(
    count: number,
    argsProvider: (index: number) => GenerateTestArgs | undefined,
  ): Promise<Array<CreateTestResponse>> {
    const result = Array.from({ length: count }).map(
      async (_, i) => await this.createSetup(argsProvider(i)),
    );
    return await Promise.all(result);
  }

  /**
   * Creates multiple tests.
   *
   * @param count The number of tests to create.
   * @param argsProvider The function that provides the parameters for each test.
   * @returns The created tests.
   */
  async createMultipleTests(
    count: number,
    argsProvider: (index: number) => GenerateTestArgs,
  ): Promise<Array<CreateTestResponse>> {
    const result = Array.from({ length: count }).map(
      async (_, i) => await this.createTest(argsProvider(i)),
    );
    return await Promise.all(result);
  }

  /**
   * Creates multiple teardowns.
   * 
   * @param count The number of teardowns to create.
   * @param argsProvider The function that provides the parameters for each teardown.
   * @returns The created teardowns.
   */
  async createMultipleTeardowns(
    count: number,
    argsProvider: (index: number) => GenerateTestArgs | undefined,
  ): Promise<Array<CreateTestResponse>> {
    const result = Array.from({ length: count }).map(
      async (_, i) => await this.createTeardown(argsProvider(i)),
    );
    return await Promise.all(result);
  }

  /**
   * Creates multiple tests.
   *
   * @param count The number of tests to create.
   * @param argsProvider The function that provides the parameters for each test.
   * @returns The created tests.
   */
  async createMultiple(
    count: number,
    argsProvider: (index: number) => GenerateTestEntityArgs,
  ): Promise<Array<CreateTestResponse>> {
    const result = Array.from({ length: count }).map(
      async (_, i) => await this.create(argsProvider(i)),
    );
    return await Promise.all(result);
  }

  /**
   * Creates a new test by sample.
   *
   * @param params The parameters to create the test run with.
   * @returns The created test.
   */
  async createBySample(params: CreateTestParams) {
    const launchId = params.launch.id;

    return await this.create({
      launchId: launchId,
      entityType: params.sample.entityType,
      name: params.sample.name,
      testCaseId: params.sample.testCaseId,
      parameters: params.sample.parameters,
      parametersHash: params.sample.parametersHash,
      externalParameters: params.sample.externalParameters,
      externalParametersHash: params.sample.externalParametersHash,
      attributes: params.sample.attributes,
      behavior: params.sample.behavior,
      language: params.sample.language,
      codeRef: params.sample.codeRef,
      startedTimestamp: params.startedTimestamp,
      finishedTimestamp: params.finishedTimestamp,
      statusId: params.statusId,
    });
  }
}

type Sample = Pick<
  CreateTestResponse,
  | "entityType"
  | "name"
  | "testCaseId"
  | "parameters"
  | "parametersHash"
  | "externalParameters"
  | "externalParametersHash"
  | "attributes"
  | "behavior"
  | "language"
  | "codeRef"
>;

type CreateTestParams = {
  sample: Sample;
  launch: { id: string };
  startedTimestamp: Date | undefined;
} & (NotFinished | Finished);

type NotFinished = {
  finishedTimestamp: undefined;
  statusId: undefined;
};

type Finished = {
  finishedTimestamp: Date;
  statusId: string;
};

type TestBody = NonNullable<CreateTestData["body"]>;

/**
 * The parameters to create a test with.
 */
export type GenerateTestEntityArgs = Omit<
  Partial<TestBody>,
  "startedTimestamp" | "finishedTimestamp" | "entityType"
> &
  Pick<TestBody, "entityType"> & {
    startedTimestamp?: Date | string;
    finishedTimestamp?: Date | string;
  };

export type GenerateTestArgs = Omit<GenerateTestEntityArgs, "entityType">;

export type CreateTestRequest = TestBody;

export type { CreateTestResponse };
