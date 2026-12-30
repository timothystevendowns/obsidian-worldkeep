// The sorts of factions there can be: armies and guilds, but religions, their gods and cultures too. A faction's note says "type: faction", and which sort as "kind: army". Everyone can have sorts of their own.
import { last } from './index';

export const FACTIONS_FILE = 'Worldkeep/Factions.json';
/** `icon` is one of SIGNS. */
export interface FactionType { type: string; icon: string }
/** The icons to choose from, by the names Obsidian knows them by. */
export const SIGNS: Record<string, string> = {
  flag: 'Flag', shield: 'Shield', swords: 'Swords', crown: 'Crown', castle: 'Castle', handshake: 'Handshake', users: 'People', home: 'House', drama: 'Masks', church: 'Church', sun: 'Sun', moon: 'Moon', star: 'Star', flame: 'Flame', eye: 'Eye', heart: 'Heart', skull: 'Skull', 'venetian-mask': 'Mask', coins: 'Coins', scale: 'Scales', hammer: 'Hammer', anchor: 'Anchor', ship: 'Ship', 'graduation-cap': 'Scholar’s cap', 'book-open': 'Book', scroll: 'Scroll', 'wand-2': 'Wand', gem: 'Gem', leaf: 'Leaf', trees: 'Trees', mountain: 'Mountain', 'paw-print': 'Paw', bird: 'Bird', cog: 'Cog', megaphone: 'Megaphone', key: 'Key',
};
export const FACTION_DEFAULTS: FactionType[] = [{ type: 'guild', icon: 'handshake' }, { type: 'army', icon: 'swords' }, { type: 'religion', icon: 'church' }, { type: 'god', icon: 'sun' }, { type: 'clan', icon: 'users' }, { type: 'house', icon: 'home' }, { type: 'culture', icon: 'drama' }];
let types: FactionType[] = FACTION_DEFAULTS;
export const factionTypes = (): FactionType[] => types;
export const useFactionTypes = (l: FactionType[] = FACTION_DEFAULTS): void => { types = l; };
const key = (s: string): string => s.trim().toLowerCase();
export const signOf = (kind: string): string => types.find(t => key(t.type) === key(kind))?.icon ?? 'crown';
/** Whether it is a religion or one of its gods, which temples and the faithful belong to. */
export const isFaith = (kind: string): boolean => /^(religion|god)$/.test(key(kind));

export function readFactionTypes(text: string | undefined): FactionType[] {
  if (text == null) return FACTION_DEFAULTS; const l = JSON.parse(text).types; if (!Array.isArray(l) || !l.every(t => typeof t?.type === 'string' && t.type.trim())) throw new Error(`${last(FACTIONS_FILE)} can’t be read.`);
  return l.map(t => ({ type: t.type.trim(), icon: SIGNS[t.icon] ? t.icon : 'flag' }));
}
export const writeFactionTypes = (l: FactionType[]): string => '{\n  "types": [\n' + l.map(t => '    ' + JSON.stringify({ type: t.type.trim(), icon: t.icon })).join(',\n') + '\n  ]\n}\n';
export function wrongFactionTypes(l: FactionType[]): string | undefined {
  const names = l.map(t => key(t.type)); if (names.some(n => !n)) return 'Give every type a name.';
  const odd = names.find(n => !/^[\p{L}\p{N}][\p{L}\p{N} '’-]*$/u.test(n)); if (odd) return `“${odd}” can only have letters, numbers and spaces in it.`;
  const twice = names.find((n, i) => names.indexOf(n) !== i); return twice ? `There are two types called “${twice}”.` : l.length ? undefined : 'Keep at least one type.';
}
