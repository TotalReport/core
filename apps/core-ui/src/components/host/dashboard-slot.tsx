import type { ReactNode } from 'react';

export type DashboardSlotContext = {
  launchId?: string;
  projectId?: string;
  [key: string]: unknown;
};

export type DashboardSlotProps = {
  /** Stable slot id (e.g. `launch-overview`). Future plugins target this. */
  id: string;
  context?: DashboardSlotContext;
  children: ReactNode;
};

/**
 * Host extension seam for dashboard plugins.
 * Renders `children` today; later the host will compose registered plugins here.
 */
export function DashboardSlot({ id, context, children }: DashboardSlotProps) {
  void id;
  void context;
  return <>{children}</>;
}
