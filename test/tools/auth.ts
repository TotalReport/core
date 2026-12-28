import { CoreEntititesGenerator } from "@total-report/core-entities-generator/core-entities";
import { randomEmail } from "@total-report/core-entities-generator/utils";
import type { ApiClient } from "@total-report/core-contract/api-client";
import { authenticatedClient, publicClient } from "./client.js";

export type VerifiedTestUserSession = {
  userId: number;
  client: ApiClient;
  generator: CoreEntititesGenerator;
  email: string;
  password: string;
  tokens: {
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
  };
};

export async function loginVerifiedTestUser(): Promise<VerifiedTestUserSession> {
  const email = randomEmail();
  const password = "Passw0rd!";
  const generator = new CoreEntititesGenerator(publicClient);

  await generator.users.create({
    email,
    password,
    name: "Test User",
    isEmailVerified: true,
  });

  const loginResponse = await publicClient.login({ body: { email, password } });
  if (loginResponse.status !== 200) {
    throw new Error(
      `Failed to login test user. Status ${loginResponse.status}, body ${JSON.stringify(loginResponse.body)}`,
    );
  }

  const tokens = (
    loginResponse.body as {
      tokens: {
        accessToken: string;
        refreshToken: string;
        expiresIn: number;
      };
    }
  ).tokens;

  const client = authenticatedClient(tokens.accessToken);

  return {
    userId: (loginResponse.body as { user: { id: number } }).user.id,
    client,
    generator: new CoreEntititesGenerator(client),
    email,
    password,
    tokens,
  };
}
