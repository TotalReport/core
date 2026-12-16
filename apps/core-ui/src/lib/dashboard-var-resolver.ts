/**
 * Client-side `${name}` resolution for dashboard widget drill-down links.
 * Mirrors apps/core-service/src/utils/dashboard-var-resolver.ts.
 */

export class DashboardVarResolveError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DashboardVarResolveError';
  }
}

const WHOLE_REF = /^\s*\$\{([a-zA-Z_][a-zA-Z0-9_]*)\}\s*$/;
const IDENTIFIER = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
const RESERVED_NAMES = new Set(['__proto__', 'constructor', 'prototype']);

const MAX_RESOLVE_DEPTH = 32;
const MAX_RESOLVE_STRING_LENGTH = 100_000;

export const resolveDashboardConfig = (
  config: unknown,
  variables: Record<string, unknown>,
): unknown => {
  const safeParams = toSafeVariableMap(variables);
  return resolveValue(config, safeParams, 0);
};

const toSafeVariableMap = (
  variables: Record<string, unknown>,
): Record<string, unknown> => {
  const safe: Record<string, unknown> = Object.create(null);
  for (const key of Object.keys(variables)) {
    if (RESERVED_NAMES.has(key)) {
      continue;
    }
    if (!IDENTIFIER.test(key)) {
      continue;
    }
    if (!Object.hasOwn(variables, key)) {
      continue;
    }
    safe[key] = variables[key];
  }
  return safe;
};

const resolveValue = (
  config: unknown,
  variables: Record<string, unknown>,
  depth: number,
): unknown => {
  if (depth > MAX_RESOLVE_DEPTH) {
    throw new DashboardVarResolveError(
      `Dashboard config exceeds maximum nesting depth of ${MAX_RESOLVE_DEPTH}.`,
    );
  }
  if (typeof config === 'string') {
    return resolveString(config, variables);
  }
  if (Array.isArray(config)) {
    return config.map(item => resolveValue(item, variables, depth + 1));
  }
  if (config !== null && typeof config === 'object') {
    const result: Record<string, unknown> = Object.create(null);
    for (const [key, value] of Object.entries(config)) {
      result[key] = resolveValue(value, variables, depth + 1);
    }
    return { ...result };
  }
  return config;
};

const lookupVariable = (
  name: string,
  variables: Record<string, unknown>,
): unknown => {
  if (RESERVED_NAMES.has(name) || !IDENTIFIER.test(name)) {
    throw new DashboardVarResolveError(
      `Invalid dashboard variable name "${name}".`,
    );
  }
  if (!Object.hasOwn(variables, name)) {
    throw new DashboardVarResolveError(`Unknown dashboard variable "${name}".`);
  }
  return variables[name];
};

const resolveString = (
  value: string,
  variables: Record<string, unknown>,
): unknown => {
  if (value.length > MAX_RESOLVE_STRING_LENGTH) {
    throw new DashboardVarResolveError(
      `Dashboard config string exceeds maximum length of ${MAX_RESOLVE_STRING_LENGTH}.`,
    );
  }

  const whole = WHOLE_REF.exec(value);
  if (whole !== null) {
    return lookupVariable(whole[1]!, variables);
  }

  let result = '';
  let i = 0;
  while (i < value.length) {
    if (value[i] === '$' && value[i + 1] === '$') {
      if (value[i + 2] === '{') {
        const close = value.indexOf('}', i + 3);
        if (close === -1) {
          result += '$$';
          i += 2;
          continue;
        }
        result += '${' + value.slice(i + 3, close) + '}';
        i = close + 1;
        continue;
      }
      result += '$';
      i += 2;
      continue;
    }

    if (value[i] === '$' && value[i + 1] === '{') {
      const close = value.indexOf('}', i + 2);
      if (close === -1) {
        result += value[i];
        i += 1;
        continue;
      }
      const name = value.slice(i + 2, close);
      if (!IDENTIFIER.test(name) || RESERVED_NAMES.has(name)) {
        result += value.slice(i, close + 1);
        i = close + 1;
        continue;
      }
      const paramValue = lookupVariable(name, variables);
      result +=
        typeof paramValue === 'string'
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
