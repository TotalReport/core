export const defaultWidgetConfig = (
  typeId: string,
): Record<string, unknown> => {
  switch (typeId) {
    case 'text':
      return { content: '' };
    case 'unique-test-status-counts':
      return {
        entityTypes: ['test'],
        attributes: [],
        uniqueness: 'params',
      };
    default:
      return {};
  }
};

export const defaultWidgetLayout = (
  typeId: string,
): { layoutW: number; layoutH: number } => {
  switch (typeId) {
    case 'text':
      return { layoutW: 6, layoutH: 2 };
    case 'unique-test-status-counts':
      return { layoutW: 6, layoutH: 3 };
    default:
      return { layoutW: 4, layoutH: 2 };
  }
};
