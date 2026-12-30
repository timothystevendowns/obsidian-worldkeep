// The statistics as HTML that Obsidian and Obsidian Publish both show. The look comes from the .wb- rules in the vault's snippet and publish.css. A blank line would end the HTML, so there are none.
import { Index, escape, last } from './index';
import { fileName } from './note';
import { noteOf } from './records';
import { Item, Session, Stats, longName, sessionFile, total } from './sessions';

/** The note that the charts are in, wherever it is. Only a new one gets a name from here. */
export const chartNote = (index: Index): string | undefined => index.holding('<div class="wb-chart"');
/** The published copy of the vault, which names in the charts link to. */
export const SITE = 'https://nimria-world.com/';
export const CHARTS = { character: 'XP per Character', year: 'XP per Character by Year', session: 'XP per Session', campaign: 'Sessions per Campaign', sessionsPerYear: 'Sessions per Year', monsters: 'Monsters Defeated', toughest: 'Toughest Monsters by XP' } as const;
export type Chart = keyof typeof CHARTS;
/** Whether there is a note at a path. */
type Kept = 'monster' | 'character' | 'campaign' | 'session' | 'player';
type There = ((path: string) => boolean) & { note(k: Kept, name: string): string | undefined };
/** The same, which also knows where characters, campaigns, sessions and players are, by their names. */
export const thereIn = (index: Index, known = (p: string) => index.has(p)): There => { const by = (l: string[]) => new Map(l.map(p => [last(p), p])), all = { character: by(index.characters), campaign: by(index.campaigns), session: by(index.sessions), player: by(index.players) }; return Object.assign((p: string) => known(p), { note: (k: Kept, n: string) => k === 'monster' ? noteOf(index, k, n) : all[k].get(fileName(n)) }); };

/** Each year keeps its colour as more are added. */
const YEARS = ['#3f7ff5', '#d3a4ff', '#4fdc86', '#ec52bd', '#86e6e6', '#f0605a', '#ffd84f', '#3aa9a0', '#ff9f4a'], colour = (y: number): string => YEARS[((y - 2020) % YEARS.length + YEARS.length) % YEARS.length]!;
/** Obsidian Publish's address for a note: its path with + for spaces. */
export const address = (path: string): string => SITE + encodeURIComponent(path.normalize('NFC')).replace(/%2F/g, '/').replace(/%20/g, '+');
const number = (n: number): string => n.toLocaleString('en-US');
/** To one place. Halfway goes to the even one, as in the charts already there. */
const percent = (d: number): string => `${Number.isInteger(d - 0.25) ? `${Math.floor(d)}.2` : d.toFixed(1)}%`;

/** Draws the charts in the Statistics note again. With `adding`, those that are missing are put in at its end, and each year's players under its review. */
export function drawn(index: Index, s: Stats, there: There, adding: boolean): { path: string; text: string; count: number } | undefined {
  const had = chartNote(index), path = had ?? 'Statistics'; if (!had && !adding) return undefined;
  let text = index.text(path), count = 0;
  const swap = (id: string, block: string): boolean => {
    const from = text.indexOf(`<div class="wb-chart" data-chart="${id}">`); if (from < 0) return false;
    const to = text.indexOf('\n\n', from); text = text.slice(0, from) + block + (to < 0 ? '\n' : text.slice(to)); return true;
  };
  for (const c of Object.keys(CHARTS) as Chart[]) {
    const block = html(c, s, there);
    if (!swap(c, block)) { if (!adding) continue; if (text) text = text.replace(/\n*$/, '\n\n'); text += `## ${CHARTS[c]}\n\n${block}\n`; }
    count++;
  }
  for (const y of s.years) {
    if (!s.attendance(y).players.length) continue;
    const block = whoPlayed(y, s, there);
    if (!swap(`played-${y}`, block)) {
      const m = adding ? text.match(new RegExp(`^#+ ${y} In Review[ \\t]*$\\n*`, 'm')) : null; if (!m) continue;
      text = text.slice(0, m.index) + m[0].trim() + `\n\n${block}\n\n` + text.slice(m.index! + m[0].length);
    }
    count++;
  }
  return { path, text, count };
}

export function html(c: Chart, s: Stats, there: There): string {
  const character = (n: string) => there.note('character', n), monster = (n: string) => there.note('monster', n), session = (x: Session) => there.note('session', sessionFile(x)), all = s.sessions, end = (x?: Session) => x ? `Session ${x.number}, ${x.date.slice(0, 4)}` : '';
  const inside = {
    character: () => { const by = s.byYear; return bars([...by.campaign, ...by.oneShot], 'XP', character, by.oneShot.length); },
    year: () => stacks(s, character),
    session: () => columns(all.map(x => ({ value: total(x), tip: `${x.title}, ${x.date}: ${number(total(x))} XP`, link: session(x) })), true, end(all[0]), end(all[all.length - 1])),
    campaign: () => bars(s.perCampaign, 'sessions', n => there.note('campaign', n)),
    sessionsPerYear: () => columns(s.perYear.map(i => ({ value: i.value, tip: `${i.name}: ${i.value} sessions`, label: i.name })), false),
    monsters: () => bars(s.defeated, 'defeated', monster), toughest: () => bars(s.toughest, 'XP', monster),
  }[c]();
  return [`<div class="wb-chart" data-chart="${c}">`, ...inside, '</div>'].join('\n');
}
/** Who played in each session of a year. */
export function whoPlayed(y: number, s: Stats, there: There): string {
  const a = s.attendance(y);
  const head = `<div class="wb-play wb-head"><span class="wb-date">Date</span><span class="wb-session">Session</span>${a.players.map(p => `<span class="wb-who"><span>${linked(p, there.note('player', p))}</span></span>`).join('')}</div>`;
  const rows = a.rows.map(r => `<div class="wb-play"><span class="wb-date">${escape(r.session.date)}</span><span class="wb-session">${linked(longName(r.session), there.note('session', sessionFile(r.session)))}</span>${a.players.map(p => r.players.includes(p) ? `<span class="wb-who wb-here" role="img" aria-label="${escape(p)} played" title="${escape(p)}"></span>` : '<span class="wb-who"></span>').join('')}</div>`);
  return [`<div class="wb-chart" data-chart="played-${y}">`, head, ...rows, '</div>'].join('\n');
}

