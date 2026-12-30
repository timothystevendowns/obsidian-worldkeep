// What a session's XP can come from: a stat block, or a goal.
import type { Change } from './edits';
import { homeOf, most } from './homes';
import { Index, last, order, property } from './index';
import { NoteDoc, fileName, natural } from './note';
import type { Award, Session } from './sessions';

export type Kind = 'monster' | 'goal';
const FOLDER: Record<Kind, string> = { monster: 'Beasts/', goal: 'Goals/' }, PREFIX: Record<Kind, string> = { monster: 'Stat Block - ', goal: 'Goal - ' };
export const noteName = (k: Kind, name: string): string => PREFIX[k] + fileName(name);
export const kindOf = (a: { goal: boolean }): Kind => a.goal ? 'goal' : 'monster';
const PICTURE = 'Image - Stat Block - ';

export interface Record_ { kind: Kind; name: string; path: string; xp?: number; picture?: string; links: string[] }
/** The notes right inside a folder, in order of their names. */
export const inside = (index: Index, folder: string): string[] => index.all.filter(p => p.startsWith(folder + '/') && !p.slice(folder.length + 1).includes('/')).sort((a, b) => natural(last(a), last(b)));

const found = new WeakMap<Index, Map<string, Kind>>();
/** Beasts and goals are notes whose type says so, wherever they are. */
function all(index: Index): Map<string, Kind> {
  const had = found.get(index); if (had) return had; const out = new Map<string, Kind>(); found.set(index, out);
  for (const p of index.all) {
    const says = index.typeOf(p);
    if (says === 'stat block' || says === 'goal') out.set(p, says === 'goal' ? 'goal' : 'monster');
  }
  return out;
}
export const recordAt = (path: string, index: Index): Kind | undefined => all(index).get(path);
const bare = (path: string, kind: Kind): string => { const n = last(path); return n.startsWith(PREFIX[kind]) ? n.slice(PREFIX[kind].length) : n; };
const names = new WeakMap<Index, Map<string, string>>();
/** The note of a beast or goal, by its name. */
export function noteOf(index: Index, kind: Kind, name: string): string | undefined {
  let m = names.get(index); if (!m) { m = new Map(); names.set(index, m); for (const [p, k] of all(index)) m.set(`${k} ${fileName(bare(p, k)).toLowerCase()}`, p); } return m.get(`${kind} ${fileName(name).toLowerCase()}`);
}
/** Where the note of a new one goes: with the others. */
export const place = (kind: Kind, name: string, index: Index): string => homeOf(kind, () => most([...all(index)].filter(x => x[1] === kind).map(x => x[0]), FOLDER[kind])) + noteName(kind, name);

