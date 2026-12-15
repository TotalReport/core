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
   * Creates a new before test with default values.
   *
   * @param args The arguments to create the before test with.
   * @return The created before test.
   */
  async createBeforeTest(
    args: GenerateTestArgs | undefined,
  ): Promise<CreateTestResponse> {
    return await this.create({
      ...args,
      entityType: "beforeTest",
    });
  }

  /**
   * Creates a new test with default values.
   *
   * @param args The arguments to create the test with.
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
   * Creates a new after test with default values.
   *
   * @param args The arguments to create the after test with.
   * @return The created after test.
   */
  async createAfterTest(
    args: GenerateTestArgs | undefined,
  ): Promise<CreateTestResponse> {
    return await this.create({
      ...args,
      entityType: "afterTest",
    });
  }

  /**
   * Creates a new test.
   *
   * @param args The arguments to create the test with.
   * @returns The created test.
   */
  async create(args: GenerateTestEntityArgs): Promise<CreateTestResponse> {
    const launchId =
      args?.launchId ?? (await new LaunchesGenerator(this.client).create()).id;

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
        title: title,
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
   * Creates multiple before tests.
   *
   * @param count The number of before tests to create.
   * @param argsProvider The function that provides the arguments for each before test.
   * @returns The created before tests.
   */
  async createMultipleBeforeTests(
    count: number,
    argsProvider: (index: number) => GenerateTestArgs | undefined,
  ): Promise<Array<CreateTestResponse>> {
    const result = Array.from({ length: count }).map(
      async (_, i) => await this.createBeforeTest(argsProvider(i)),
    );
    return await Promise.all(result);
  }

  /**
   * Creates multiple tests.
   *
   * @param count The number of tests to create.
   * @param argsProvider The function that provides the arguments for each test.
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
   * Creates multiple after tests.
   * 
   * @param count The number of after tests to create.
   * @param argsProvider The function that provides the arguments for each after test.
   * @returns The created after tests.
   */
  async createMultipleAfterTests(
    count: number,
    argsProvider: (index: number) => GenerateTestArgs | undefined,
  ): Promise<Array<CreateTestResponse>> {
    const result = Array.from({ length: count }).map(
      async (_, i) => await this.createAfterTest(argsProvider(i)),
    );
    return await Promise.all(result);
  }

  /**
   * Creates multiple tests.
   *
   * @param count The number of tests to create.
   * @param argsProvider The function that provides the arguments for each test.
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
      title: params.sample.title,
      correlationId: params.sample.correlationId,
      arguments: params.sample.arguments,
      argumentsHash: params.sample.argumentsHash,
      externalArguments: params.sample.externalArguments,
      externalArgumentsHash: params.sample.externalArgumentsHash,
      attributes: params.sample.attributes,
      businessPath: params.sample.businessPath,
      codeLanguage: params.sample.codeLanguage,
      codePath: params.sample.codePath,
      startedTimestamp: params.startedTimestamp,
      finishedTimestamp: params.finishedTimestamp,
      statusId: params.statusId,
    });
  }
}

type Sample = Pick<
  CreateTestResponse,
  | "entityType"
  | "title"
  | "correlationId"
  | "arguments"
  | "argumentsHash"
  | "externalArguments"
  | "externalArgumentsHash"
  | "attributes"
  | "businessPath"
  | "codeLanguage"
  | "codePath"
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
 * The arguments to create a test with.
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
