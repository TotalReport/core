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

export function fromAttrQuery(values: string[] | undefined): string | undefined {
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
