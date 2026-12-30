// The vault's file of pins. World Builder on the Mac writes it in the same way, one line for each pin.

import { parentOf } from './atlas';
import { nameOf, typeOf } from './globe';
import { MOON, isWide, placeTypes } from './kinds';
import { Index, Problem, links, target } from './index';

export const PINS = 'Worldkeep/Pins.json';
export interface Pin { place?: string; name?: string; at: [number, number]; as?: 'land' | 'region' | 'close'; /** The place whose own map it is on, if it isn't the world's. */ in?: string }

export function read(text: string): Pin[] {
  const pins = JSON.parse(text).pins;
  if (!Array.isArray(pins) || !pins.every(p => p.at?.length === 2 && (p.place ?? p.name) != null)) throw new Error("The file of pins can't be read.");
  return pins;
}
export function write(pins: Pin[]): string {
  const line = (p: Pin) => '    {' + (['place', 'name'] as const).filter(k => p[k] != null).map(k => `"${k}": ${JSON.stringify(p[k])}, `).join('')
    + `"at": [${p.at[0]}, ${p.at[1]}]` + (p.as ? `, "as": "${p.as}"` : '') + (p.in != null ? `, "in": ${JSON.stringify(p.in)}` : '') + '}';
  return '{\n  "pins": [\n' + pins.map(line).join(',\n') + '\n  ]\n}\n';
}

const plain = (s: string) => s.normalize('NFC').toLowerCase(), last = (p: string) => p.slice(p.lastIndexOf('/') + 1), depth = (p: string) => p.split('/').length;

/** Finds the note a link leads to. Of notes with the same name, a bare name means the one nearest the top of the vault. Paths are without ".md". */
export function finder(notes: string[]): (link: string) => string | undefined {
  const paths = new Map<string, string>(), names = new Map<string, string>();
  const sorted = notes.map(p => p.normalize('NFC')).sort((a, b) => depth(a) - depth(b) || (a < b ? -1 : a > b ? 1 : 0));
  for (const p of sorted) { paths.set(plain(p), p); const n = plain(last(p)); if (!names.has(n)) names.set(n, p); }
  return link => paths.get(plain(link)) ?? names.get(plain(last(link)));
}

/**
 * The pins after a note was renamed or moved, or null if none of them change. `notes` is every note as they are now.
 * Every pin keeps to the note it stood for: also one whose bare name would now lead to the renamed note instead.
 */
export function follow(pins: Pin[], from: string, to: string, notes: string[]): Pin[] | null {
  from = from.normalize('NFC'); to = to.normalize('NFC');
  const now = finder([...notes, to]), before = finder([...notes.filter(p => p.normalize('NFC') !== to), from]);
  let changed = false;
  const moved = (link: string): string => {
    const was = before(link), is = was === from ? to : was;
    const old = is === to && link.includes('/') && plain(link) !== plain(to);   // a path that is no longer there
    if (is == null || now(link) === is && !old) return link;
    changed = true; return now(last(is)) === is ? last(is) : is;
  };
  const out = pins.map(p => p.place == null && p.in == null ? p : { ...p, ...(p.place != null ? { place: moved(p.place) } : {}), ...(p.in != null ? { in: moved(p.in) } : {}) });
  return changed ? out : null;
}

/** A pin and what it stands for. `line` is its place in the file. */
export interface Placed { line: number; path?: string; name: string; u: number; v: number; sort?: Pin['as']; /** The place whose map it is on. */ on?: string }
/** The pins of every map whose note is there, and those that need none. */
export function everywhere(pins: Pin[], index: Index): Placed[] {
  return pins.flatMap((p, line): Placed[] => {
    const on = p.in == null ? undefined : index.find(p.in); if (p.in != null && !on) return []; const at = { line, u: p.at[0], v: p.at[1], sort: p.as, on };
    if (p.place == null) return [{ ...at, name: p.name ?? '' }];
    const path = index.find(p.place);
    return path ? [{ ...at, path, name: nameOf(path) }] : [];
  });
}

/** The pins of the world's map, or of the map of the place `on`. */
export const placed = (pins: Pin[], index: Index, on?: string): Placed[] => everywhere(pins, index).filter(p => p.on === on);

/** What a new place can be, as it is written in its note. */
export const sorts = (): string[] => ['place', ...placeTypes().map(t => t.type).filter(t => t !== 'place'), MOON];

/** A place to pin. One with only a name has no `path`. */
export interface Place { path: string; name: string; type: string; within: string }

