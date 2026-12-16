/** Tailwind-safe span classes for responsive 1 → 6 → 12 grids. */
const SM_SPAN: Record<number, string> = {
  1: 'sm:col-span-1',
  2: 'sm:col-span-2',
  3: 'sm:col-span-3',
  4: 'sm:col-span-4',
  5: 'sm:col-span-5',
  6: 'sm:col-span-6',
};

const MD_SPAN: Record<number, string> = {
  1: 'md:col-span-1',
  2: 'md:col-span-2',
  3: 'md:col-span-3',
  4: 'md:col-span-4',
  5: 'md:col-span-5',
  6: 'md:col-span-6',
  7: 'md:col-span-7',
  8: 'md:col-span-8',
  9: 'md:col-span-9',
  10: 'md:col-span-10',
  11: 'md:col-span-11',
  12: 'md:col-span-12',
};

export const ROW_HEIGHT_REM = 4.5;
export const LAYOUT_W_MIN = 1;
export const LAYOUT_W_MAX = 12;
export const LAYOUT_H_MIN = 1;
export const LAYOUT_H_MAX = 24;

export const clampLayoutW = (value: number): number =>
  Math.min(LAYOUT_W_MAX, Math.max(LAYOUT_W_MIN, Math.round(value)));

export const clampLayoutH = (value: number): number =>
  Math.min(LAYOUT_H_MAX, Math.max(LAYOUT_H_MIN, Math.round(value)));

/** col-span-1 on mobile; min(w,6) on sm; w on md+. */
export const widgetSpanClassName = (layoutW: number): string => {
  const w = clampLayoutW(layoutW);
  const sm = Math.min(w, 6);
  return ['col-span-1', SM_SPAN[sm], MD_SPAN[w]].filter(Boolean).join(' ');
};
