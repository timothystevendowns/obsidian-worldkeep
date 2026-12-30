// The sessions played, each a note of its own, and the XP earned in them.
import { folderOf } from './atlas';
import type { Change } from './edits';
import { campaignHome } from './campaigns';
import { drawn, thereIn } from './charts';
import { Index, last, order } from './index';
import { NoteDoc, cell, cells, fileName, natural, quote, unquote } from './note';
import { theirs } from './players';
import { inside, kindOf, missing, noteName, priced, records } from './records';

/** One thing the party earned XP for: a kind of monster, or a goal. Without `who`, everyone at the session shared it. */
export interface Award { name: string; goal: boolean; number: number; xp: number; who?: string[] }
/** `characters` go by their notes' names; `linked` are those that have a note, and `players` who played each. `story` is what happened, or nothing if that isn't known here. */
export interface Session { number: number; date: string; campaign: string; title: string; characters: string[]; awards: Award[]; linked: string[]; players: Record<string, string>; story?: string }
/** A session and the path of its note. */
export interface Noted { path: string; session: Session }

/** Stands for people at a one shot whose characters weren't written down. */
export const OTHERS = 'One Shoters';
const EVERYONE = 'Everyone', STORY = 'What happened', WHO = 'Who played', HEADER = '| Monster or goal | Kind | Number | XP each | Total | Per character | Shared by |\n| --- | --- | ---: | ---: | ---: | ---: | --- |';

export const total = (s: Session): number => s.awards.reduce((n, a) => n + a.number * a.xp, 0);
export const year = (s: Session): number => { const y = s.date.slice(0, 4); return /^\d+$/.test(y) ? +y : 0; };
export const sharers = (s: Session, a: Award): string[] => a.who ? s.characters.filter(c => a.who!.includes(c)) : s.characters;
/** Each sharer's part, to the nearest whole XP. */
export const share = (s: Session, a: Award): number => { const n = sharers(s, a).length; return n ? Math.round(a.number * a.xp / n) : 0; };
export const earned = (s: Session, c: string): number => s.awards.reduce((n, a) => n + (sharers(s, a).includes(c) ? share(s, a) : 0), 0);
/** Whether its title is only its number, such as "Session 04". */
const bare = (s: Session): boolean => +(s.title.trim().match(/^session\s+(\d+)$/i)?.[1] ?? NaN) === s.number;
/** "4. The Barrow", or only its title if that is its number. */
export const numbered = (s: Session): string => bare(s) ? s.title.trim() : `${s.number}. ${s.title}`;
/** `number` is a session's place in its own campaign, so what was played when goes by the date. */
export const byDate = (a: Session, b: Session): number => order(a.date, b.date) || a.number - b.number;
const inOrder = (a: Noted, b: Noted): number => byDate(a.session, b.session) || order(a.path, b.path);
/** The number of a campaign's next session. */
export const nextNumber = (p: Played, campaign: string): number => Math.max(0, ...p.sessions.filter(n => n.session.campaign === campaign).map(n => n.session.number)) + 1;
export const sessionFile = (s: Session): string => { const t = bare(s) ? '' : fileName(s.title); return `Session ${String(s.number).padStart(2, '0')}${t ? ` - ${t}` : ''}`; };
/** "Campaign 6 - The Waste (Poachers)", or only the name for a one shot named after its session. */
export function longName(s: Session): string {
  const n = s.campaign.replace(/^(Campaign|One Shot) 0+(?=\d)/, '$1 '); return !s.title || n.toLowerCase().includes(s.title.toLowerCase()) ? n : n ? `${n} (${s.title})` : s.title;
}
/** Why it can't be saved, or nothing if it can. */
export function wrong(s: Session): string | undefined {
  if (!s.title.trim()) return 'Give the session a title.';
  if (!s.campaign) return 'Choose a campaign.';
  if (!s.characters.length) return 'Choose who played.';
  if (!/^\d{4}-\d\d-\d\d$/.test(s.date)) return 'Choose the date.';
  if (!(Number.isInteger(s.number) && s.number > 0)) return 'Give the session a number.';
  const a = s.awards.find(a => !sharers(s, a).length); return a && `Nobody shares the XP for ${a.name}.`;
}

