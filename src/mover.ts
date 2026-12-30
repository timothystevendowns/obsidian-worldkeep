// Moves the maps, tokens and layers that an older version kept in Admin/Images into Worldkeep's own folder.
import { App, Notice } from 'obsidian';
import { told } from './plan';
import { moves, settle } from './world/assets';
import { folder } from './world/edits';
import type { World } from './world';

const now = (app: App): [string, string][] => moves(app.vault.getFiles().map(f => f.path.normalize('NFC')));
export const canMove = (app: App): boolean => now(app).length > 0;
/** Moves each folder as it is, so that Obsidian changes the links to what is in it. All of it moves, or none. */
async function shift(app: App, world: World, list: [string, string][], follow: (from: string, to: string) => Promise<void>): Promise<void> {
  const done: [string, string][] = [], files = () => settle(app.vault.getFiles().map(f => f.path.normalize('NFC')));
  const one = async (from: string, to: string) => {
    const f = app.vault.getFolderByPath(from), there = app.vault.getFolderByPath(to); if (!f) throw new Error(`The folder ${from} is gone.`);
    if (there) { if (there.children.length) throw new Error(`There are already files in ${to}.`); await app.fileManager.trashFile(there); }
    const up = to.slice(0, to.lastIndexOf('/')); if (up) await folder(app, up); await follow(from, to); await app.fileManager.renameFile(f, to); files();
  };
  try { for (const [from, to] of list) { await one(from, to); done.push([from, to]); } } catch (e) { for (const [from, to] of done.reverse()) await one(to, from); throw e; } finally { files(); world.again(); }
}
export async function moveAssets(app: App, world: World, follow: (from: string, to: string) => Promise<void>): Promise<void> {
  const list = now(app); if (!list.length) return; const wait = new Notice('Moving the maps and tokens…', 0);
  try {
    await shift(app, world, list, follow);
    told('The maps, layers and tokens are in the Worldkeep folder now.', async () => { await shift(app, world, list.map(([a, b]): [string, string] => [b, a]).reverse(), follow); return 'They are back where they were.'; });
  } catch (e) { console.error('Worldkeep', e); new Notice(`Nothing was moved. ${e instanceof Error ? e.message : String(e)}`, 10_000); } finally { wait.hide(); }
}
/** Asks once whether to move them. */
export function offerMove(app: App, move: () => void, later: () => void): void {
  const n: Notice = new Notice(createFragment(f => {
    f.createDiv({ text: 'Worldkeep now keeps its maps, layers and tokens in a “Worldkeep” folder at the top of the vault. Yours are still in Admin/Images, and work from there too. Links in your notes follow if you move them. If you have a website, publish the moved pictures again.' });
    const row = f.createDiv({ cls: 'wb-notice-row' }); row.createEl('button', { text: 'Move them', cls: 'mod-cta' }).onclick = () => { n.hide(); move(); }; row.createEl('button', { text: 'Not now' }).onclick = () => { n.hide(); later(); };
  }), 0);
}