/** Bars in the order given. Long ranked lists show the first 20 and fold the rest away; so are the characters only in one shots. */
function bars(items: Item[], unit: string, link: (n: string) => string | undefined, oneShots?: number): string[] {
  const top = Math.max(1, ...items.map(i => i.value));
  const rows = items.map(i => box('wb-row', link(i.name), `<span class="wb-name">${escape(i.name)}</span><span class="wb-track"><span class="wb-bar" style="width:${percent(i.value / top * 86)}"></span><span class="wb-value">${number(i.value)}</span></span>`, `${i.name}: ${number(i.value)} ${unit}`));
  if (oneShots != null) return folded(rows, oneShots);
  return rows.length <= 25 ? rows : [...rows.slice(0, 20), `<details><summary>Show the other ${rows.length - 20}</summary>`, ...rows.slice(20), '</details>'];
}
function folded(rows: string[], n: number): string[] { const shown = rows.length - n; return shown > 0 && n > 0 ? [...rows.slice(0, shown), `<details><summary>Show the ${n} one shot characters</summary>`, ...rows.slice(shown), '</details>'] : rows; }

/** Upright bars. A crowded chart gets a scale and words to hover over, not a label on every bar. */
function columns(items: { value: number; tip: string; label?: string; link?: string }[], crowded: boolean, first = '', end = ''): string[] {
  const top = Math.max(1, ...items.map(i => i.value)), step = crowded ? nice(top) : top, scale = crowded ? Math.ceil(top / step) * step : top, out = [`<div class="wb-cols${crowded ? ' wb-many' : ''}">`];
  if (crowded) for (let v = step; v <= scale; v += step) out.push(`<div class="wb-line" style="bottom:${percent(v / scale * 100)}"><span>${number(v)}</span></div>`);
  for (const i of items) out.push(box('wb-col', i.link, `${crowded ? '' : `<span class="wb-value">${number(i.value)}</span>`}<span class="wb-bar" style="height:${percent(i.value / scale * (crowded ? 100 : 86))}"></span>`, i.tip));
  out.push('</div>', crowded ? `<div class="wb-axis"><span>${escape(first)}</span><span>${escape(end)}</span></div>` : `<div class="wb-axis wb-each">${items.map(i => `<span>${escape(i.label ?? '')}</span>`).join('')}</div>`); return out;
}
/** One bar for each character, with a colour for every year. */
function stacks(s: Stats, link: (n: string) => string | undefined): string[] {
  const by = s.byYear, people = [...by.campaign, ...by.oneShot], years = s.yearsEarned, top = Math.max(1, ...people.map(p => p.value));
  const rows = people.map(p => box('wb-row', link(p.name), `<span class="wb-name">${escape(p.name)}</span><span class="wb-track"><span class="wb-stack" style="width:${percent(p.value / top * 86)}">${years.map(y => [y, s.earnedIn(p.name, y)] as const).filter(x => x[1] > 0).map(([y, v]) => `<span class="wb-part" title="${escape(p.name)}, ${y}: ${number(v)} XP" style="flex:${v} 1 0;background-color:${colour(y)}"></span>`).join('')}</span><span class="wb-value">${number(p.value)}</span></span>`));
  return [`<div class="wb-key">${years.map(y => `<span><span class="wb-dot" style="background-color:${colour(y)}"></span>${y}</span>`).join('')}</div>`, ...folded(rows, by.oneShot.length)];
}
function nice(top: number): number { const rough = Math.max(top, 1) / 4, ten = 10 ** Math.floor(Math.log10(rough)); return Math.max(1, Math.trunc([1, 2, 5, 10].find(n => n * ten >= rough)! * ten)); }

/** Marked as Obsidian's own kind of link, because Publish opens every other kind in a new tab. */
const anchor = (classes: string, path: string): string => `a class="${classes ? classes + ' ' : ''}internal-link" data-href="${escape(path)}" href="${escape(address(path))}"`;
const linked = (name: string, path?: string): string => path ? `<${anchor('', path)}>${escape(name)}</a>` : escape(name);
/** A row or bar that is a link as a whole when it has a note. */
const box = (classes: string, path: string | undefined, inside: string, title?: string): string => `<${path ? anchor(classes, path) : `div class="${classes}"`}${title != null ? ` title="${escape(title)}"` : ''}>${inside}</${path ? 'a' : 'div'}>`;
