import { MemoryRouter } from '@modern-js/runtime/router';
import type { Decorator } from '@storybook/react';

export type WithRouterOptions = {
  initialEntries?: string[];
};

/** Memory router so Link / useLocation work outside the Modern.js app shell. */
export function withRouter(options: WithRouterOptions = {}): Decorator {
  const { initialEntries = ['/'] } = options;

  return Story => (
    <MemoryRouter initialEntries={initialEntries}>
      <Story />
    </MemoryRouter>
  );
}
