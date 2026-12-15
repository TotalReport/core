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
