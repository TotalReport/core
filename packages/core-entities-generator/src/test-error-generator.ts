import type { CreateTestErrorResponse } from "@total-report/core-contract/client";
import { toIso } from "./date-json.js";
import { ClientType } from "./types.js";
import { newUuidV7 } from "./utils.js";

export class TestErrorsGenerator {
  client: ClientType;

  constructor(client: ClientType) {
    this.client = client;
  }

  async create(args: GenerateTestErrorArgs): Promise<CreateTestErrorResponse> {
    const response = await this.client.createTestError({
      body: {
        id: args.id ?? newUuidV7(),
        testId: args.testId,
        stepId: args.stepId,
        name: args.name,
        message: args.message,
        createdTimestamp: toIso(args.createdTimestamp)!,
      },
    });
    if (response.status !== 201) {
      throw new Error(
        `Failed to create test error. Server response status ${response.status} body ${JSON.stringify(response.body)}`,
      );
    }
    return response.body as CreateTestErrorResponse;
  }
}

export type GenerateTestErrorArgs = {
  id?: string;
  testId: string;
  stepId?: string;
  name: string;
  message: string;
  createdTimestamp: Date | string;
};
