// The places as a tree, and the maps some of them have of their own.
import { homeOf, over } from './homes';
import { Index, Problem, last, links, order, property } from './index';
import { MOON, WORLD, isWide } from './kinds';
import { natural } from './note';
import { LIMITS, Setup, plain } from './setup';

/** The folder for what lies in a place: the one its note has to itself, or else one beside the note with the same name. */
export function folderOf(path: string): string { const q = path.split('/'); return q.length > 1 && q[q.length - 2] === q[q.length - 1] ? q.slice(0, -1).join('/') : path; }
/** What a place lies in, or a faction is part of. A place that lies in no other lies in the world, if that has a note. */
export const parentOf = (path: string, index: Index): string | undefined => index.around(path).at(-1) ?? (index.isPlace(path) && !index.isWorld(path) ? index.world : undefined);
/** All that a place lies in, the biggest first, with the world too. This is for the tree of places alone: what is shown of a place asks `index.around`, which leaves the world out. */
export const outside = (path: string, index: Index): string[] => { const l = index.around(path), top = l[0] ?? path, { world } = index; return world && index.isPlace(path) && !index.isWorld(top) ? [world, ...l] : [...l]; };
/** What lies right in each place, or is part of each faction, by name. The key of those in no other is ''. */
export function tree(index: Index, all = index.places): Map<string, string[]> {
  const out = new Map<string, string[]>(); for (const p of all) { const k = parentOf(p, index) ?? '', l = out.get(k); if (l) l.push(p); else out.set(k, [p]); }
  for (const l of out.values()) l.sort((a, b) => natural(last(a), last(b)) || order(a, b)); return out;
}
/** Where the notes of worlds go. */
export const root = (index: Index): string => homeOf('places', () => { const w = index.world, at = w && folderOf(w); return at ? at.slice(0, at.lastIndexOf('/') + 1) : over(index.places.map(folderOf), 'Places/'); });
/** Where the places go that aren't part of another: in the world's own folder, if the others are. */
export const ground = (index: Index): string => homeOf('places', () => { const w = index.world, at = w ? folderOf(w) + '/' : ''; return at && index.places.some(p => p !== w && p.startsWith(at)) ? at : root(index); });
/** The path of a new note for a place. A wide one, like a region, gets a folder of its own from the start. */
export function pathFor(name: string, kind: string, parent: string | undefined, index: Index): string { const at = kind === WORLD ? root(index) : parent && parent !== index.world ? folderOf(parent) + '/' : ground(index); return isWide(kind) && kind !== WORLD ? `${at}${name}/${name}` : at + name; }

