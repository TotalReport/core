import tailwindcss from '@tailwindcss/postcss';
import type { StorybookConfig } from 'storybook-react-rsbuild';

const config: StorybookConfig = {
  stories: ['../src/**/*.stories.@(js|jsx|mjs|ts|tsx)'],
  addons: ['storybook-addon-modernjs', 'msw-storybook-addon'],
  staticDirs: ['../public'],
  framework: 'storybook-react-rsbuild',
  typescript: {
    reactDocgen: 'react-docgen-typescript',
  },
  rsbuildFinal: async config => {
    config.tools = config.tools || {};
    config.tools.postcss = {
      postcssOptions: {
        plugins: [tailwindcss],
      },
    };
    return config;
  },
};
export default config;
