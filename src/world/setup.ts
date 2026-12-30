// What a world is like: its name, whether it is a globe or flat, how big it is, its sea and its ice, its map, and how fast people travel. It is kept in one file in the vault.
import { MAPS, WEB } from './assets';
import { mapFile } from './files';
import { Problem } from './index';

export const SETUP = 'Worldkeep/World.json';
/** How far one gets in a day, and how many hours such a day is. */
export interface Travel { name: string; km: number; hours: number }
/** `km` is the way round a globe, or from the left of a flat world to its right. `ocean` is a colour for the sea in place of the map's own, and `ice` how many degrees round each pole of a globe are ice.
 *  `map` is the picture of the whole world, and `regions` one with each region in its own colour. Without them, pictures with the world's name are looked for. */
export interface Setup { name: string; shape: 'globe' | 'flat'; km: number; ocean?: string; ice: number; clouds: boolean; map?: string; regions?: string; travel: Travel[] }

const MILE = 1.609344;
/** How a world is until someone says otherwise. The travel is a party's by the 2024 rules. */
export const plain = (): Setup => ({
  name: '', shape: 'globe', km: 48_840 / (1 - 22 / 180), ice: 11, clouds: true,
  travel: [{ name: 'On foot', km: 24 * MILE, hours: 8 }, { name: 'By horse', km: 30 * MILE, hours: 8 }, { name: 'By ship', km: 48 * MILE, hours: 24 }],
});
export const LIMITS = { km: [10, 10_000_000], ice: [0, 45] } as const;

/** Reads the file, if there is one. What it leaves out is as usual. */
export function readSetup(text: string | undefined, files: string[]): Setup {
  const s = plain();
  if (text != null) {
    let j: any; try { j = JSON.parse(text); } catch { /* said below */ }
    if (!j || typeof j !== 'object') throw new Problem(`${SETUP} can’t be read. Put it right, or delete it to start again.`);
    const within = (v: unknown, [a, b]: readonly [number, number], or: number) => typeof v === 'number' && v >= a && v <= b ? v : or, words = (v: unknown) => typeof v === 'string' && v.trim() ? v.trim() : undefined;
    s.name = words(j.name) ?? ''; s.shape = j.shape === 'flat' ? 'flat' : 'globe'; s.km = within(j.km, LIMITS.km, s.km); s.ice = within(j.ice, LIMITS.ice, s.ice); s.clouds = j.clouds !== false;
    if (/^#[0-9a-f]{6}$/i.test(j.ocean ?? '')) s.ocean = j.ocean.toLowerCase();
    s.map = words(j.map); s.regions = words(j.regions);
    if (Array.isArray(j.travel)) s.travel = j.travel.filter((t: any) => words(t?.name) && t.km > 0).map((t: any) => ({ name: t.name, km: t.km, hours: t.hours > 0 && t.hours <= 24 ? t.hours : 8 }));
  }
  const there = (p: string | undefined, ...names: string[]) => p && files.includes(p) ? p : names.reduce<string | undefined>((a, n) => a ?? mapFile(n, files), undefined);
  if (s.name) { s.map = there(s.map, `${s.name} Globe`, `${s.name} Map`); s.regions = there(s.regions, `${s.name} Regions Globe`); } else { s.map = there(s.map); s.regions = there(s.regions); }
  return s;
}
export const writeSetup = (s: Setup): string => JSON.stringify({ name: s.name, shape: s.shape, km: s.km, ocean: s.ocean, ice: s.ice, clouds: s.clouds, map: s.map, regions: s.regions, travel: s.travel }, null, 2) + '\n';
/** Pictures that could be the map of a world. */
export const pictures = (files: string[]): string[] => files.filter(f => /\.(png|jpe?g|webp)$/i.test(f) && !f.startsWith(WEB)).sort((a, b) => Number(b.startsWith(MAPS)) - Number(a.startsWith(MAPS)) || a.localeCompare(b, undefined, { numeric: true }));

type Spot = { u: number; v: number };
/** Where the spots of the map lie on the world, and how far apart. Distances are in parts of a globe's radius, and a flat world is as wide as the way round that globe. `cap` is what the map leaves out round each pole, in degrees. */
export interface Ground { flat: boolean; cap: number; radius: number; at(s: Spot): number[]; back(v: number[]): Spot; apart(a: number[], b: number[]): number; middle(l: number[][]): number[]; far(a: Spot, b: Spot): number; wide(v: number): number }
/** `tall` is how high the map is for its width. Only a flat world minds: on a globe, the map is stretched to fit. */
export function ground(s: Setup, tall = 0.5): Ground {
  const flat = s.shape === 'flat', cap = flat ? 90 - tall * 180 : s.ice, high = (180 - 2 * cap) * Math.PI / 180, radius = s.km / (2 * Math.PI);
  const clamp = (x: number) => Math.min(1, Math.max(-1, x)), dot = (a: number[], b: number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!, mean = (l: number[][]) => [0, 1, 2].map(i => l.reduce((t, x) => t + x[i]!, 0) / l.length);
  const at = ({ u, v }: Spot) => { const la = (0.5 - v) * high, lo = u * 2 * Math.PI; return flat ? [lo, la, 0] : [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)]; };
  const apart = (a: number[], b: number[]) => flat ? Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!) : Math.acos(clamp(dot(a, b)));
  return {
    flat, cap, radius, at, apart, far: (a, b) => apart(at(a), at(b)) * radius,
    middle: l => { const m = mean(l); if (flat) return m; const n = Math.hypot(...m) || 1; return m.map(x => x / n); },
    back: v => { const u = (flat ? v[0]! : Math.atan2(v[0]!, v[2]!)) / (2 * Math.PI); return { u: flat || u >= 0 ? u : u + 1, v: 0.5 - (flat ? v[1]! : Math.asin(clamp(v[1]!))) / high }; },
    wide: v => flat ? 1 / tall : 2 * Math.cos((0.5 - v) * high),
  };
}
