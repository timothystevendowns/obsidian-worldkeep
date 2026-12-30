// Changes to the vault's files: all of one is made, or none, and it can be undone.
import type { App } from 'obsidian';
import { Problem, last } from './index';

/** A file by its path. `before` is missing for one that is made, and `after` for one that goes. `spare` marks a note made along with something else: undoing leaves it if it was written in since. */
export interface Change { path: string; before?: string; after?: string; spare?: boolean }
/** Something done. `undo` puts it back and says so. */
export interface Done { said: string; undo?: () => Promise<string>; day?: number }

const called = (path: string): string => last(path).replace(/\.md$/, '');

export async function current(app: App, path: string): Promise<string | undefined> {
  const f = app.vault.getFileByPath(path); return f ? app.vault.read(f) : undefined;
}
async function put(app: App, path: string, text: string | undefined): Promise<void> {
  const f = app.vault.getFileByPath(path);
  if (text == null) { if (f) await app.fileManager.trashFile(f); return; }
  if (f) { await app.vault.modify(f, text); return; }
  await folder(app, path.slice(0, path.lastIndexOf('/')));
  await app.vault.create(path, text);
}
export async function folder(app: App, path: string): Promise<void> {
  if (!path.includes('/') && !path || app.vault.getFolderByPath(path)) return;
  if (path.includes('/')) await folder(app, path.slice(0, path.lastIndexOf('/')));
  await app.vault.createFolder(path);
}

/** Writes all of it, or puts back what was written. Gives a way to undo it. */
export async function apply(app: App, changes: Change[], undone: string): Promise<() => Promise<string>> {
  changes = changes.filter(c => c.before !== c.after);
  for (const c of changes) if (await current(app, c.path) !== c.before) throw new Problem(`${called(c.path)} changed just now. Try again.`);
  const wrote: Change[] = [], fresh = changes.filter(c => c.before == null).map(c => c.path.slice(0, c.path.lastIndexOf('/'))).filter(p => p && !app.vault.getFolderByPath(p));
  try { for (const c of changes) { await put(app, c.path, c.after); wrote.push(c); } } catch (e) { for (const c of wrote.reverse()) await put(app, c.path, c.before).catch(() => {}); throw e; }
  return async () => {
    const kept: string[] = [], back: Change[] = [];
    for (const c of changes) {
      if (await current(app, c.path) === c.after) back.push(c);
      else if (c.spare) kept.push(c.path);
      else throw new Problem(`${called(c.path)} has changed since, so this can’t be undone here.`);
    }
    for (const c of back) await put(app, c.path, c.before);
    // A folder made for a new note goes with it.
    for (const p of fresh) { const f = app.vault.getFolderByPath(p); if (f && !f.children.length) await app.fileManager.trashFile(f); }
    return undone + (kept.length ? ` ${kept.map(called).join(' and ')} has something in it, so that note is still in the vault.` : '');
  };
}