/** Where factions go that aren't part of another: with the others of their sort, if they are together. */
export function hall(index: Index, kind = ''): string {
  const root = homeOf('factions', () => over(index.labelled('factions').map(folderOf), 'Factions/')), count = new Map<string, number>(), sort = (p: string) => (property('kind', index.text(p)) ?? '').replace(/["']/g, '').trim().toLowerCase(); if (!kind) return root;
  for (const p of index.labelled('factions')) if (sort(p) === kind.toLowerCase() && !parentOf(p, index)) { const f = folderOf(p), at = f.slice(0, f.lastIndexOf('/') + 1); count.set(at, (count.get(at) ?? 0) + 1); }
  const [at] = [...count].sort((a, b) => b[1] - a[1])[0] ?? []; return at?.startsWith(root) ? at : root;
}
/** What has to move for a place to be part of another, with all that lies in it: from and to, in order. */
export function moving(path: string, parent: string | undefined, index: Index, top = index.isWorld(path) ? root(index) : ground(index)): [string, string][] {
  if (parent === path || parent && index.around(parent).includes(path)) throw new Problem(`${last(path)} can’t be part of itself, or of something that lies in it.`);
  const at = parent && parent !== index.world ? folderOf(parent) + '/' : top, name = last(path), folder = folderOf(path); if (folder !== path) return folder === at + name ? [] : [[folder, at + name]];
  if (path === at + name) return []; return [[path + '.md', at + name + '.md'], ...(index.all.some(p => p.startsWith(path + '/')) ? [[path, at + name] as [string, string]] : [])];
}

/** A map of one place. `km` is how far it is from its left to its right, or all the way round if it is shown as a globe, and `regions` a picture of the same shape with each region in its own colour. */
export interface Inner { path: string; name: string; map: string; km: number; regions?: string; globe?: boolean; /** It is a moon, whose ground is grey where its picture is see-through. */ moon?: boolean; /** It is another world, which can be all sea until it has a picture. */ world?: boolean }
export const MAP = 'map', WIDTH = 'map width', REGIONS = 'map regions', SHAPE = 'map shape';
/** The picture that a property names, as a link or by its path. */
function pictured(key: string, text: string, index: Index): string | undefined {
  const says = property(key, text); if (!says) return undefined; const name = links(says.replace(/!\[\[/g, '[['))[0]?.split('|')[0] ?? says.replace(/^["']|["']$/g, '');
  return index.files.includes(name) ? name : index.pictures.get(last(name).normalize('NFC').toLowerCase());
}
/** The map that a place's note names. */
export function mapOf(path: string, index: Index): Inner | undefined {
  const text = index.text(path), map = pictured(MAP, text, index); if (!map || !index.isPlace(path)) return undefined; const km = parseFloat(property(WIDTH, text) ?? ''), regions = pictured(REGIONS, text, index);
  // A moon's picture goes all the way round it.
  if (index.typeOf(path) === MOON) { const wide = parseFloat(property('size', text) ?? ''); return { path, name: last(path), map, km: wide > 0 ? wide * Math.PI : 1000, globe: true, moon: true }; }
  return { path, name: last(path), map, km: km > 0 ? km : 10, ...(regions ? { regions } : {}), ...(property(SHAPE, text) === 'globe' ? { globe: true } : {}) };
}
/** The map of its own that a place has beside the world's. */
export function innerOf(path: string, index: Index): Inner | undefined {
  if (path === index.world) return undefined; const m = mapOf(path, index); if (!index.isWorld(path)) return m; if (m) return { ...m, world: true };
  const text = index.text(path), km = parseFloat(property(WIDTH, text) ?? ''); return { path, name: last(path), map: '', km: km > 0 ? km : plain().km, ...(property(SHAPE, text) === 'flat' ? {} : { globe: true }), world: true };
}
export const ORBITS = 'orbits';
/** The world that a moon or another world goes round. A moon that doesn't say goes round the world it lies in, or else the main one. */
export function goesRound(path: string, index: Index): string | undefined {
  const moon = index.typeOf(path) === MOON; if (!moon && !index.isWorld(path)) return undefined; const says = property(ORBITS, index.text(path)), to = says ? index.find((links(says)[0] ?? says.replace(/^["']|["']$/g, '')).split('|')[0]!) : undefined;
  return to && to !== path && index.isWorld(to) ? to : moon ? index.around(path).filter(p => index.isWorld(p)).at(-1) ?? index.world : undefined;
}
/** The worlds that a moon or a world can go round: any but itself, and those that already go round it. */
export function centres(path: string | undefined, index: Index): string[] {
  return index.places.filter(p => { if (!index.isWorld(p)) return false; const seen = new Set<string>(); for (let q: string | undefined = p; q && !seen.has(q); q = goesRound(q, index)) { if (q === path) return false; seen.add(q); } return true; }).sort((a, b) => Number(b === index.world) - Number(a === index.world) || natural(last(a), last(b)) || order(a, b));
}
/** How far it is round a world, in kilometres. */
export const girth = (path: string | undefined, index: Index, s: Setup): number => path && path !== index.world ? innerOf(path, index)?.km ?? s.km : s.km;
/** The world as its note has it. What that leaves out is as it was set. */
export function worldly(s: Setup, index: Index): Setup {
  const p = index.world; if (!p) return s; const text = index.text(p), map = pictured(MAP, text, index), km = parseFloat(property(WIDTH, text) ?? ''), shape = property(SHAPE, text);
  return { ...s, name: last(p), ...(map ? { map, regions: pictured(REGIONS, text, index) ?? (map === s.map ? s.regions : undefined) } : {}), ...(km >= LIMITS.km[0] && km <= LIMITS.km[1] ? { km } : {}), ...(shape === 'globe' || shape === 'flat' ? { shape } : {}) };
}
export const inners = (index: Index): Inner[] => index.places.flatMap(p => innerOf(p, index) ?? []);
/** An inner map is drawn as a world of its own. */
export const setupOf = (m: Inner, s: Setup): Setup => ({ ...s, name: m.name, shape: m.globe ? 'globe' : 'flat', ice: 0, km: m.km, map: m.map, regions: m.regions, ocean: m.moon ? '#7c7c80' : undefined, clouds: !!m.world && !!m.globe && s.clouds });
/** The maps a place can be on: the world's, as undefined, and that of every place it lies in. What lies in another world or on a moon isn't on this one, and a moon is on none. */
export const mapsFor = (path: string, index: Index): (string | undefined)[] => { const up = [...index.around(path)], i = up.map(p => index.typeOf(p)).lastIndexOf(MOON); if (index.isWorld(path) || index.typeOf(path) === MOON) return []; if (i >= 0) return up.slice(i).filter(p => innerOf(p, index)); return [...(index.isWorld(index.around(path)[0] ?? '') && index.around(path)[0] !== index.world ? [] : [undefined]), ...up.filter(p => innerOf(p, index))]; };