const split = (s: string): { target: string; shown: string } => { const m = s.match(/^\[\[([^|]*)\|?(.*)\]\]$/s); if (!m) return { target: s, shown: s }; const t = last(m[1]!); return { target: t, shown: m[2] || t }; };
const unlink = (s: string): string => last(s.replaceAll('[[', '').replaceAll(']]', '').split('|')[0]!);
/** The monster or goal a cell names. If its note was renamed in Obsidian, the note's new name wins. */
function awardName(c: string, goal: boolean): string {
  const { target, shown } = split(c), k = kindOf({ goal }), prefix = noteName(k, ''); return target.startsWith(prefix) && target !== noteName(k, shown) ? target.slice(prefix.length) : shown;
}
const whole = (s: string | undefined): number | undefined => s != null && /^[+-]?\d+$/.test(s) ? +s : undefined;

export function parse(text: string): Session | undefined {
  const doc = new NoteDoc(text), number = whole(doc.value('session')); if (doc.value('type')?.toLowerCase() !== 'session' || number == null) return undefined;
  const s: Session = { number, date: (doc.value('date') ?? '').slice(0, 10), campaign: unlink(doc.value('campaign') ?? ''), title: unquote(doc.value('title') ?? ''), characters: [], awards: [], linked: [], players: {}, story: (doc.section(STORY) ?? '').trim() }, full: Record<string, string> = {};
  for (const i of doc.list('characters')) { const { target, shown } = split(i); s.characters.push(target); if (i.startsWith('[[')) { s.linked.push(target); full[shown] = target; } }
  for (const l of (doc.section(WHO) ?? '').split('\n')) { if (!l.startsWith('| ')) continue; const c = cells(l), n = split(c[0] ?? '').target; if (c[1] && s.characters.includes(n)) s.players[n] = split(c[1]).target; }
  for (const l of (doc.section('XP') ?? '').split('\n')) {
    if (!l.startsWith('|')) continue;
    const c = cells(l), n = whole(c[2]), xp = whole(c[3]); if (c.length < 7 || n == null || xp == null) continue;   // the headings
    const goal = c[1] === 'Goal'; s.awards.push({ name: awardName(c[0]!, goal), goal, number: n, xp, ...(c[6] === EVERYONE ? {} : { who: c[6]!.split(', ').filter(Boolean).map(w => full[w] ?? w) }) });
  }
  return s;
}

