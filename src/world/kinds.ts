// The sorts of places there can be. A place's note says which it is, as "type: city", and everyone can have sorts of their own.
import { ICONS } from './icons';
import { last } from './index';

export const PLACES_FILE = 'Worldkeep/Places.json';
/** `type` is what a note says. `icon` is one of ICONS, or empty if its name is written over the land it covers instead of having a pin. `colour` is its pin's or its name's, and `size` how big a name without a pin is, from 1 to 4 like headings. Their order is their priority: the first are seen from furthest away, and win where two are in each other's way. */
export interface PlaceType { type: string; icon: string; colour?: string; size?: number }
/** The looks the map knows by itself. */
const OWN = new Set(['city', 'town', 'fort', 'temple', 'tower', 'circle', 'forge', 'event']);
const pin = (type: string, icon: string): PlaceType => ({ type, icon }), land = (type: string): PlaceType => ({ type, icon: '' });
/** What everything else lies in. There is always such a type. */
export const WORLD = 'world';
/** What goes round the world. There is always such a type too, and it isn't in the settings, as it has no pin. */
export const MOON = 'moon';
export const DEFAULTS: PlaceType[] = [
  land(WORLD),
  land('region'), land('wilderness'), pin('city', 'city'), land('island'), land('forest'), land('mountains'), land('sea'),
  pin('town', 'town'), pin('village', 'town'), pin('settlement', 'town'), pin('fort', 'fort'), pin('temple', 'temple'), pin('site', 'temple'), pin('druid circle', 'circle'), pin('machine forge', 'forge'),
  pin('district', 'town'), pin('building', 'town'), pin('shop', 'shop'), pin('tavern', 'tavern'), pin('farm', 'farm'), pin('event location', 'event'), pin('teleport tower', 'tower'),
];
/** What a note says that is a place of no particular sort. */
export const ANY: PlaceType = pin('place', 'town');
const ROUND: PlaceType = pin(MOON, 'moon');
let types: PlaceType[] = DEFAULTS;
export const placeTypes = (): PlaceType[] => types;
export const useTypes = (l: PlaceType[] = DEFAULTS): void => { types = l; };
const key = (s: string): string => s.trim().toLowerCase();
export const typeNamed = (type: string): PlaceType | undefined => { const k = key(type); return k === MOON ? ROUND : types.find(t => key(t.type) === k) ?? (k === ANY.type ? ANY : k === WORLD ? DEFAULTS[0] : undefined); };
export const isPlaceType = (type: string): boolean => !!typeNamed(type);
/** Whether its name is written over the land, as with a forest. */
export const isWide = (type: string): boolean => { const t = typeNamed(type); return !!t && !t.icon; };

/** Where a type comes among the others. One that isn't known comes after them all. */
export const orderOf = (type: string): number => { const k = key(type), i = types.findIndex(t => key(t.type) === k); return i < 0 ? types.length : i; };
/** The places in that order of the types that have pins. */
export const pinned = (): number[] => [...types.flatMap((t, i) => t.icon ? [i] : []), types.length];
/** How the map draws one: its rank there, 1 for the first type with a pin, 3 for the next and 4 for the others, and what it is, for its colour and icon. Sorts the map doesn't know have a name of their own there. */
export function look(type: string): [number, string | undefined] {
  const t = typeNamed(type) ?? ANY; if (!t.icon) return [2, { forest: 'forest', island: 'island', sea: 'sea', mountains: 'mountain' }[key(type)]];
  return [[1, 3][pinned().indexOf(orderOf(type))] ?? 4, known(t) ? t.icon : 'x-' + key(t.type).replace(/[^\p{L}\p{N}]+/gu, '-')];
}
const known = (t: PlaceType): boolean => t === ANY || OWN.has(t.icon) && !t.colour && DEFAULTS.some(d => key(d.type) === key(t.type) && d.icon === t.icon);
/** The colours the map gives its own sorts. */
const HUES: Record<string, string> = { city: '#ffd166', fort: '#ffab8f', temple: '#86ece4', circle: '#86ece4', forge: '#86ece4', tower: '#dcc2ff', event: '#a3a9b1' };
/** The colour of a type's pins when it has none of its own. */
export const usualHue = (t: PlaceType): string => known({ ...t, colour: undefined }) && HUES[t.icon] || '#fff1d6';
/** The colour of a name without a pin when it has none of its own. Those of regions take after their land. */
export const usualInk = (type: string): string => ({ forest: '#b9efa0', island: '#f0dca8', sea: '#0c2357', mountains: '#dadde0' }[key(type)] ?? '#ffffff');
/** How big such a name usually is. */
export const usualSize = (type: string): number => ({ world: 2, region: 2, forest: 4, island: 4, mountains: 4 }[key(type)] ?? 3);
/** What the map is told of a name without a pin: what was chosen for its type, and nothing else. */
export function styled(type: string): { hue?: string; size?: number } { const t = typeNamed(type); return t && !t.icon ? { ...(t.colour ? { hue: t.colour } : {}), ...(t.size ? { size: t.size } : {}) } : {}; }
/** Whether it is only a dot on the map. */
export const isDot = (t: PlaceType): boolean => t.icon === 'event' && known(t);
/** What the map is told of the sorts it doesn't know by itself. */
export const kinds = (): { c: string; n: string; i: string; h?: string }[] => types.filter(t => t.icon && !known(t)).map(t => ({ c: look(t.type)[1]!, n: t.type.replace(/^./, x => x.toUpperCase()), i: (ICONS[t.icon] ?? ICONS['town']!).path, ...(t.colour ? { h: t.colour } : {}) }));

export function readTypes(text: string | undefined): PlaceType[] {
  if (text == null) return DEFAULTS; const l = JSON.parse(text).types; if (!Array.isArray(l) || !l.every(t => typeof t?.type === 'string' && t.type.trim())) throw new Error(`${last(PLACES_FILE)} can’t be read.`);
  // The world is what all others lie in, so it always comes first.
  const top = l.findIndex(t => key(t.type) === WORLD); l.unshift(top < 0 ? { type: WORLD, icon: '' } : l.splice(top, 1)[0]);
  return l.filter(t => key(t.type) !== MOON).map(t => ({ type: t.type.trim(), icon: typeof t.icon === 'string' ? t.icon : 'town', ...(/^#[0-9a-f]{6}$/i.test(t.colour ?? '') ? { colour: t.colour.toLowerCase() } : {}), ...(!t.icon && t.icon != null && [1, 2, 3, 4].includes(t.size) ? { size: t.size } : {}) }));
}
export const writeTypes = (l: PlaceType[]): string => '{\n  "types": [\n' + l.map(t => '    ' + JSON.stringify({ type: t.type.trim(), icon: t.icon, ...(t.colour ? { colour: t.colour } : {}), ...(!t.icon && t.size ? { size: t.size } : {}) })).join(',\n') + '\n  ]\n}\n';
export function wrongTypes(l: PlaceType[]): string | undefined {
  const names = l.map(t => key(t.type)); if (names.some(n => !n)) return 'Give every type a name.';
  for (const n of names) { if (!/^[\p{L}\p{N}][\p{L}\p{N} '’-]*$/u.test(n)) return `“${n}” can only have letters, numbers and spaces in it.`; if (['moon', 'day', 'event', 'character', 'item', 'lore', 'faction', 'campaign', 'one shot', 'session', 'player', 'stat block', 'goal'].includes(n)) return `“${n}” already means something else.`; }
  const twice = names.find((n, i) => names.indexOf(n) !== i); return twice ? `There are two types called “${twice}”.` : l.length ? undefined : 'Keep at least one type.';
}
