// This plugin was called World Builder. A vault that used it then is carried over once, before anything is read from it.
import type { App } from 'obsidian';

const OLD = 'World Builder', NOW = 'Worldkeep', WAS = 'world-builder', ID = 'worldkeep';
/** What was remembered under the old name, with the old folder in it renamed. The order of the side's buttons is made again, as each has another name now. */
export const carried = (old: string): any => { const d = JSON.parse(old.replaceAll(`"${OLD}/`, `"${NOW}/`)); delete d.ribbon; return d; };
/** The marks around this plugin's parts of the website's files. */
export const marks = (text: string): string => text.replace(/^(\/\/ (?:BEGIN|END) )WORLD BUILDER /gm, '$1WORLDKEEP ').replace(/^(\/\* (?:BEGIN|END) )WORLD_BUILDER_/gm, '$1WORLDKEEP_');

/** A note's words, with the addresses of files in the old folder changed. */
export const readdressed = (text: string): string => text.replace(/World Builder\/(?=(?:Maps|Map Layers|Website|Tokens|Pictures|Portraits|Character Sheets)\/|\w+\.json)/g, NOW + '/');
let moved = false;

/** Moves the folder and what was remembered. Gives the latter, if there was any and this vault has none under the new name. */
export async function carryOver(app: App, had: unknown): Promise<any> {
  const disk = app.vault.adapter, at = `${app.vault.configDir}/plugins/${WAS}/data.json`;
  if (await disk.exists(OLD) && !await disk.exists(NOW)) {
    await disk.rename(OLD, NOW); moved = true;
    for (const f of (await disk.list(NOW)).files) if (f.endsWith('.json')) { const t = await disk.read(f), n = t.replaceAll(`"${OLD}/`, `"${NOW}/`); if (n !== t) await disk.write(f, n); }
  }
  for (const f of ['publish.js', 'publish.css']) if (await disk.exists(f)) { const t = await disk.read(f), n = marks(t); if (n !== t) await disk.write(f, n); }
  return had || !await disk.exists(at) ? had : carried(await disk.read(at));
}
/** Turns the old plugin off, and gives its open tabs to this one. */
export async function takeOver(app: App): Promise<void> {
  const { plugins } = app as any; if (plugins?.enabledPlugins?.has(WAS)) await plugins.disablePluginAndSave(WAS);
  if (moved) { moved = false; for (const f of app.vault.getMarkdownFiles()) { const t = await app.vault.cachedRead(f); if (readdressed(t) !== t) await app.vault.process(f, readdressed); } }
  app.workspace.iterateAllLeaves(leaf => { const s = leaf.getViewState(); if (s.type.startsWith(WAS + '-')) void leaf.setViewState({ ...s, type: ID + s.type.slice(WAS.length) }); });
}
