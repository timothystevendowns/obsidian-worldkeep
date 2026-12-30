// Makes dist/, the three files that go into a vault's .obsidian/plugins/worldkeep folder.
import { build } from 'esbuild';
import { relative, resolve } from 'node:path';
import { server } from './server.mjs';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
mkdirSync('dist', { recursive: true });
// A worker's script is built by itself and goes into main.js as text, as a plugin is one file.
const workers = { name: 'workers', setup(b) {
  b.onResolve({ filter: /^worker:/ }, a => ({ path: relative('.', resolve(a.resolveDir, a.path.slice(7))), namespace: 'worker' }));
  b.onLoad({ filter: /.*/, namespace: 'worker' }, async a => ({ contents: (await build({ entryPoints: [a.path], bundle: true, write: false, format: 'iife', target: 'es2022', minify: true })).outputFiles[0].text, loader: 'text' }));
} };
// The website runs the globe and timeline from publish.js, so they are also kept as text.
const words = { name: 'words', setup(b) {
  b.onResolve({ filter: /^text:/ }, a => ({ path: relative('.', resolve(a.resolveDir, a.path.slice(5))), namespace: 'words' }));
  b.onLoad({ filter: /.*/, namespace: 'words' }, a => ({ contents: readFileSync(a.path, 'utf8'), loader: 'text' }));
} };
const serve = { name: 'server', setup(b) { b.onResolve({ filter: /^server:/ }, a => ({ path: a.path, namespace: 'server' })); b.onLoad({ filter: /.*/, namespace: 'server' }, async () => ({ contents: await server(), loader: 'text' })); } };
await build({ entryPoints: ['src/main.ts'], outfile: 'dist/main.js', bundle: true, format: 'cjs', target: 'es2022', external: ['obsidian'], plugins: [workers, words, serve], loader: { '.png': 'dataurl', '.webp': 'dataurl', '.md': 'text' }, logLevel: 'warning' });
copyFileSync('manifest.json', 'dist/manifest.json');
// The look of the stat blocks and charts, without the fonts from the web: a plugin shouldn't fetch anything. The vault's own snippet does.
const charts = '\n' + readFileSync('src/shared/statblock.css', 'utf8').replace(/@import url\('[^']*'\);/, '');
writeFileSync('dist/styles.css', readFileSync('src/styles.css', 'utf8') + charts);
console.log('Built dist/');
