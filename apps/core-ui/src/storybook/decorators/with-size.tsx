import type { Decorator } from '@storybook/react';
import type { CSSProperties, ReactNode } from 'react';

export type WithSizeOptions = {
  width?: number | string;
  height?: number | string;
  className?: string;
};

/** Fixed frame for list/detail layouts that need a bounded viewport. */
export function withSize(options: WithSizeOptions = {}): Decorator {
  const { width, height, className } = options;
  const style: CSSProperties = {};
  if (width !== undefined) style.width = width;
  if (height !== undefined) style.height = height;

  return Story => (
    <div className={className} style={style}>
      <Story />
    </div>
  );
}

export function SizedFrame({
  width,
  height,
  className,
  children,
}: WithSizeOptions & { children: ReactNode }) {
  const style: CSSProperties = {};
  if (width !== undefined) style.width = width;
  if (height !== undefined) style.height = height;
  return (
    <div className={className} style={style}>
      {children}
    </div>
  );
}
