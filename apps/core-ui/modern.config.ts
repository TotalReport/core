import { appTools, defineConfig } from '@modern-js/app-tools';
import tailwindcss from '@tailwindcss/postcss';

// https://modernjs.dev/en/configure/app/usage
export default defineConfig({
  source: {
    globalVars: {
      'process.env.CORE_SERVICE_BASE_URL': process.env.CORE_SERVICE_BASE_URL,
    },
  },
  plugins: [appTools()],
  tools: {
    postcss: (_opts, { addPlugins }) => {
      addPlugins(tailwindcss);
    },
  },
});
