import type { Preview } from '@storybook/react';
import { HttpResponse, http } from 'msw';
import { mswLoader } from 'msw-storybook-addon/csf3';
import React from 'react';
import { sampleUser } from '../src/storybook/fixtures/users.js';
import '../src/styles/globals.css';

const loadMsw = mswLoader();

const usersHandler = http.get('*/v1/users', ({ request }) => {
  const ids = new URL(request.url).searchParams.getAll('id').map(Number);
  const items = [sampleUser].filter(
    user => ids.length === 0 || ids.includes(user.id),
  );
  return HttpResponse.json({
    items,
    pagination: { total: items.length, limit: 100, offset: 0 },
  });
});

const preview: Preview = {
  loaders: [
    async context => {
      const result = await loadMsw(context);
      context.msw.use(usersHandler);
      return result;
    },
  ],
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    backgrounds: {
      default: 'light',
      values: [
        {
          name: 'light',
          value: 'hsl(0 0% 100%)',
        },
        {
          name: 'dark',
          value: 'hsl(0 0% 3.9%)',
        },
      ],
    },
    layout: 'centered',
  },
  decorators: [
    Story =>
      React.createElement(
        'div',
        { className: 'font-sans antialiased' },
        React.createElement(Story),
      ),
  ],
  tags: ['autodocs'],
};

export default preview;
