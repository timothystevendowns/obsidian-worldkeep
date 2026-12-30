// The card that asks before something is deleted, and doing it.
import type { App } from 'obsidian';
import { Card } from './forms';
import { onList } from './placing';
import type { World } from './world';
import { apply, current } from './world/edits';
import { erasing } from './world/erase';
import { Problem, last } from './world/index';
import { PINS, gone, read, write } from './world/pins';
import { load } from './world/timeline';

export class EraseCard extends Card {
  constructor(app: App, private name: string, private first: string, private says: string[], private remove: () => Promise<void>) { super(app, `Delete ${name}?`, 'Delete'); }
  protected fill(): void { this.go.setWarning(); this.body.createEl('p', { text: this.first }); for (const t of this.says) this.body.createEl('p', { cls: 'wb-soft', text: t }); }
  protected check() { return { can: true }; }
  protected save(): Promise<void> { return this.remove(); }
}
/** Says what goes, and asks. Something that can't be deleted says why. */
export async function askErase(world: World, path: string, remove: () => Promise<void>): Promise<void> { const { index, pins } = await world.state(); new EraseCard(world.app, last(path), `The note of ${last(path)} goes to the trash. You can undo it straight after.`, erasing(path, index, pins).says, remove).open(); }
export async function erase(world: World, path: string): Promise<{ said: string; undo: () => Promise<string> }> {
  const { app } = world, { index, line, pins } = await world.state(), name = last(path), own = erasing(path, index, pins).changes, changes = index.isPlace(path) ? onList(index, own) : own;
  // The timeline must still make sense without it.
  if (line) try { load(index.with(changes)); } catch (e) { throw new Problem(`${name} can’t be deleted while the calendar needs it. ${e instanceof Error ? e.message : ''}`.trim()); }
  const before = await current(app, PINS), had = before == null ? [] : read(before), left = gone(path, had, index); if (left.pins.length !== had.length) changes.push({ path: PINS, before, after: write(left.pins) });
  const undo = await apply(app, changes, `${name} is back.`);
  // A folder that was only for it goes too.
  for (const at of new Set(changes.filter(c => c.after == null).map(c => c.path.slice(0, Math.max(0, c.path.lastIndexOf('/')))))) { const f = app.vault.getFolderByPath(at); if (f && !f.children.length && (last(at) === name)) await app.fileManager.trashFile(f); }
  return { said: `${name} is deleted${left.count ? `, with its ${left.count > 1 ? 'pins' : 'pin'}` : ''}.`, undo };
}
