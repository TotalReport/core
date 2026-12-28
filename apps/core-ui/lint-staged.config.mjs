import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const configFile = fileURLToPath(import.meta.url);
const uiDir = path.dirname(configFile);

// Quote arguments for the command parser used by lint-staged.
const quote = value => `"${value.replaceAll('\\', '/')}"`;

export default {
  '*.{js,ts,cjs,mjs,d.cts,d.mts,jsx,tsx,json,jsonc}': files =>
    ['node', quote(configFile), ...files.map(quote)].join(' '),
};

if (
  process.argv[1] &&
  path.resolve(process.argv[1]).toLowerCase() === configFile.toLowerCase()
) {
  const require = createRequire(import.meta.url);
  const biome = require.resolve('@biomejs/biome/bin/biome');
  const result = spawnSync(
    process.execPath,
    [
      biome,
      'check',
      '--files-ignore-unknown=true',
      ...process.argv.slice(2).map(file => path.resolve(file)),
    ],
    { cwd: uiDir, stdio: 'inherit' },
  );
  if (result.error) throw result.error;
  process.exit(result.status ?? 1);
}
