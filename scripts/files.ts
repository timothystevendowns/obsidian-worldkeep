// Reads a vault from the disk as Obsidian would give it.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { CALENDAR_FILE, hasOld, readCalendars, use } from '../src/world/calendar';
import { Index } from '../src/world/index';
export function vaultAt(vault: string): Index {
  const texts = new Map<string, string>(), files: string[] = [];
  for (const e of readdirSync(vault, { recursive: true, withFileTypes: true })) {
    const p = `${e.parentPath}/${e.name}`.slice(vault.length + 1); if (!e.isFile() || p.split('/').some(x => x.startsWith('.'))) continue;
    if (p.endsWith('.md')) texts.set(p.slice(0, -3).normalize('NFC'), readFileSync(`${vault}/${p}`, 'utf8')); else files.push(p.normalize('NFC'));
  }
  const cal = `${vault}/${CALENDAR_FILE}`; use(readCalendars(existsSync(cal) ? readFileSync(cal, 'utf8') : undefined, () => hasOld(texts.values())));
  return new Index(texts, files);
}