/** The places without a pin, and those with one, which can have more. Lands and oceans are on the globe once, so they are in neither. Lore comes too. */
export function places(index: Index, pins: Pin[], on?: string): { free: Place[]; pinned: Place[] } {
  const filed = placed(pins, index, on), once = new Set(filed.filter(p => p.sort === 'land').map(p => p.path)), there = new Set(filed.map(p => p.path)), free: Place[] = [], pinned: Place[] = [];
  for (const path of index.all) {
    const lore = index.isLore(path); if (once.has(path) || !(lore || index.isPlace(path)) || index.isWorld(path) || index.typeOf(path) === MOON) continue;
    const type = lore ? 'lore' : typeOf(index.text(path));
    const name = last(path);
    (there.has(path) ? pinned : free).push({ path, name: name.replace(/\u2028/g, ' '), type, within: index.around(path).map(last).join(', ') });
  }
  const by = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });
  return { free: free.sort((a, b) => by(a.name, b.name)), pinned: pinned.sort((a, b) => by(a.name, b.name)) };
}
/** Why a place can't have a name, or nothing if it can. `but` is a name that may be taken, as it is the place's own. */
export function wrong(name: string, index: Index, but = ''): string | undefined {
  const n = name.trim().normalize('NFC');
  if (!n || n.startsWith('.') || /[/\\:*?"<>|#^[\]\n]/.test(n)) return 'A name can’t have any of these in it: / \\ : * ? " < > | # ^ [ ]';
  return index.names.has(n.toLowerCase()) && n.toLowerCase() !== but.toLowerCase() ? `There is already a note called “${n}”.` : undefined;
}

const round = (x: number): number => Math.round(x * 1e5) / 1e5;
/** Where in the file the pin of a place is that the globe shows at a spot. */
function shown(place: Place, at: { u: number; v: number }, pins: Pin[], index: Index, on?: string): number {
  const far = (g: Placed) => Math.abs(g.u - at.u) + Math.abs(g.v - at.v), own = placed(pins, index, on).filter(g => place.path ? g.path === place.path : g.path == null && g.name === place.name).sort((a, b) => far(a) - far(b))[0];
  if (!own || far(own) >= 0.0001) throw new Problem(`The pin of ${place.name} isn’t there any more.`);
  return own.line;
}
function spot(u: number, v: number): [number, number] {
  if (!(u >= 0 && u <= 1 && v >= 0 && v <= 1)) throw new Problem('That spot is off the map.');
  return [round(u), round(v)];
}
/** How the file names the place a map is of. */
export const naming = (path: string, index: Index): string => index.find(last(path)) === path ? last(path) : path;
/** The pins with a place pinned at a spot on the world map, beside any pins it already has, or with the one that is at `from` moved there. */
export function pinnedAt(place: Place, u: number, v: number, pins: Pin[], index: Index, from?: { u: number; v: number }, on?: string): Pin[] {
  const at = spot(u, v);
  if (from) { const line = shown(place, from, pins, index, on); return pins.map((p, i) => i === line ? { ...p, at } : p); }
  const own = placed(pins, index, on).filter(g => g.path === place.path);
  if (own.some(g => g.sort === 'land')) throw new Problem(`${place.name} is on the map once. Right-click its name to move it.`);
  if (own.some(g => g.u === at[0] && g.v === at[1])) throw new Problem(`${place.name} already has a pin on that spot.`);
  // A land's note has the land's own folder. It and the oceans stand out, and are there once.
  const q = place.path.split('/'), n = q[q.length - 1]!, land = !on && (q.length > 2 && q[q.length - 2] === n && !index.around(place.path).length && isWide(typeOf(index.text(place.path))) || n.endsWith(' Ocean'));
  return [...pins, { place: index.find(n) === place.path ? n : place.path, at, ...(land ? { as: 'land' as const } : {}), ...(on ? { in: naming(on, index) } : {}) }];
}
export function without(place: Place, at: { u: number; v: number }, pins: Pin[], index: Index, on?: string): Pin[] { const line = shown(place, at, pins, index, on); return pins.filter((_, i) => i !== line); }

/** What goes when a place is deleted: its note, its pins on every map, and those on a map of its own. `within` are the places that lie in it, which stay, and `linked` how many notes still name it. */
export function gone(path: string, pins: Pin[], index: Index): { pins: Pin[]; count: number; maps: number; within: string[]; linked: number } {
  const own = everywhere(pins, index).filter(g => g.path === path), out = new Set(own.map(g => g.line));
  return {
    pins: pins.filter((p, i) => !out.has(i) && !(p.in != null && index.find(p.in) === path)), count: own.length, maps: new Set(own.map(g => g.on)).size,
    within: index.places.filter(p => p !== path && parentOf(p, index) === path), linked: index.all.filter(p => p !== path && links(index.text(p)).some(l => index.find(target(l)) === path)).length,
  };
}
