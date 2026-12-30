// Who went where, who was born and died, and what happened, from the lines under a day's Movement, Span and Events headings.
//   - [[Hoodwink]] leaves [[Darth]] | foot            - [[Hoodwink]] is born in [[Marsh Meadow]]
//   - [[Hoodwink]] arrives [[Vigil Fall]] | foot      - [[Darth]] begins      - [[A Tower]] moves to [[Onen]]
// Nothing else in a note is read for journeys.
import { Index, last, property, trim } from './index';

export type Way = 'foot' | 'horse' | 'boat' | 'air' | 'teleport';
export const WAYS: Record<Way, string> = { foot: 'on foot', horse: 'by horse', boat: 'by boat', air: 'by air', teleport: 'by magic' };
export type Life = 'born' | 'appears' | 'dies';
/** One line. `who` and `at` are the links as written, and `whom` and `place` the notes they lead to. */
export interface Step { day: number; who: string; whom: string; leaves: boolean; at: string; place: string; way: Way; life?: Life; /** Whom it goes with, as written and as a note. It goes wherever they go until its own next line. */ by?: string; with?: string; /** Whose step it goes along with, if it isn't on a line of its own. */ along?: string; /** Joins them there, without having come. */ joins?: boolean; /** It is many people at once, such as an army. */ many?: true; /** It is a thing, which is made and destroyed, not born. */ made?: true }
const many = (whom: string, index: Index): { many?: true } => index.isLore(whom) && /^["']?(species|people)\b/i.test(property('kind', index.text(whom)) ?? '') || index.isFaction(whom) && !/^["']?god\b/i.test(property('kind', index.text(whom)) ?? '') ? { many: true } : {};
export interface Happening { day: number; title: string; place: string; /** Chosen for it, as #7fb2ff. */ colour?: string }
export interface Journey { from: number; to: number }

/** A note without one of its sections, and that section's lines. */
export function split(note: string, heading = 'Movement'): { story: string; lines: string[] } {
  const story: string[] = [], lines: string[] = []; let inside = false;
  for (const l of note.split('\n')) {
    if (/^#+\s/.test(l)) { inside = l.match(/^#+\s+([\p{L}\p{N}_]+):?\s*$/u)?.[1]?.toLowerCase() === heading.toLowerCase(); if (inside) continue; }
    if (!inside) story.push(l); else if (l.trim()) lines.push(trim(l));
  }
  return { story: story.join('\n').trim(), lines };
}

const isIn = (p: string | undefined, index: Index): p is string => !!p && index.isPlace(p);

/** What a line says, or nothing if it isn't written the right way or links to a note that isn't there. */
export function step(line: string, day: number, index: Index): Step | undefined {
  const held = line.match(/^(?:[-*] +)?\[\[([^\]]+)\]\] +(?:is|are|goes|go) +with +\[\[([^\]]+)\]\]\.? *$/i);
  if (held) { const whom = index.find(held[1]!), by = index.find(held[2]!); return whom && by && whom !== by && !isIn(by, index) ? { day, who: held[1]!, whom, leaves: false, at: '', place: '', way: 'foot', by: held[2]!, with: by, ...many(whom, index) } : undefined; }
  // Whom it goes with may stand before the way or after it, and then the way can be left out.
  const along = line.match(/ *(?:\| *)?\bwith +\[\[([^\]]+)\]\]/i), by = along ? index.find(along[1]!) : undefined; if (along && (!by || isIn(by, index))) return undefined;
  const bare = along ? line.replace(along[0], '') : line, m = bare.match(/^(?:[-*] +)?\[\[([^\]]+)\]\] +(leaves?|arrives?)(?: +(?:in|at|on|from))? +\[\[([^\]]+)\]\] *(?:\| *(\w+))?\.? *$/i), way = m?.[4]?.toLowerCase() ?? (along ? 'foot' : undefined);
  if (!m || !way || !(way in WAYS)) return undefined;
  const whom = index.find(m[1]!), place = index.find(m[3]!);
  return whom && whom !== by && isIn(place, index) ? { day, who: m[1]!, whom, leaves: m[2]!.toLowerCase().startsWith('l'), at: m[3]!, place, way: way as Way, ...many(whom, index), ...(by ? { by: along![1]!, with: by } : {}) } : undefined;
}

