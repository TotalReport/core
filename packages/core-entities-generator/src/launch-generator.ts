import { faker } from "@faker-js/faker";
import type {
  CreateLaunchData,
  CreateLaunchResponse,
} from "@total-report/core-contract/client";
import { toIso } from "./date-json.js";
import { ClientType } from "./types.js";
import { capitalizeFirstLetter } from "./utils-string.js";
import { assertEquals, firstDefined, newUuidV7 } from "./utils.js";

type LaunchBody = NonNullable<CreateLaunchData["body"]>;

/**
 * This class is responsible for generating launches.
 */
export class LaunchesGenerator {
  client: ClientType;

  constructor(client: ClientType) {
    this.client = client;
  }

  async create(
    args: GenerateLaunch | undefined = undefined,
  ): Promise<CreateLaunchResponse> {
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

    const response = await this.client.createLaunch({
      body: {
        id: args?.id ?? newUuidV7(),
        title: title,
        startedTimestamp,
        finishedTimestamp: toIso(args?.finishedTimestamp),
        arguments: args?.arguments,
        attributes: args?.attributes,
      },
    });

    assertEquals(
      response.status,
      201,
      `Failed to create launch. Server response status ${response.status}, body ${JSON.stringify(response.body)}`,
    );

    return response.body as CreateLaunchResponse;
  }

  createMany(
    count: number,
    args?: GenerateLaunch,
  ): Promise<CreateLaunchResponse[]> {
    return Promise.all(
      Array.from({ length: count }).map(() => this.create(args)),
    );
  }

  async deleteAll(): Promise<void> {
    const response = await this.client.findLaunches({
      query: { limit: 1000000, offset: 0 },
    });
    if (response.status !== 200) {
      throw new Error(
        `Failed to find launches for deletion. Server response status ${response.status}, body ${JSON.stringify(response.body)}`,
      );
    }

    const body = response.body as { items: Array<{ id: string }> };
    for (const launch of body.items) {
      await this.client.deleteLaunch({ params: { id: launch.id } });
    }
  }
}

export type GenerateLaunch = Omit<
  Partial<LaunchBody>,
  "startedTimestamp" | "finishedTimestamp"
> & {
  startedTimestamp?: Date | string | null;
  finishedTimestamp?: Date | string | null;
};

export type CreateLaunchRequest = LaunchBody;

export type { CreateLaunchResponse };
