export type WidgetComputeFn = (ctx: {
  config: Record<string, unknown>;
}) => Promise<Record<string, unknown> | unknown[]>;

/** Compute functions of widget types registered by loaded plugins. */
const registry = new Map<string, WidgetComputeFn>();

export const getWidgetComputeFn = (
  typeId: string,
): WidgetComputeFn | undefined => registry.get(typeId);

export const isWidgetTypeAvailable = (typeId: string): boolean =>
  registry.has(typeId);

export const registerWidgetComputeFn = (
  typeId: string,
  fn: WidgetComputeFn,
): void => {
  if (registry.has(typeId)) {
    throw new Error(`Widget type "${typeId}" is already registered.`);
  }
  registry.set(typeId, fn);
};

export const unregisterWidgetComputeFn = (
  typeId: string,
  fn: WidgetComputeFn,
): void => {
  if (registry.get(typeId) === fn) {
    registry.delete(typeId);
  }
};

export const runWidgetCompute = async (
  typeId: string,
  config: Record<string, unknown>,
): Promise<Record<string, unknown> | unknown[]> => {
  const fn = getWidgetComputeFn(typeId);
  if (fn === undefined) {
    throw new Error(
      `Widget type "${typeId}" is not available. Its plugin is not installed or failed to load.`,
    );
  }
  return fn({ config });
};