/** The steps in order, with those of whatever goes along with someone put in beside theirs. */
export function together(steps: Step[]): Step[] {
  if (!steps.some(s => s.with)) return steps;
  type At = { s: Step; k: number }; const own = new Map<string, At[]>(), done = new Map<string, At[]>();
  steps.forEach((s, k) => { const l = own.get(s.whom) ?? []; own.set(s.whom, l); l.push({ s, k }); });
  const alike = (a: Step, b: Step) => a.day === b.day && a.leaves === b.leaves && a.place === b.place && !a.life && !b.life;
  const all = (whom: string, busy: string[]): At[] => {
    const had = done.get(whom); if (had) return had; const mine = own.get(whom) ?? [], out: At[] = [], round = busy.includes(whom);
    mine.forEach(({ s, k }, i) => {
      const next = mine[i + 1], put = (t: Step, k: number) => out.push({ s: { ...t, who: s.who, whom, by: undefined, with: undefined, life: undefined, along: s.with }, k });
      if (!s.with || round) { if (s.place) out.push({ s, k }); return; }
      const theirs = all(s.with, [...busy, whom]).filter(t => t.s.place), same = theirs.find(t => alike(t.s, s)); let from = same?.k ?? k;
      if (s.place) out.push({ s: same ? { ...s, way: same.s.way } : s, k });
      else {
        // It joins them where they are at that point of the day, if its line stands among theirs, or else at the end of the day, or as they set out.
        const amid = theirs.some(t => t.s.day === s.day && t.k < k), last = theirs.filter(t => t.s.day <= s.day && (!amid || t.k < k) && (!next || t.k < next.k)).pop(), before = out[out.length - 1]?.s;
        if (last) { from = last.k; const there = before && !before.leaves && before.place === last.s.place; if (last.s.leaves ? last.s.day === s.day : !there) put({ ...last.s, day: s.day, joins: !last.s.leaves }, Math.max(k, last.k)); }
      }
      for (const t of theirs) if (t.k > from && (!next || t.k < next.k) && !(next && alike(t.s, next.s))) {
        // Where someone is born, appears or dies says where the thing is too, if it wasn't there already.
        if (!t.s.life) put(t.s, t.k); else if (out[out.length - 1]?.s.place !== t.s.place) put({ ...t.s, joins: true }, t.k);
      }
    });
    if (!round) done.set(whom, out); return out;
  };
  const rank = (s: Step) => s.along ? 1 : 0;
  return [...own.keys()].flatMap(w => all(w, [])).sort((a, b) => a.k - b.k || rank(a.s) - rank(b.s)).map(x => x.s);
}

/** What a line under Span says. `place` is empty where the line names none. */
export function life(line: string, day: number, index: Index): Step | undefined {
  const m = line.match(/^(?:[-*] +)?\[\[([^\]]+)\]\] +(is born|born|appears?|dies|died|is made|made|is destroyed|destroyed)(?:(?: +(?:in|at|on|near))? +\[\[([^\]]+)\]\])?\.? *$/i), whom = m && index.find(m[1]!);
  if (!m || !whom) return undefined;
  const at = m[3] ?? '', place = at ? index.find(at) ?? '?' : '', said = m[2]!.toLowerCase();
  if (place && !isIn(place, index)) return undefined;
  return { day, who: m[1]!, whom, leaves: false, at, place, way: 'foot', ...many(whom, index), life: /born$|made$/.test(said) ? 'born' : said.startsWith('a') ? 'appears' : 'dies', ...(/made$|destroyed$/.test(said) ? { made: true as const } : {}) };
}

/** A place's first or last day. */
export function placeDay(line: string, index: Index): { path: string; begins: boolean } | undefined {
  const m = line.match(/^(?:[-*] +)?\[\[([^\]]+)\]\] +(begins?|ends?)\.? *$/i), path = m ? index.find(m[1]!) : undefined;
  return m && isIn(path, index) ? { path, begins: m[2]!.toLowerCase().startsWith('b') } : undefined;
}