export function records(index: Index): Record_[] {
  return (['monster', 'goal'] as const).flatMap(kind => [...all(index)].filter(x => x[1] === kind).map(x => x[0]).sort((a, b) => natural(last(a), last(b))).map(path => {
    const doc = new NoteDoc(index.text(path)), xp = doc.value('xp');
    const picture = doc.value('picture') ?? [...doc.text.matchAll(/!\[\[([^\]|]+\.(?:png|jpg|jpeg|webp))/g)].map(m => last(m[1]!)).find(n => !n.startsWith('Image - Token - '));
    return { kind, name: bare(path, kind), path, xp: xp && /^[+-]?\d+$/.test(xp) ? +xp : undefined, picture, links: [...(doc.section('See also') ?? doc.preamble).matchAll(/^- \[\[([^\]|]+)/gm)].map(m => last(m[1]!)) };
  }));
}

const RATINGS: Record<number, string> = { 10: '0', 25: '1/8', 50: '1/4', 100: '1/2', 200: '1', 450: '2', 700: '3', 1100: '4', 1800: '5', 2300: '6', 2900: '7', 3900: '8', 5000: '9', 5900: '10', 7200: '11', 8400: '12', 10000: '13', 11500: '14', 13000: '15', 15000: '16', 18000: '17', 20000: '18', 22000: '19', 25000: '20', 33000: '21', 41000: '22', 50000: '23', 62000: '24' };
/** The challenge rating worth exactly this much XP, if there is one. */
export const challenge = (xp: number): string | undefined => RATINGS[xp];
export const worth = (xp: number, kind: Kind): string => kind === 'goal' ? `Worth ${xp} XP` : challenge(xp) ? `Challenge ${challenge(xp)} (${xp} XP)` : `${xp} XP`;

/** The session with every monster and goal worth what its note says, so all sessions agree. */
export function priced(s: Session, all: Record_[]): Session {
  const by = new Map<string, number>(); for (const r of all) { const k = noteName(r.kind, r.name).toLowerCase(); if (r.xp != null && !by.has(k)) by.set(k, r.xp); }
  return { ...s, awards: s.awards.map(a => ({ ...a, xp: by.get(noteName(kindOf(a), a.name).toLowerCase()) ?? a.xp })) };
}
export const recordOf = (a: Award, all: Record_[]): Record_ | undefined => { const n = noteName(kindOf(a), a.name).toLowerCase(); return all.find(r => r.kind === kindOf(a) && noteName(r.kind, r.name).toLowerCase() === n); };

/** A new note for a monster or goal, with its picture if there is one, and links to what the vault says of it. */
export function newRecord(kind: Kind, name: string, xp: number | undefined, index: Index, lore: () => Lore = () => new Lore(index)): Change {
  const doc = new NoteDoc(), l = kind === 'monster' ? lore() : undefined, picture = l?.picture(name);
  doc.set('type', kind === 'monster' ? 'stat block' : 'goal');
  if (xp != null) doc.set('xp', String(xp));
  if (picture) doc.set('picture', `"${picture}"`);
  if (xp != null) doc.preamble = worth(xp, kind) + '\n';
  if (picture) doc.setAtEnd('Stat Block', `![[${picture}]]\n`);
  const links = l?.related(name, picture) ?? []; if (links.length) doc.setAtEnd('See also', links.map(x => `- [[${x}]]\n`).join(''));
  return { path: `${place(kind, name, index)}.md`, after: doc.text };
}
/** Notes for everything met in a session that has none, worth what it was worth last time. */
export function missing(sessions: Session[], index: Index): Change[] {
  const used = new Map<string, { kind: Kind; name: string; xp: number }>();
  for (const s of sessions) for (const a of s.awards) { const k = noteName(kindOf(a), a.name).toLowerCase(); used.set(k, { kind: kindOf(a), name: used.get(k)?.name ?? a.name, xp: a.xp }); }
  let lore: Lore | undefined;
  return [...used.values()].filter(u => !noteOf(index, u.kind, u.name)).map(u => newRecord(u.kind, u.name, u.xp, index, () => lore ??= new Lore(index)));
}

/** What the vault already knows about monsters: stat block pictures, and species, creature and character notes. */
export class Lore {
  readonly pictures: string[];
  private shown = new Map<string, string[]>(); private kinds: string[] = []; private characters: string[] = [];
  /** Pictures spelled differently from the monster's name in the sessions. */
  private static spellings: Record<string, string> = { 'umbar hulk': 'umber hulk', 'gold touched harrim': 'gold touched harim', 'gold touched lizardfolk priest': 'gold touched lizard priest', 'kraken head': 'kraken', 'frost giant': 'fros giant', 'flesh golem': 'flesh golum', 'lizardfolk sovereign': 'lizaedfolk sovereign', 'tyrannosauru rex': 't rex' };
  constructor(index: Index) {
    this.pictures = index.files.map(last).filter(f => f.startsWith(PICTURE)).sort(order);
    for (const p of index.all) {
      const q = p.split('/'), name = q[q.length - 1]!; if (!index.typeOf(p) || all(index).has(p) || index.sessions.includes(p) || index.isCampaign(p) || index.players.includes(p)) continue;
      for (const m of index.text(p).matchAll(/!\[\[(?:[^\]|]*\/)?(Image - Stat Block - [^\]|]+)/g)) this.shown.set(m[1]!, [...this.shown.get(m[1]!) ?? [], name]);
      if (q[q.length - 2] === name) continue;   // a folder's own note
      if (index.isLore(p) && /^["']?(species|creature)/i.test(property('kind', index.text(p)) ?? '')) this.kinds.push(name);
      if (index.isCharacter(p)) this.characters.push(name);
    }
  }
  /** Words of a name, without notes in brackets, titles or plurals. */
  static words(s: string): string[] {
    const w = s.toLowerCase().replace(/\(.*?\)/g, '').replaceAll('poacher - ', '').replaceAll('’', "'").replaceAll('-', ' ').split(/[^\p{L}\p{M}\p{N}']+/u).filter(Boolean); if (w[0] === 'the') w.shift();
    return w.map(x => x.length > 3 && x.endsWith('s') && !x.endsWith('ss') && !x.endsWith("'s") ? x.slice(0, -1) : x);
  }
  picture(monster: string): string | undefined {
    const plain = Lore.words(monster).join(' '), want = Lore.words(Lore.spellings[plain] ?? monster).join(' ');
    return this.pictures.find(p => Lore.words(p.replace(/\.[^.]*$/, '').replaceAll(PICTURE, '')).join(' ') === want);
  }
  /** Notes the monster should link to: where its picture is shown, its own character note, and its species or creature. */
  related(monster: string, picture?: string): string[] {
    const w = Lore.words(monster), all = ` ${w.join(' ')} `, out = [...(picture ? this.shown.get(picture) ?? [] : [])].sort(order);
    out.push(...this.characters.filter(c => Lore.words(c).join(' ') === w.join(' ')));
    out.push(...this.kinds.filter(k => { const kw = Lore.words(k); return kw.length > 0 && (all.includes(` ${kw.join(' ')} `) || kw.length > 1 && w.includes(kw.join(''))); }).sort(order));
    return [...new Set(out)];
  }
}
