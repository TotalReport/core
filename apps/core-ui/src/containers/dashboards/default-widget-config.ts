import { widgetDefaults } from '@/plugins/registry.js';

export const defaultWidgetConfig = (
  typeId: string,
): Record<string, unknown> => ({
  ...(widgetDefaults.get(typeId)?.config ?? {}),
});

/** Title for a new widget; plugins may prefer an empty title. */
export const defaultWidgetTitle = (typeId: string, typeTitle: string) =>
  widgetDefaults.get(typeId)?.title ?? typeTitle;

export const defaultWidgetLayout = (
  typeId: string,
): { layoutW: number; layoutH: number } => {
  const layout = widgetDefaults.get(typeId)?.layout;
  return {
    layoutW: layout?.w ?? 4,
    layoutH: layout?.h ?? 2,
  };
};