/** Where a place goes that can be moved, such as a teleport tower. */
export function shift(line: string, index: Index): { path: string; to: string } | undefined {
  const m = line.match(/^(?:[-*] +)?\[\[([^\]]+)\]\] +moves? +to +\[\[([^\]]+)\]\]\.? *$/i), path = m ? index.find(m[1]!) : undefined, to = m ? index.find(m[2]!) : undefined;
  return isIn(path, index) && isIn(to, index) ? { path, to } : undefined;
}

/** An event's line may end with its colour, `%%colour 7fb2ff%%`, which Obsidian hides from a reader. It has no # in it, as that would make a tag. */
export function coloured(line: string): { said: string; colour?: string } {
  const m = line.match(/^(.*?)\s*%%\s*colou?r:? *#?([0-9a-f]{6})\s*%%\s*$/i); return m ? { said: m[1]!, colour: '#' + m[2]!.toLowerCase() } : { said: line };
}
/** What a line under Events says, or nothing if its place isn't a note in Locations. */
export function happening(line: string, day: number, index: Index): Happening | undefined {
  const { said, colour } = coloured(line), m = said.match(/^(?:[-*] +)?(.+?)(?: *\| *\[\[([^\]]+)\]\])? *$/);
  if (!m) return undefined;
  const place = m[2] ? index.find(m[2]) ?? '?' : '';
  return !place || isIn(place, index) ? { day, title: m[1]!, place, ...(colour ? { colour } : {}) } : undefined;
}

/** Pairs up someone's leaving and their next arriving, from the steps in order. */
export function journeys(steps: Step[]): Journey[] {
  const left = new Map<string, number>(), out: Journey[] = [];
  steps.forEach((s, i) => {
    if (s.life) return;
    if (s.leaves) left.set(s.whom, i); else { const l = left.get(s.whom); if (l != null) { left.delete(s.whom); out.push({ from: l, to: i }); } }
  });
  return out;
}

/** An event location is named by its day as well, "1353-12-14 Rift", which a sentence about that day needn't say again. */
export function undated(link: string): string {
  if (link.includes('|')) return link;
  const name = last(link), m = name.match(/^\d+-\d+-\d+ +/);
  return m ? `${link}|${name.slice(m[0].length)}` : link;
}

/** The steps in words, for a day whose note says nothing else: "[[Ann]] and [[Bob]] leave [[Darth]] on foot." */
export function words(steps: Step[]): string[] {
  const groups: Step[][] = [];
  for (const s of steps) {
    const g = groups[groups.length - 1], f = g?.[0];
    if (g && f && f.with === s.with && f.joins === s.joins && f.leaves === s.leaves && f.place === s.place && f.way === s.way && f.life === s.life && f.made === s.made) g.push(s); else groups.push([s]);
  }
  return groups.map(g => {
    const f = g[0]!, who = g.map(s => `[[${s.who}]]`), one = who.length === 1 && !f.many;
    const all = who.length === 1 ? who[0]! : `${who.slice(0, -1).join(', ')} and ${who[who.length - 1]!}`;
    if (f.life) {
      const at = f.at ? `${f.life === 'dies' ? ' at ' : ' in '}[[${undated(f.at)}]]` : '';
      return all + (f.made ? `${one ? ' is' : ' are'} ${f.life === 'born' ? 'made' : 'destroyed'}` : f.life === 'born' ? (one ? ' is born' : ' are born') : f.life === 'appears' ? (one ? ' appears' : ' appear') : one ? ' dies' : ' die') + at + '.';
    }
    const by = f.by ? ` with [[${f.by}]]` : ''; if (!f.place) return all + (one ? ' is' : ' are') + by + '.'; if (f.joins) return `${all}${one ? ' is' : ' are'} with [[${last(f.along!)}]] at [[${undated(f.at)}]].`;
    return all + (f.leaves ? (one ? ' leaves ' : ' leave ') : one ? ' arrives at ' : ' arrive at ') + `[[${undated(f.at)}]]${by} ${WAYS[f.way]}.`;
  });
}
