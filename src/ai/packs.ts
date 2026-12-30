// What is handed out for AIs: an add-on for Claude's desktop app, a plugin for ChatGPT's, and the settings for others.
import { zip } from './zip';

const SAYS = 'How Worldkeep lays out a fantasy world in an Obsidian vault: places, characters, items, factions, lore, days, events, journeys, campaigns and sessions. Use it whenever you read, write or change notes in a vault that has a “Worldkeep” folder or the Worldkeep plugin.';
export const skill = (guide: string): string => `---\nname: worldkeep\ndescription: ${SAYS}\n---\n\n# Worldkeep\n\n${guide}`;
export function addOn(server: string, version: string, vault: string, tools: { name: string; description: string }[]): Uint8Array {
  const about = {
    manifest_version: '0.3', name: 'worldkeep', display_name: 'Worldkeep', version, description: 'Lets Claude read and add to your Worldkeep world in Obsidian.',
    long_description: 'Claude can look things up in your world and add places, characters, items, factions, lore, events, journeys, campaigns and sessions, laid out just as Worldkeep does it. It works on the notes in the vault you choose, on this computer. It never deletes or renames a note.',
    author: { name: 'Worldkeep' }, server: { type: 'node', entry_point: 'server/index.js', mcp_config: { command: 'node', args: ['${__dirname}/server/index.js', '${user_config.vault}'] } },
    user_config: { vault: { type: 'directory', title: 'Your vault', description: 'The folder that Obsidian opens', required: true, default: vault } }, tools, compatibility: { platforms: ['darwin', 'win32', 'linux'], runtimes: { node: '>=18.0.0' } },
  };
  return zip({ 'manifest.json': JSON.stringify(about, null, 2) + '\n', 'server/index.js': server });
}
/** The files of a plugin for ChatGPT's desktop app, by their path in it. `node` is where Node.js is on this computer. */
export function chatPlugin(server: string, version: string, vault: string, guide: string, node: string, windows: boolean): Record<string, string> {
  const about = {
    $schema: 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json', name: 'worldkeep', version, description: 'Lets ChatGPT read and add to your Worldkeep world in Obsidian.', author: { name: 'Worldkeep' },
    extensions: { 'com.openai': { interface: {
      displayName: 'Worldkeep', shortDescription: 'Your world in Obsidian', longDescription: 'ChatGPT can look things up in your world and add places, characters, items, factions, lore, events, journeys, campaigns and sessions, laid out just as Worldkeep does it. It works on the notes of one vault on this computer. It never deletes or renames a note.',
      developerName: 'Worldkeep', category: 'Productivity', capabilities: ['Read', 'Write'], defaultPrompt: ['Use Worldkeep to tell me what you know about my world.', 'Use Worldkeep to add a character to my world.'],
    } } },
  };
  // A program can only be named there, not where it is, and an app on a Mac doesn't look where Node.js mostly is. So a small script finds it.
  const run = windows ? { command: 'node', args: ['${PLUGIN_ROOT}/server/index.cjs', vault] } : { command: 'sh', args: ['${PLUGIN_ROOT}/server/start.sh', vault] }, json = (x: object) => JSON.stringify(x, null, 2) + '\n';
  return {
    'plugin.json': json(about), 'mcp.json': json({ $schema: 'https://agent-plugins.org/schemas/1.0.0/mcp.schema.json', mcpServers: { 'worldkeep': { type: 'stdio', ...run } } }), 'skills/worldkeep/SKILL.md': skill(guide), 'server/index.cjs': server,
    ...(windows ? {} : { 'server/start.sh': `#!/bin/sh\nfor n in '${node.replace(/'/g, `'\\''`)}' "$(command -v node)" /opt/homebrew/bin/node /usr/local/bin/node /usr/bin/node; do\n  if [ -x "$n" ]; then exec "$n" "$(dirname "$0")/index.cjs" "$@"; fi\ndone\necho 'Worldkeep needs Node.js, from nodejs.org.' >&2\nexit 1\n` }),
  };
}
/** The list of plugins a person has of their own, with this one in it. What else is in it stays as it was. */
export function listed(was: string | undefined, path: string): string {
  let l: any = { name: 'personal', interface: { displayName: 'Personal' }, plugins: [] }; if (was?.trim()) { try { l = JSON.parse(was); } catch { l = undefined; } if (!l || typeof l !== 'object' || Array.isArray(l) || l.plugins !== undefined && !Array.isArray(l.plugins)) throw new Error('Your own list of ChatGPT plugins can’t be read, so nothing was changed.'); }
  const mine = { name: 'worldkeep', source: { source: 'local', path }, policy: { installation: 'AVAILABLE', authentication: 'ON_INSTALL' }, category: 'Productivity' };
  return JSON.stringify({ ...l, plugins: [...(l.plugins ?? []).filter((p: any) => p?.name !== mine.name && p?.name !== 'world-builder'), mine] }, null, 2) + '\n';
}
/** What most other apps want in their settings. */
export const settings = (file: string, vault: string): string => JSON.stringify({ mcpServers: { worldkeep: { command: 'node', args: [file, vault] } } }, null, 2);
