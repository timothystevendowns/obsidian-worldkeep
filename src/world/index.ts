// The vault's notes, and what a link in them means. Paths are without ".md".

import { isPlaceType } from './kinds';
import { WorldDate, calendars, dated, numberOf } from './calendar';

/** A line break of any sort: some of the vault's names have one inside them. */
export const BREAK = /[\n\r\v\f\x85\u2028\u2029]/;
export const trim = (s: string): string => s.replace(/^[\p{Zs}\t]+|[\p{Zs}\t]+$/gu, '');
export const last = (p: string): string => p.slice(p.lastIndexOf('/') + 1);
export const target = (link: string): string => trim(link.match(/^[^|#]*/)![0]).replace(/\\+$/, '').normalize('NFC');
export const order = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;
export class Problem extends Error {}

export const links = (s: string): string[] => [...s.matchAll(/(!?)\[\[([^\]]+)\]\]/g)].filter(m => !m[1]).map(m => m[2]!);
export const tags = (s: string): string[] => [...s.matchAll(/(?:^|\s)(#[\p{L}\p{N}_/-]*[\p{L}_/-][\p{L}\p{N}_/-]*)/gu)].map(m => m[1]!);
/** Whether a line holds nothing but tags. */
export const isTags = (line: string): boolean => { const w = line.split(/\s+/).filter(Boolean); return w.length > 0 && w.length === tags(line).length; };
export const escape = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const plain = (s: string): string => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
export const untagged = (html: string): string => html.replace(/<[^>]*>/g, '');
/** A note's text without its properties. */
export const body = (s: string): string => s.replace(/^---\n[\s\S]*?\n---\n/, '').trim();

export const TOP = /^---\n(?:[\s\S]*?\n)?---(?=\n|$)/;
/** The value of a property at the top of a note. */
export function property(key: string, text: string): string | undefined { const l = text.match(TOP)?.[0].split('\n').find(l => l.startsWith(key + ':')); return l?.slice(key.length + 1).trim(); }
/** The day a note is about, as its properties say. */
function dayIn(text: string): { n: number; cal: number } | undefined {
  if (!text.startsWith('---\n')) return undefined;
  const value = (k: string) => property(k, text)?.replace(/^(["'])(.*)\1$/, '$2').trim() ?? ''; if (value('type').toLowerCase() !== 'day') return undefined;
  const of = value('calendar').toLowerCase(), all = calendars(), cal = of ? all.findIndex(c => c.name.toLowerCase() === of) : all.length - 1; if (cal < 0) return undefined;
  const n = dated(cal, value('day')); return n == null ? undefined : { n, cal };
}

/** A long event: the numbers of its days, its places as links, and the notes they lead to. */
export interface Long { start?: number; end?: number; kind: string; links: string[]; places: string[]; /** Chosen for it, as #7fb2ff. */ colour?: string }

export class Index {
  readonly notes = new Map<string, string>();
  readonly names = new Map<string, string>();
  readonly pictures = new Map<string, string>();
  /** Every note, in order. */
  readonly all: string[];

  /** `texts` are the notes by their paths, and `files` the paths of the vault's other files. */
  constructor(private texts: Map<string, string>, readonly files: string[]) {
    const depth = (p: string) => p.split('/').length;
    // Of notes with the same name, a bare link means the one nearest the top of the vault.
    for (const p of [...texts.keys()].sort((a, b) => depth(a) - depth(b) || order(a, b))) {
      this.notes.set(p.toLowerCase(), p);
      const n = last(p).toLowerCase();
      if (!this.names.has(n)) this.names.set(n, p);
    }
    for (const f of files) if (/\.(png|jpe?g|webp)$/i.test(f)) this.pictures.set(last(f).normalize('NFC').toLowerCase(), f);
    this.all = [...this.notes.values()].sort(order);
  }
  private marked = new Map<string, string | undefined>();
  /** The note that holds something Worldkeep keeps up to date, wherever it is and whatever it is called. */
  holding(mark: string): string | undefined { if (!this.marked.has(mark)) this.marked.set(mark, this.all.find(p => this.text(p).includes(mark))); return this.marked.get(mark); }
  private known?: Map<string, { n: number; cal: number }>;
  /** The notes that are about a day, wherever they are and whatever they are called. */
  get days(): Map<string, { n: number; cal: number }> {
    if (this.known) return this.known; const out = this.known = new Map<string, { n: number; cal: number }>();
    for (const p of this.all) { const d = dayIn(this.text(p)); if (d) out.set(p, d); }
    return out;
  }
  private long?: Map<string, Long>;
  /** The notes that are about something that happened, by what their properties say. */
  get events(): Map<string, Long> {
    if (this.long) return this.long; const out = this.long = new Map<string, Long>();
    for (const p of this.all) {
      const text = this.text(p); if (this.typeOf(p) !== 'event') continue;
      const day = (k: string) => { const v = property(k, text)?.replace(/^(["'])(.*)\1$/, '$2').trim(); return v ? this.dayOf(links(v)[0] ?? v) : undefined; };
      const hue = (property('colour', text) ?? property('color', text) ?? '').match(/#?([0-9a-f]{6})\b/i)?.[1], list = links(text.match(TOP)![0].match(/^places?:.*(?:\n[ \t]*- .*)*/m)?.[0] ?? '');
      out.set(p, { start: day('start'), end: day('end'), kind: property('kind', text)?.replace(/["']/g, '').trim().toLowerCase() ?? '', links: list, places: list.map(l => this.find(l)).filter((x): x is string => !!x), ...(hue ? { colour: '#' + hue.toLowerCase() } : {}) });
    }
    return out;
  }
  /** What a note says it is, in its properties. Nothing else decides that: not its folder, nor its name. */
  typeOf(p: string): string { return property('type', this.text(p))?.replace(/["']/g, '').trim().toLowerCase() ?? ''; }
  private cast?: Set<string>;
  isCharacter(p: string): boolean { this.cast ??= new Set(this.all.filter(p => this.typeOf(p) === 'character')); return this.cast.has(p); }
  get characters(): string[] { this.isCharacter(''); return [...this.cast!]; }
  private roles?: Map<string, 'campaign' | 'one shot' | 'session' | 'player'>;
  /** Campaigns, one shots, sessions and players: notes whose type says so, wherever they are. */
  private get played(): Map<string, 'campaign' | 'one shot' | 'session' | 'player'> {
    if (this.roles) return this.roles; const out = this.roles = new Map<string, 'campaign' | 'one shot' | 'session' | 'player'>();
    for (const p of this.all) { const says = this.typeOf(p); if (says === 'campaign' || says === 'one shot' || says === 'session' || says === 'player') out.set(p, says); }
    return out;
  }
  private role(...r: string[]): string[] { return [...this.played].filter(x => r.includes(x[1])).map(x => x[0]); }
  /** Campaigns and one shots. */
  get campaigns(): string[] { return this.role('campaign', 'one shot'); }
  get sessions(): string[] { return this.role('session'); }
  get players(): string[] { return this.role('player'); }
  isCampaign(p: string): boolean { return /^(campaign|one shot)$/.test(this.played.get(p) ?? ''); }
  isOneShot(p: string): boolean { return this.played.get(p) === 'one shot'; }
  private sorted?: Record<'items' | 'lore' | 'factions', Set<string>>;
  /** The items, the lore or the factions: notes that say so, wherever they are. */
  labelled(sort: 'items' | 'lore' | 'factions'): string[] { return [...this.sorts[sort]]; }
  private get sorts(): Record<'items' | 'lore' | 'factions', Set<string>> {
    if (this.sorted) return this.sorted; const out = { items: new Set<string>(), lore: new Set<string>(), factions: new Set<string>() };
    for (const p of this.all) { const says = this.typeOf(p); if (says === 'faction') out.factions.add(p); else if (says === 'item') out.items.add(p); else if (says === 'lore') out.lore.add(p); }
    return this.sorted = out;
  }
  isItem(p: string): boolean { return this.sorts.items.has(p); }
  isLore(p: string): boolean { return this.sorts.lore.has(p); }
  isFaction(p: string): boolean { return this.sorts.factions.has(p); }
  private lands?: Set<string>;
  /** A place is a note whose type is one of the sorts of places, wherever it is. */
  isPlace(p: string): boolean { this.lands ??= new Set(this.all.filter(p => isPlaceType(this.typeOf(p)))); return this.lands.has(p); }
  /** Whether a place is a world, with nothing round it. */
  isWorld(p: string): boolean { return this.isPlace(p) && this.typeOf(p) === 'world'; }
  private whole?: { path?: string };
  /** The place that is the world itself, which every other lies in. Of several worlds, it is the one that says "main world: true", or else the first. */
  get world(): string | undefined { if (!this.whole) { const all = this.places.filter(p => this.isWorld(p)).sort(order); this.whole = { path: all.find(p => property('main world', this.text(p)) === 'true') ?? all[0] }; } return this.whole.path; }
  get places(): string[] { this.isPlace(''); return [...this.lands!]; }
  /** What sort of thing a note is, for filters. */
  kindOf(p: string): string | undefined { return this.events.has(p) ? 'Events' : this.isCharacter(p) ? 'Characters' : this.isCampaign(p) ? 'Campaigns' : this.isItem(p) ? 'Items' : this.isLore(p) ? 'Lore' : this.isFaction(p) ? 'Factions' : this.isPlace(p) ? 'Places' : p.startsWith('#') ? 'Tags' : undefined; }
  /** The day a link leads to, by its note, or by its name if there is no note yet. */
  dayOf(link: string): number | undefined { const p = this.find(link); return p ? this.days.get(p)?.n : numberOf(last(target(link))); }
  /** The note of a day: the one in its own calendar, or else any. */
  dayNote(d: WorldDate): string | undefined { const all = [...this.days].filter(([, x]) => x.n === d.number); return (all.find(([, x]) => x.cal === d.cal) ?? all[0])?.[0]; }
  /** The note a link leads to. */
  find(link: string): string | undefined { const t = target(link).toLowerCase(); return this.notes.get(t) ?? this.names.get(last(t)); }
  /** The same vault once these files are written. */
  with(changes: { path: string; after?: string }[]): Index {
    const texts = new Map(this.texts); for (const c of changes) if (c.path.endsWith('.md')) { const p = c.path.slice(0, -3).normalize('NFC'); if (c.after == null) texts.delete(p); else texts.set(p, c.after); }
    return new Index(texts, this.files);
  }
  text(path: string): string { return this.texts.get(path) ?? ''; }
  has(path: string): boolean { return this.texts.has(path); }
  /** The notes linked from a text that can be filtered by. */
  linked(s: string): Set<string> { return new Set(links(s).map(l => this.find(l)).filter((p): p is string => !!p && !!this.kindOf(p))); }
  private holds = new Map<string, string[]>();
  /** The bigger factions a faction is part of, or the bigger places a place lies in, the biggest first: those whose folders its note is in, or whose notes are beside a folder of the same name that it is in, or the one its own note says it is in, where that is closer by. The rule for the world:
   * it is never named as one of the things a place lies in: not in a list, a search, a filter or a form. Everything lies in it, so it would say nothing. So it is left out here, whether or not the folders say it, and whatever shows what a place lies in asks this. */
  around(p: string): readonly string[] {
    const had = this.holds.get(p); if (had) return had; const q = p.split('/'), out: string[] = [], faction = this.isFaction(p), like = (o: string) => faction ? this.isFaction(o) : this.isPlace(o); this.holds.set(p, out);
    for (let i = 1; i < q.length; i++) { const at = q.slice(0, i).join('/').toLowerCase(), o = [this.notes.get(`${at}/${q[i - 1]!.toLowerCase()}`), this.notes.get(at)].find(o => o && o !== p && like(o)); if (o && o !== this.world) out.push(o); }
    const says = like(p) ? property(faction ? 'part of' : 'location', this.text(p)) : undefined, to = says ? this.find(links(says)[0] ?? says.replace(/^["']|["']$/g, '')) : undefined;
    if (to && to !== p && to !== this.world && !out.includes(to) && like(to)) { const up = this.around(to); if (!up.includes(p) && (!out.length || up.includes(out[out.length - 1]!))) out.splice(0, out.length, ...up, to); }
    return out;
  }
}
