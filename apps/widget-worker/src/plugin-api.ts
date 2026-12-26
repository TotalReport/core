import type {
  PluginApi,
  PluginApiRequest,
} from "@total-report/widget-plugin-api";

/** Host-side HTTP client. The plugin thread never sees AUTH_SECRET. */
export const bindPluginApi = (
  coreServiceBaseUrl: string,
  apiAccessToken: string,
): PluginApi => ({
  async request(path: string, init?: PluginApiRequest) {
    const base = new URL(coreServiceBaseUrl);
    const url = new URL(path, `${coreServiceBaseUrl}/`);
    if (url.origin !== base.origin || !url.pathname.startsWith("/v1/")) {
      throw new Error(
        'Plugin API path must be a same-origin path starting with "/v1/".',
      );
    }
    const headers = new Headers(init?.headers);
    headers.set("Authorization", `Bearer ${apiAccessToken}`);
    let body: string | undefined;
    if (init?.body !== undefined) {
      if (!headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
      body =
        typeof init.body === "string" ? init.body : JSON.stringify(init.body);
    }
    const response = await fetch(url, {
      method: init?.method ?? "GET",
      headers,
      body,
    });
    const text = await response.text();
    let parsed: unknown = text;
    if (text.length === 0) {
      parsed = undefined;
    } else {
      try {
        parsed = JSON.parse(text) as unknown;
      } catch {
        parsed = text;
      }
    }
    return { status: response.status, body: parsed };
  },
});
