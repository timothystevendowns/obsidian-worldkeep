// Opens a second, separate Obsidian on a COPY of a vault, with the plugin in it, and gives a trial what it needs to use it.
import { spawn } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

export async function trial(what) {
const [vault, out, ...more] = process.argv.slice(2).map(p => resolve(p));
if (!vault || !out || vault.includes('Mobile Documents')) throw new Error('Give a copy of a vault, never the real one, and a folder for the pictures.');
mkdirSync(out, { recursive: true });
const wait = s => new Promise(r => setTimeout(r, s * 1000)), port = 9300 + process.pid % 600, profile = mkdtempSync(join(tmpdir(), 'wb-obsidian-'));
// Only this plugin runs there. What it knows of the pictures it made is kept, as they would only be made again.
const data = join(vault, '.obsidian/plugins/worldkeep/data.json'), was = [data, data.replace('/worldkeep/', '/world-builder/')].find(existsSync), pictures = was ? JSON.parse(readFileSync(was, 'utf8').replaceAll('"World Builder/', '"Worldkeep/')).pictures : undefined;
rmSync(join(vault, '.obsidian/plugins'), { recursive: true, force: true });
cpSync('dist', join(vault, '.obsidian/plugins/worldkeep'), { recursive: true }); writeFileSync(data, JSON.stringify({ pictures: pictures ?? {}, ...(/try-assets/.test(process.argv[1]) ? {} : { stay: true }) }));
writeFileSync(join(vault, '.obsidian/community-plugins.json'), '["worldkeep"]');
writeFileSync(join(profile, 'obsidian.json'), JSON.stringify({ vaults: { wbtrial: { path: vault, ts: Date.now(), open: true } }, updateDisabled: true }));
const real = join(homedir(), 'Library/Application Support/obsidian');
for (const f of existsSync(real) ? readdirSync(real) : []) if (f.endsWith('.asar')) copyFileSync(join(real, f), join(profile, f));
const app = spawn('/Applications/Obsidian.app/Contents/MacOS/Obsidian', [`--user-data-dir=${profile}`, `--remote-debugging-port=${port}`, '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'], { stdio: 'ignore' });
let bad = 0, picture;
try {
  let page;
  for (let i = 0; i < 60 && !page; i++) { await wait(0.5); page = await fetch(`http://127.0.0.1:${port}/json`).then(r => r.json()).then(l => l.find(t => t.type === 'page' && t.url.includes('index.html')), () => null); }
  if (!page) throw new Error('Obsidian did not open.');
  const ws = new WebSocket(page.webSocketDebuggerUrl), waiting = new Map(); let id = 0;
  await new Promise((r, x) => { ws.onopen = r; ws.onerror = x; });
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { waiting.get(m.id)?.(m); waiting.delete(m.id); }
    else if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails, s = d.exception?.description ?? [d.text, d.exception?.value, d.exception?.className, d.url, d.lineNumber + ':' + d.columnNumber, ...(d.stackTrace?.callFrames ?? []).slice(0, 5).map(f => f.functionName + ' ' + f.url.slice(-40) + ':' + f.lineNumber + ':' + f.columnNumber)].filter(Boolean).join(' < '); const harmless = /ResizeObserver loop/.test(s); if (!harmless) bad++; console.log(harmless ? 'note' : 'ERROR', s.slice(0, 600)); }
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') { bad++; console.log('ERROR', m.params.args.map(a => a.value ?? a.description ?? a.type).join(' ').slice(0, 300), JSON.stringify(m.params.args.map(a => a.preview?.properties)).slice(0, 300), m.params.stackTrace?.callFrames.slice(0, 4).map(c => `${c.functionName} ${c.url}:${c.lineNumber}`).join(' < ')); } };
  const send = (method, params = {}) => new Promise(r => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const js = async s => { const r = await send('Runtime.evaluate', { expression: s, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? 'failed'); return r.result?.result?.value; };
  const until = async (s, sec = 12) => { const t = Date.now(); while (Date.now() - t < sec * 1000) { if (await js(s).catch(() => false)) return ((Date.now() - t) / 1000).toFixed(1); await wait(0.1); } throw new Error('Never happened: ' + s); };
  const shot = async n => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(out, n + '.png'), Buffer.from(r.result.data, 'base64')); };
  picture = shot;
  const check = (what, ok) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', what); };
  // Adds details to the card that is open, by the names on their tiles. One that is there already is left as it is.
  const add = async (...names) => { const card = `[...document.querySelectorAll('.wb-card')].pop()`; for (const n of names) { const r = await js(`(()=>{const c=${card};if([...c.querySelectorAll('.wb-detail')].some(d=>d.dataset.detail===${JSON.stringify(n)}))return 1;c.querySelector('.wb-add[aria-expanded]')?.click();const t=[...c.querySelectorAll('.wb-add-tile')].find(t=>t.dataset.tile===${JSON.stringify(n)});if(!t)return 0;t.click();return 1})()`); if (!r) throw new Error('No tile for ' + n); } await js(`(()=>{const b=[...${card}.querySelectorAll('.wb-add-foot button')].pop();b?.click();return 1})()`); await wait(.15); };
  await send('Runtime.enable'); await send('Page.enable');
  await until('!!window.app?.workspace?.layoutReady');
  await js(`(async()=>{await app.plugins.setEnable(true);await app.plugins.enablePlugin('worldkeep');app.workspace.leftSplit.collapse();app.workspace.rightSplit.collapse()})()`);
  await wait(1.5); await js(`document.querySelectorAll('.modal-container').forEach(b=>{b.querySelector('.modal-close-button,.modal-header-close,.modal-bg')?.click();b.remove()});1`);
  await until(`!!app.plugins.plugins['worldkeep']`);
  console.log(await js(`document.title`));
  await what({ js, until, wait, shot, check, send, add, more, vault, out });
  await js(`app.plugins.disablePlugin('worldkeep')`); await wait(1);
  check('turns off cleanly', await js(`document.querySelectorAll('.worldkeep-live').length`) === 0);
  ws.close();
} catch (e) { await picture?.('failed'); bad++; console.log('FAILED', e.message); }
finally { app.kill(); await wait(2); rmSync(profile, { recursive: true, force: true }); }
console.log(bad ? `${bad} problems` : 'All good'); process.exit(bad ? 1 : 0);
}
