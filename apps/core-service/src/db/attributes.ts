export type Attribute = {
  key?: string;
  value: string;
};

export const toDbKey = (key: string | undefined): string => key ?? "";

export const fromDbAttribute = (row: {
  key: string;
  value: string;
}): Attribute => {
  return row.key.length === 0
    ? { value: row.value }
    : { key: row.key, value: row.value };
};

export const normalizeAttributes = (
  attributes: Attribute[] | undefined,
): Attribute[] => {
  if (attributes === undefined) {
    return [];
  }

  const seen = new Set<string>();
  const result: Attribute[] = [];

  for (const attribute of attributes) {
    const identity = `${toDbKey(attribute.key)}\0${attribute.value}`;
    if (seen.has(identity)) {
      continue;
    }
    seen.add(identity);
    result.push(
      attribute.key === undefined
        ? { value: attribute.value }
        : { key: attribute.key, value: attribute.value },
    );
  }

  return result;
};

export const emptyAttributeMap = (ids: string[]): Map<string, Attribute[]> => {
  const grouped = new Map<string, Attribute[]>();
  for (const id of ids) {
    grouped.set(id, []);
  }
  return grouped;
};
