import { authSecret, createAccessToken } from "./access-token.js";
import { coreServiceBaseUrl } from "./config.js";
import { readPluginUserId } from "./plugin-users.js";

export type PluginApiAuth = {
  apiAccessToken: string;
  coreServiceBaseUrl: string;
};

export type PluginCalculation = {
  widgetId: string;
  calculationId: string;
};

export const mintPluginApiAuth = async (
  pluginId: string,
  timeoutMs: number,
  calculation?: PluginCalculation,
): Promise<PluginApiAuth> => {
  const userId = await readPluginUserId(pluginId);
  const expiresInSeconds = Math.max(60, Math.ceil(timeoutMs / 1000) + 60);
  return {
    apiAccessToken: createAccessToken(
      { sub: userId, ...calculation },
      authSecret(),
      expiresInSeconds,
    ),
    coreServiceBaseUrl: coreServiceBaseUrl(),
  };
};
