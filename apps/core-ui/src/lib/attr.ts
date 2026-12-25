export function toAttrQuery(raw: string | undefined): string[] | undefined {
  if (raw === undefined || raw.length === 0) {
    return undefined;
  }
  const values = raw
    .split(/[\n,]/)
    .map(part => part.trim())
    .filter(part => part.length > 0);
  return values.length > 0 ? values : undefined;
}

export function fromAttrQuery(
  values: string[] | undefined,
): string | undefined {
  if (values === undefined || values.length === 0) {
    return undefined;
  }
  return values.join('\n');
}

export function formatAttributeLabel(attribute: {
  key?: string;
  value: string;
}): string {
  return attribute.key
    ? `${attribute.key}=${attribute.value}`
    : attribute.value;
}

/**
 * Convert dashboard / API attribute filters into tests-list `attr` query tokens
 * (`value` or `key=value`), matching {@link formatAttributeLabel}.
 */
export function attributesToAttrQuery(
  attributes: unknown,
): string[] | undefined {
  if (!Array.isArray(attributes) || attributes.length === 0) {
    return undefined;
  }
  const tokens: string[] = [];
  for (const item of attributes) {
    if (typeof item === 'string' && item.length > 0) {
      tokens.push(item);
      continue;
    }
    if (item === null || typeof item !== 'object') {
      continue;
    }
    const record = item as { key?: unknown; value?: unknown };
    if (typeof record.value !== 'string' || record.value.length === 0) {
      continue;
    }
    tokens.push(
      formatAttributeLabel({
        key:
          typeof record.key === 'string' && record.key.length > 0
            ? record.key
            : undefined,
        value: record.value,
      }),
    );
  }
  return tokens.length > 0 ? tokens : undefined;
}

/** Inverse of {@link formatAttributeLabel}: `key=value`, or a bare tag value. */
export function parseAttributeLabel(label: string): {
  key?: string;
  value: string;
} {
  const eqIndex = label.indexOf('=');
  return eqIndex <= 0
    ? { value: label }
    : { key: label.slice(0, eqIndex), value: label.slice(eqIndex + 1) };
}

/** Append an attribute filter token if it is not already present. */
export function appendAttrFilter(
  current: string[] | undefined,
  attribute: { key?: string; value: string },
): string[] {
  const label = formatAttributeLabel(attribute);
  if (current?.includes(label)) {
    return current;
  }
  return [...(current ?? []), label];
}

/** Remove one attribute filter token; returns undefined when none remain. */
export function removeAttrFilter(
  current: string[] | undefined,
  label: string,
): string[] | undefined {
  const next = (current ?? []).filter(value => value !== label);
  return next.length > 0 ? next : undefined;
}
