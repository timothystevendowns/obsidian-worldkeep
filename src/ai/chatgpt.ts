// Puts the plugin for ChatGPT's desktop app where that app looks for a person's own plugins. Only ever done when it is asked for.
import { chatPlugin, listed } from './packs';

/** Parts of Node.js that Obsidian has on a computer. */
const need = (name: string): any => (window as any).require(name);

/** Where Node.js is, if it is new enough. An app doesn't always know, so the person's own shell is asked too. */
async function findNode(): Promise<string | undefined> {
  const { execFile } = need('child_process') as typeof import('child_process'), windows = process.platform === 'win32', run = (f: string, a: string[]) => new Promise<string>(yes => execFile(f, a, { timeout: 6000 }, (e, out) => yes(e ? '' : String(out).trim())));
  const said = windows ? [] : (await run(process.env['SHELL'] || '/bin/sh', ['-lc', 'command -v node'])).split('\n').slice(-1).filter(x => x.startsWith('/'));
  for (const f of ['node', ...said, ...(windows ? [] : ['/opt/homebrew/bin/node', '/usr/local/bin/node', '/usr/bin/node'])]) { const [at, v] = (await run(f, ['-p', 'process.execPath+"\\n"+process.versions.node'])).split(/\r?\n/); if (at && parseInt(v ?? '') >= 18) return at; }
  return undefined;
}
/** Adds it, and opens its page in ChatGPT. */
export async function addToChatGPT(server: string, version: string, vault: string, guide: string): Promise<boolean> {
  const fs = need('fs').promises as typeof import('fs/promises'), { homedir } = need('os') as typeof import('os'), { dirname, join } = need('path') as typeof import('path');
  const node = await findNode(); if (!node) throw new Error('ChatGPT needs Node.js for this, version 18 or newer. Get it from nodejs.org, then try again.');
  const home = homedir(), rel = '.codex/plugins/worldkeep', own = join(home, '.agents/plugins/marketplace.json'), was = await fs.readFile(own, 'utf8').catch((e: { code?: string }) => { if (e.code === 'ENOENT') return undefined; throw e; }), list = listed(was, `./${rel}`);
  for (const [f, text] of Object.entries(chatPlugin(server, version, vault, guide, node, process.platform === 'win32'))) { const to = join(home, rel, f); await fs.mkdir(dirname(to), { recursive: true }); await fs.writeFile(to, text); }
  await fs.mkdir(dirname(own), { recursive: true }); await fs.writeFile(own, list);
  // Its page there, where it is installed. False if there is no ChatGPT to open.
  return need('electron').shell.openExternal(`codex://plugins/worldkeep?marketplacePath=${encodeURIComponent(own)}`).then(() => true, () => false);
}