const named = (s: Session, l: string[]): string => l.map(n => s.linked.includes(n) ? `[[${n}]]` : cell(n)).join(', ');
/** The session's note, with only what Worldkeep looks after changed in it. */
export function write(s: Session, old = ''): string {
  const doc = new NoteDoc(old);
  doc.set('type', 'session'); doc.set('session', String(s.number)); doc.set('date', s.date); doc.set('campaign', quote(`[[${s.campaign}]]`)); doc.set('title', quote(s.title));
  doc.setList('characters', s.characters.map(c => s.linked.includes(c) ? `[[${c}]]` : c)); doc.set('xp', String(total(s)));
  if (s.characters.some(c => s.linked.includes(c) || s.players[c] != null)) {
    if (doc.section(WHO) == null) { const i = doc.sections.findIndex(x => x.heading === 'XP'); doc.sections.splice(Math.max(0, i), 0, { heading: WHO, body: '' }); }
    doc.setSection(WHO, '| Character | Player | XP |\n| --- | --- | ---: |\n' + s.characters.map(c => `| ${named(s, [c])} | ${s.players[c] != null ? `[[${s.players[c]}]]` : ''} | ${earned(s, c)} |\n`).join('') + '\n');
  }
  // A heading of the first size would begin a part of its own.
  const story = s.story?.trim().replace(/^## /gm, '### '); if (story != null && story !== (doc.section(STORY) ?? '').trim()) { if (!story) doc.removeSection(STORY); else if (doc.section(STORY) != null) doc.setSection(STORY, story + '\n\n'); else doc.sections.unshift({ heading: STORY, body: story + '\n\n' }); }
  let body = HEADER + '\n';
  for (const a of s.awards) body += `| [[${noteName(kindOf(a), a.name)}\\|${cell(a.name)}]] | ${a.goal ? 'Goal' : 'Monster'} | ${a.number} | ${a.xp} | ${a.number * a.xp} | ${share(s, a)} | ${cell(a.who ? sharers(s, a).join(', ') : EVERYONE)} |\n`;
  if (!s.awards.length) body = 'No XP recorded.\n';
  const end = doc.sections[doc.sections.length - 1]; doc.setSection('XP', body + (end && end.heading.toLowerCase() !== 'xp' ? '\n' : '')); return doc.text;
}

/** A character's note, and what it says about who plays them. */
export interface Member { name: string; path: string; aliases: string[]; player?: string; campaigns: string[] }
/** The notes linked in the part of a note under a heading of any size. */
function under(heading: string, text: string): string[] {
  let on = false; const out: string[] = [];
  for (const l of text.split('\n')) { if (l.startsWith('#')) on = l.replace(/^#+/, '').trim().toLowerCase() === heading.toLowerCase(); else if (on) out.push(...[...l.matchAll(/\[\[([^\]|#]+)/g)].map(m => last(m[1]!))); }
  return out;
}

/** All that is known of the sessions and those who play in them. */
export interface Played { sessions: Noted[]; campaigns: string[]; players: string[]; cast: Member[]; /** The campaigns that are one shots, and the note of each campaign that has one. */ ones: string[]; notes: Record<string, string>; parties: Record<string, { character: string; player?: string }[]>; records: ReturnType<typeof records> }
export function played(index: Index): Played {
  const who = index.players.sort((a, b) => natural(last(a), last(b))), players = who.map(last), listed = new Map<string, Set<string>>(), all = records(index);
  // A player's own note lists their characters, for those whose note doesn't say who plays them.
  for (const at of who) for (const n of theirs(at, index)) listed.set(n, (listed.get(n) ?? new Set()).add(last(at)));
  const cast = index.characters.sort((a, b) => natural(last(a), last(b))).map((p): Member => {
    const text = index.text(p), name = last(p), only = listed.get(name);
    return { name, path: p, aliases: new NoteDoc(text).list('aliases'), player: under('Played by', text).find(n => players.includes(n)) ?? (only?.size === 1 ? [...only][0] : undefined), campaigns: under('Campaigns And One Shots', text) };
  });
  const sessions = index.sessions.flatMap(path => { const s = parse(index.text(path)); return s ? [{ path, session: priced(s, all) }] : []; }).sort(inOrder);
  const own = index.campaigns.sort((a, b) => natural(last(a), last(b))), campaigns = own.map(last), notes = Object.fromEntries(own.map(p => [last(p), p])); for (const s of sessions) if (!campaigns.includes(s.session.campaign)) campaigns.push(s.session.campaign); const ones = campaigns.filter(c => notes[c] ? index.isOneShot(notes[c]) : c.startsWith('One Shot'));
  const parties: Played['parties'] = {};
  for (const c of campaigns) { const t = index.text(notes[c] ?? ''); parties[c] = [...new Set([...under('Player Characters', t), ...under('Characters', t)])].flatMap(n => { const m = cast.find(m => m.name === n); return m ? [{ character: m.name, player: m.player }] : []; }); }
  return { sessions, campaigns, players, cast, ones, notes, parties, records: all };
}
/** The totals of all of them. */
export const totals = (p: Played): Stats => new Stats(p.sessions.map(n => n.session), p.ones);
/** Where a session's note goes: in the folder of its campaign. */
export function sessionHome(index: Index, campaign: string): string { const p = index.campaigns.find(p => last(p) === campaign); return (p ? folderOf(p) : campaignHome(index) + fileName(campaign)) + '/'; }
export const playerOf = (p: Played, c: string): string | undefined => p.cast.find(m => m.name === c)?.player;

/** The campaign's usual party: what each player last played in it, which can be two characters at once, or else the first one listed. Without a list on its note, it is the last session's. */
export function withParty(s: Session, p: Played): Session {
  const mine = p.sessions.map(n => n.session).filter(x => x.campaign === s.campaign), latest = [...mine].reverse(), out: { character: string; player?: string }[] = [], seen = new Set<string>();
  for (const m of p.parties[s.campaign] ?? []) {
    if (!m.player || seen.has(m.player)) continue; seen.add(m.player);
    let had: string[] = []; for (const x of latest) { had = x.characters.filter(c => x.linked.includes(c) && x.players[c] === m.player); if (had.length) break; }
    for (const c of had.length ? had : [m.character]) out.push({ character: c, player: m.player });
  }
  if (!out.length) out.push(...(mine[mine.length - 1]?.characters ?? []).filter(c => c !== OTHERS).map(c => ({ character: c, player: playerOf(p, c) })));
  const who = [...new Map(out.map(x => [x.character, x])).values()]; return { ...s, characters: who.map(x => x.character), players: Object.fromEntries(who.flatMap(x => x.player ? [[x.character, x.player]] : [])) };
}
/** A new session starts from the last campaign (not one shot) played, and its party. */
export function blank(p: Played, today: string, campaign?: string): Session {
  const all = p.sessions.map(n => n.session), before = [...all].reverse().find(s => !p.ones.includes(s.campaign)) ?? all[all.length - 1];
  const c = campaign ?? before?.campaign ?? p.campaigns[0] ?? ''; return withParty({ number: nextNumber(p, c), date: today, campaign: c, title: '', characters: [], awards: [], linked: [], players: {}, story: '' }, p);
}

/** Everything that follows from the sessions, brought up to date: XP from the Bestiary and Goals, links and players, notes for what is new, each campaign's list, and the charts.
 *  `put` is a session about to be saved, at the path its note has by now. */
export function refreshed(index: Index, put?: Noted): Change[] {
  const texts = new Map<string, string>(), read = (p: string) => texts.get(p) ?? index.text(p);
  if (put) texts.set(put.path, write(put.session, index.text(put.path)));
  const notes = [...new Set([...index.sessions, ...(put ? [put.path] : [])])].flatMap(path => { const s = parse(read(path)); return s ? [{ path, session: s }] : []; }).sort(inOrder);
  const p = played(index), fresh = missing(notes.map(n => n.session), index), all = [...p.records, ...fresh.map(c => { const n = last(c.path).replace(/\.md$/, ''), goal = n.startsWith('Goal - '), k = kindOf({ goal }), xp = new NoteDoc(c.after!).value('xp'); return { kind: k, name: n.slice(noteName(k, '').length), path: c.path.slice(0, -3), xp: xp ? +xp : undefined, links: [] }; })];
  for (const n of notes) {
    const s = n.session = priced(n.session, all);
    s.linked = s.characters.filter(c => p.cast.some(m => m.name === c)); for (const c of s.linked) if (s.players[c] == null) { const who = playerOf(p, c); if (who) s.players[c] = who; }
    texts.set(n.path, write(s, read(n.path)));
  }
  for (const c of p.campaigns) {
    const path = p.notes[c]; if (!path) continue;
    const mine = notes.filter(n => n.session.campaign === c), doc = new NoteDoc(index.text(path)); if (!mine.length && doc.section('Sessions') == null) continue;
    doc.setAtEnd('Sessions', mine.length ? '| Session | Date | Characters | XP |\n| --- | --- | --- | ---: |\n' + mine.map(({ path, session: s }) => `| [[${last(path)}\\|${cell(s.title.replace(/[[\]]/g, ''))}]] | ${s.date} | ${named(s, s.characters)} | ${total(s)} |\n`).join('') : 'No sessions recorded.\n');
    texts.set(path, doc.text);
  }
  const then = index.with([...fresh, ...[...texts].map(([path, after]) => ({ path: path + '.md', after }))]), chart = drawn(then, new Stats(notes.map(n => n.session), p.ones), thereIn(then), false); if (chart) texts.set(chart.path, chart.text);
  return [...fresh, ...[...texts].map(([path, after]) => ({ path: path + '.md', before: index.has(path) ? index.text(path) : undefined, after })).filter(c => c.before !== c.after)];
}

/** These changes, and everything that follows from them. */
export function afterwards(index: Index, first: Change[]): Change[] {
  const all = new Map(first.map(c => [c.path, c])); for (const c of refreshed(index.with(first))) all.set(c.path, { ...c, before: all.has(c.path) ? all.get(c.path)!.before : c.before });
  return [...all.values()].filter(c => c.before !== c.after);
}

export interface Item { name: string; value: number }
/** Totals across the sessions, for the charts. */
export class Stats {
  readonly sessions: Session[];
  /** `ones` are the campaigns that are one shots. */
  constructor(all: Session[], private ones: string[] = []) { this.sessions = [...all].sort(byDate); }
  get xp(): number { return this.sessions.reduce((n, s) => n + total(s), 0); }
  private ranked(m: Map<string, number>): Item[] { return [...m].filter(x => x[1] > 0).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value || natural(a.name, b.name)); }
  get perCharacter(): Item[] { const m = new Map<string, number>(); for (const s of this.sessions) for (const c of s.characters) m.set(c, (m.get(c) ?? 0) + earned(s, c)); return this.ranked(m); }
  /** Characters in the order they first earned XP: those from campaigns, then those only in one shots. Those who started together stay in order of XP. */
  get byYear(): { campaign: Item[]; oneShot: Item[] } {
    const first = new Map<string, number>(), lasting = new Set<string>();
    this.sessions.forEach((s, n) => { for (const c of s.characters) if (earned(s, c) > 0) { if (!first.has(c)) first.set(c, n); if (!this.ones.includes(s.campaign)) lasting.add(c); } });
    const all = this.perCharacter.sort((a, b) => (first.get(a.name) ?? 0) - (first.get(b.name) ?? 0)); return { campaign: all.filter(i => lasting.has(i.name)), oneShot: all.filter(i => !lasting.has(i.name)) };
  }
  get defeated(): Item[] { const m = new Map<string, number>(); for (const s of this.sessions) for (const a of s.awards) if (!a.goal) m.set(a.name, (m.get(a.name) ?? 0) + a.number); return this.ranked(m); }
  /** XP for one of each monster, at the most it was ever worth. */
  get toughest(): Item[] { const m = new Map<string, number>(); for (const s of this.sessions) for (const a of s.awards) if (!a.goal) m.set(a.name, Math.max(m.get(a.name) ?? 0, a.xp)); return this.ranked(m); }
  get perCampaign(): Item[] { const m = new Map<string, number>(); for (const s of this.sessions) m.set(s.campaign, (m.get(s.campaign) ?? 0) + 1); return [...m].map(([name, value]) => ({ name, value })).sort((a, b) => natural(a.name, b.name)); }
  /** Every year from the first to the last, even one without a game. */
  get years(): number[] { const y = this.sessions.map(year).filter(y => y > 0); return y.length ? Array.from({ length: Math.max(...y) - Math.min(...y) + 1 }, (_, i) => Math.min(...y) + i) : []; }
  get yearsEarned(): number[] { return this.years.filter(y => this.sessions.some(s => year(s) === y && s.characters.some(c => earned(s, c) > 0))); }
  get perYear(): Item[] { return this.years.map(y => ({ name: String(y), value: this.sessions.filter(s => year(s) === y).length })); }
  /** Who played in each session of a year. */
  attendance(y: number): { players: string[]; rows: { session: Session; players: string[] }[] } {
    const rows = this.sessions.filter(s => year(s) === y).sort((a, b) => order(a.date, b.date)).map(s => ({ session: s, players: [...new Set(s.characters.map(c => s.players[c]).filter((p): p is string => !!p))] }));
    return { players: [...new Set(rows.flatMap(r => r.players))].sort(natural), rows };
  }
  earnedIn(c: string, y: number): number { return this.sessions.filter(s => year(s) === y).reduce((n, s) => n + earned(s, c), 0); }
  /** Everything awarded before, at the XP it was last worth, latest first. */
  get known(): Award[] { const m = new Map<string, Award>(); for (const s of [...this.sessions].reverse()) for (const a of [...s.awards].reverse()) { const k = `${a.goal} ${a.name}`; if (!m.has(k)) m.set(k, { name: a.name, goal: a.goal, xp: a.xp, number: 1 }); } return [...m.values()]; }
  /** Characters who have played in a campaign, latest party first. */
  party(campaign: string): string[] { return [...new Set([...this.sessions].reverse().filter(s => s.campaign === campaign).flatMap(s => s.characters))]; }
}
