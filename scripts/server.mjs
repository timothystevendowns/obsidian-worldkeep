// The program that AIs talk to, as one file. It goes into main.js as text, and the plugin hands it out.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const top = join(dirname(fileURLToPath(import.meta.url)), '..');
export async function server() {
  const { version } = JSON.parse(readFileSync(join(top, 'manifest.json'), 'utf8'));
  return (await build({ entryPoints: [join(top, 'src/ai/server.ts')], bundle: true, write: false, format: 'cjs', platform: 'node', target: 'node18', minify: true, loader: { '.md': 'text' }, define: { VERSION: JSON.stringify(version) }, logLevel: 'warning' })).outputFiles[0].text;
}
