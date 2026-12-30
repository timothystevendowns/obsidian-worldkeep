// The moons of the world. Each is a place of the type moon: its note says how big it is, how far away, and what picture goes round it.
import { goesRound, innerOf, mapOf } from './atlas';
import { Index, last, order, property } from './index';
import { MOON } from './kinds';
import type { Setup } from './setup';

/** `size` is how wide it is and `far` how far from the middle of the world, in kilometres. `days` is how long its month is, and `ahead` how many days it is ahead, so that moons with the same month aren't in one spot. */
export interface Moon { path: string; name: string; size: number; far: number; days: number; ahead: number; map?: string; /** It is another world, with a sea where its picture is see-through. */ world?: boolean }
/** What the calendar shows of one: `d` is its month, `o` how far ahead it is, and `s` and `e` the days it began and ended. */
export interface Phases { n?: string; d: number; o: number; s?: number; e?: number }
export const SIZE = 'size', DISTANCE = 'distance';

const nice = (n: number): number => +n.toPrecision(2), radius = (km: number): number => km / (2 * Math.PI);
/** What a new moon of a world that is `km` round starts out as. Each next one is further away. */
export const usual = (km: number, others = 0): { size: number; far: number } => ({ size: nice(radius(km) / 4), far: nice(radius(km) * 60 * 1.5 ** others) });
/** How many days a moon takes to go round. As with real ones, the further it is the longer it takes; at 60 times the world's radius, as far as the Earth's, it is 30 days. */
export const monthOf = (far: number, km: number): number => Math.max(2, Math.round(30 * (far / (radius(km) * 60)) ** 1.5));
const number = (key: string, text: string): number | undefined => { const n = parseFloat((property(key, text) ?? '').replace(/["',\s]/g, '')); return n > 0 ? n : undefined; };
/** What a moon's note says of its size and distance. */
export const measures = (text: string): { size?: number; far?: number } => ({ size: number(SIZE, text), far: number(DISTANCE, text) });

/** What goes round a world that is `km` round, the nearest first: its moons, and other worlds. Without `of` it is the main world. `whole` is how that one is set up, for where it goes round another itself. */
export function moonsOf(index: Index, km: number, of = index.world, whole?: Setup): Moon[] {
  const all = index.places.filter(p => (index.typeOf(p) === MOON || index.isWorld(p) && p !== of && !!of) && goesRound(p, index) === of).map(path => { const world = index.isWorld(path), { size, far } = measures(index.text(path)), u = usual(km), at = far ?? u.far; return { path, name: last(path), size: world ? ((path === index.world ? whole?.km ?? mapOf(path, index)?.km : innerOf(path, index)?.km) ?? u.size * Math.PI) / Math.PI : size ?? u.size, far: at, days: monthOf(at, km), ahead: 0, map: mapOf(path, index)?.map ?? (path === index.world ? whole?.map : undefined), ...(world ? { world } : {}) }; }).sort((a, b) => a.far - b.far || order(a.name, b.name));
  for (const m of all) { const same = all.filter(x => x.days === m.days); m.ahead = Math.round(m.days * same.indexOf(m) / same.length); }
  return all;
}
/** How one is drawn, in parts of the world's radius. Its size is true to the world's. Its distance is squeezed, as it would be far out of sight, but one that is further away is shown further away. */
export function drawnAs(m: Moon, km: number): { wide: number; far: number } {
  const wide = Math.min(.6, Math.max(.02, m.size / 2 / radius(km))); return { wide, far: Math.max(1.12 + wide, Math.min(2.3, 1.62 * (m.far / (radius(km) * 60)) ** .25)) };
}
