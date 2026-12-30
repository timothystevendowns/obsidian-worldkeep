// The vault as files on a disk, for the program that AIs talk to. It reads and writes the notes with the same rules as the plugin.
import { MAPS, settle } from '../world/assets';
import { fileName } from '../world/note';
import type { Brought } from './bring';
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { CALENDAR_FILE, hasOld, readCalendars, use } from '../world/calendar';
import type { Change } from '../world/edits';
import { FACTIONS_FILE, readFactionTypes, useFactionTypes } from '../world/factions';
import { useHomes } from '../world/homes';
import { Index, Problem } from '../world/index';
import { PLACES_FILE, readTypes, useTypes } from '../world/kinds';
import { PINS, Pin, read as readPins } from '../world/pins';
import { SETUP, Setup, plain, readSetup } from '../world/setup';
import { Part, Seen, look } from './picture';
import { worldly } from '../world/atlas';

export interface Now { index: Index; setup: Setup; pins: Pin[] }

export class Vault {
  readonly root: string; private known = new Map<string, { stamp: string; text: string }>(); private done: { notes: Change[]; /** Pictures that were brought in, and how big they were. */ added?: [string, number][] }[] = [];
  constructor(at: string) { if (!at || !existsSync(at) || !statSync(at).isDirectory()) throw new Problem(`There is no folder at “${at}”. Give the folder of the vault.`); this.root = realpathSync(resolve(at)); if (!readdirSync(this.root, { withFileTypes: true }).some(d => d.isDirectory() && d.name.startsWith('.') && ['app.json', 'workspace.json', 'community-plugins.json', 'plugins'].some(f => existsSync(join(this.root, d.name, f))))) throw new Problem(`“${at}” isn’t an Obsidian vault. Give the folder that Obsidian opens.`); }

  private text(path: string): string | undefined { const f = join(this.root, path); return existsSync(f) ? readFileSync(f, 'utf8') : undefined; }
  /** What is in it now. A note is only read again if it changed. */
  now(): Now {
    const texts = new Map<string, string>(), files: string[] = [], was = this.known; this.known = new Map();
    const walk = (at: string) => { for (const d of readdirSync(join(this.root, at), { withFileTypes: true })) {
      if (d.name.startsWith('.')) continue; const p = at ? `${at}/${d.name}` : d.name; if (d.isDirectory()) { walk(p); continue; } if (!d.isFile()) continue;
      if (!/\.md$/i.test(d.name)) { files.push(p.normalize('NFC')); continue; }
      const s = statSync(join(this.root, p)), stamp = `${s.mtimeMs} ${s.size}`, k = p.slice(0, -3).normalize('NFC'), had = was.get(k), one = had?.stamp === stamp ? had : { stamp, text: readFileSync(join(this.root, p), 'utf8') }; this.known.set(k, one); texts.set(k, one.text);
    } }; walk('');
    settle(files);
    // The vault's own calendars, types and folders count here too.
    use(readCalendars(this.text(CALENDAR_FILE), () => hasOld(texts.values()))); useFactionTypes(readFactionTypes(this.text(FACTIONS_FILE))); useTypes(readTypes(this.text(PLACES_FILE)));
    const own = readdirSync(this.root).filter(n => n.startsWith('.')).map(n => this.text(`${n}/plugins/worldkeep/data.json`)).find(Boolean); let homes = {}; try { homes = JSON.parse(own ?? '{}').homes ?? {}; } catch { /* the usual folders */ } useHomes(homes);
    const index = new Index(texts, files.sort()), pins = this.text(PINS); let setup = plain(); try { setup = readSetup(this.text(SETUP), files); } catch { /* as it is without one */ }
    return { index, setup: worldly(setup, index), pins: pins ? readPins(pins) : [] };
  }

  /** The file of a note, as long as it really lies in the vault. */
  private file(path: string): string {
    const f = resolve(this.root, path); let up = dirname(f); while (!existsSync(up)) up = dirname(up); const real = realpathSync(up);
    if (!path.endsWith('.md') && path !== PINS && path !== SETUP || path.split('/').some(p => p.startsWith('.')) || !f.startsWith(this.root + sep) || real !== this.root && !real.startsWith(this.root + sep)) throw new Problem(`${path} isn’t a note in the vault.`); return f;
  }
  /** A picture in the vault, small enough to show. */
  picture(path: string, part?: Part): Seen { const f = resolve(this.root, path); if (!f.startsWith(this.root + sep) || path.split('/').some(p => p.startsWith('.')) || !existsSync(f) || !realpathSync(f).startsWith(this.root + sep)) throw new Problem(`${path} isn’t a picture in the vault.`); return look(f, part); }
  /** Puts pictures in the vault, maps with the maps. One that is there already is used as it is. */
  bring(l: Brought[], map: boolean, files: string[]): { path: string; there: boolean }[] {
    const at = map ? MAPS : 'Worldkeep/Pictures/', up = resolve(this.root, at), added: [string, number][] = []; let real = up; while (!existsSync(real)) real = dirname(real); real = realpathSync(real); if (real !== this.root && !real.startsWith(this.root + sep)) throw new Problem(`${at} isn’t in the vault.`);
    const low = (s: string) => s.normalize('NFC').toLowerCase(), taken = new Map(files.map(f => [low(f.split('/').pop()!), f])), out: { path: string; there: boolean }[] = [];
    try { for (const b of l) {
      const base = fileName(b.name).replace(/^\.+/, '') || (map ? 'Map' : 'Picture'); let name = `${base}.${b.ending}`, there = '';
      for (let n = 2; taken.has(low(name)); n++) { const f = join(this.root, taken.get(low(name))!); if (existsSync(f) && statSync(f).size === b.data.length && readFileSync(f).equals(b.data)) { there = taken.get(low(name))!; break; } name = `${base} ${n}.${b.ending}`; }
      if (there) { out.push({ path: there, there: true }); continue; } mkdirSync(up, { recursive: true }); writeFileSync(join(up, name), b.data, { flag: 'wx' }); added.push([at + name, b.data.length]); taken.set(low(name), at + name); out.push({ path: at + name, there: false });
    } } catch (e) { for (const [p] of added) unlinkSync(join(this.root, p)); throw e; }
    if (added.length) this.done.push({ notes: [], added }); return out;
  }
  /** What one of the plugin's own files says now. */
  own(path: typeof PINS | typeof SETUP): string | undefined { return this.text(path); }
  private put(c: Change): void { const f = this.file(c.path); if (c.after == null) { if (existsSync(f)) unlinkSync(f); return; } mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, c.after); }
  /** Writes all of it, or none. */
  write(changes: Change[], back = false): string[] {
    const real = changes.filter(c => c.before !== c.after); for (const c of real) { this.file(c.path); if (this.text(c.path) !== c.before) throw new Problem(`${c.path} changed just now. Read it again first.`); }
    const wrote: Change[] = []; try { for (const c of real) { this.put(c); wrote.push(c); } } catch (e) { for (const c of wrote.reverse()) this.put({ path: c.path, before: c.after, after: c.before }); throw e; }
    if (!back && real.length) this.done.push({ notes: real }); return real.map(c => c.path);
  }
  /** Takes back what was written last. */
  undo(): string[] { const l = this.done.at(-1); if (!l) throw new Problem('There is nothing to take back.'); const out = this.write(l.notes.map(c => ({ path: c.path, before: c.after, after: c.before })), true); for (const [p, size] of l.added ?? []) { const f = join(this.root, p); if (existsSync(f) && statSync(f).size === size) { unlinkSync(f); out.push(p); } } this.done.pop(); return out; }
}
