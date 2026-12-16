/**
 * Resolves `${name}` references in dashboard widget config using dashboard variables.
 *
 * - Whole-string `"${name}"` (optional whitespace) → typed substitution
 * - Interpolation in longer strings
 * - `$${name}` / `$$` → literal `${name}` / `$`
 * - Unknown name throws
 * - Substituted values are never re-resolved (no recursive expansion)
 * - Identifier names only; no expressions / property access
 */

export class DashboardVarResolveError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DashboardVarResolveError";
  }
}

const WHOLE_REF = /^\s*\$\{([a-zA-Z_][a-zA-Z0-9_]*)\}\s*$/;
const IDENTIFIER = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
const RESERVED_NAMES = new Set(["__proto__", "constructor", "prototype"]);

/** Max nesting depth of objects/arrays while walking config. */
export const MAX_RESOLVE_DEPTH = 32;
/** Max length of any single string value being resolved. */
export const MAX_RESOLVE_STRING_LENGTH = 100_000;

export const resolveDashboardConfig = (
  config: unknown,
  parameters: Record<string, unknown>,
): unknown => {
  const safeParams = toSafeParameterMap(parameters);
  return resolveValue(config, safeParams, 0);
};

const toSafeParameterMap = (
  parameters: Record<string, unknown>,
): Record<string, unknown> => {
  const safe: Record<string, unknown> = Object.create(null);
  for (const key of Object.keys(parameters)) {
    if (RESERVED_NAMES.has(key)) {
      continue;
    }
    if (!IDENTIFIER.test(key)) {
      continue;
    }
    if (!Object.hasOwn(parameters, key)) {
      continue;
    }
    safe[key] = parameters[key];
  }
  return safe;
};

const resolveValue = (
  config: unknown,
  parameters: Record<string, unknown>,
  depth: number,
): unknown => {
  if (depth > MAX_RESOLVE_DEPTH) {
    throw new DashboardVarResolveError(
      `Dashboard config exceeds maximum nesting depth of ${MAX_RESOLVE_DEPTH}.`,
    );
  }
  if (typeof config === "string") {
    return resolveString(config, parameters);
  }
  if (Array.isArray(config)) {
    return config.map((item) => resolveValue(item, parameters, depth + 1));
  }
  if (config !== null && typeof config === "object") {
    const result: Record<string, unknown> = Object.create(null);
    for (const [key, value] of Object.entries(config)) {
      result[key] = resolveValue(value, parameters, depth + 1);
    }
    return { ...result };
  }
  return config;
};

const lookupParameter = (
  name: string,
  parameters: Record<string, unknown>,
): unknown => {
  if (RESERVED_NAMES.has(name) || !IDENTIFIER.test(name)) {
    throw new DashboardVarResolveError(
      `Invalid dashboard parameter name "${name}".`,
    );
  }
  if (!Object.hasOwn(parameters, name)) {
    throw new DashboardVarResolveError(
      `Unknown dashboard parameter "${name}".`,
    );
  }
  return parameters[name];
};

const resolveString = (
  value: string,
  parameters: Record<string, unknown>,
): unknown => {
  if (value.length > MAX_RESOLVE_STRING_LENGTH) {
    throw new DashboardVarResolveError(
      `Dashboard config string exceeds maximum length of ${MAX_RESOLVE_STRING_LENGTH}.`,
    );
  }

  const whole = WHOLE_REF.exec(value);
  if (whole !== null) {
    // Typed substitution — value is returned as-is (not re-resolved).
    return lookupParameter(whole[1]!, parameters);
  }

  let result = "";
  let i = 0;
  while (i < value.length) {
    if (value[i] === "$" && value[i + 1] === "$") {
      if (value[i + 2] === "{") {
        // $${name} → ${name} (literal; body not treated as a reference)
        const close = value.indexOf("}", i + 3);
        if (close === -1) {
          result += "$$";
          i += 2;
          continue;
        }
        result += "${" + value.slice(i + 3, close) + "}";
        i = close + 1;
        continue;
      }
      result += "$";
      i += 2;
      continue;
    }

    if (value[i] === "$" && value[i + 1] === "{") {
      const close = value.indexOf("}", i + 2);
      if (close === -1) {
        result += value[i];
        i += 1;
        continue;
      }
      const name = value.slice(i + 2, close);
      if (!IDENTIFIER.test(name) || RESERVED_NAMES.has(name)) {
        // Not a valid reference — leave the text as-is (no evaluation).
        result += value.slice(i, close + 1);
        i = close + 1;
        continue;
      }
      const paramValue = lookupParameter(name, parameters);
      // Insert as data only; do not resolve `${…}` inside the value again.
      result +=
        typeof paramValue === "string"
          ? paramValue
          : JSON.stringify(paramValue);
      i = close + 1;
      continue;
    }

    result += value[i];
    i += 1;
  }
  return result;
};
