import { createHmac } from "node:crypto";

const base64UrlEncode = (buf: Buffer): string =>
  buf
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");

/** Same HS256 access token shape as core-service. */
export const createAccessToken = (
  payload: Record<string, unknown>,
  secret: string,
  expiresInSeconds: number,
): string => {
  const header = { alg: "HS256", typ: "JWT" };
  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
  const payloadWithExp = { ...payload, exp };

  const headerB = base64UrlEncode(Buffer.from(JSON.stringify(header)));
  const payloadB = base64UrlEncode(Buffer.from(JSON.stringify(payloadWithExp)));
  const signature = createHmac("sha256", secret)
    .update(`${headerB}.${payloadB}`)
    .digest();
  return `${headerB}.${payloadB}.${base64UrlEncode(signature)}`;
};

export const authSecret = (): string => process.env["AUTH_SECRET"] || "dev-secret";
