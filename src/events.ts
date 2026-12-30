// Days and Events: lists of the long events, of what happened on one day, of spans, of movements and of the days themselves, and the cards that make and change them.
import { App, ButtonComponent, Component, MarkdownRenderer, WorkspaceLeaf, setIcon } from 'obsidian';
import { Card, DayCard, MoveCard, asText, dayPicker, free, latest, noted, offers, storyBox } from './forms';
import { Details } from './details';
import { chipBox } from './shown';
import { EraseCard } from './erase';
import { Message, Panes, Tool } from './panes';
import type { State, World } from './world';
import { WorldDate, calendars } from './world/calendar';
import { ORDER, PARTS, Part, Plan, Row, blankRow, label, moved, planOf, rewritten, saved as savedDay, saying } from './world/daynote';
import { apply } from './world/edits';
import { Choice, choices, dayNote, matches } from './world/entry';
import { Item, called, items, key, removed, saved, wrong } from './world/events';
import { within } from './world/belong';
import { Index, Problem, last } from './world/index';
import { HUES, hueOf, spans } from './world/timeline';
import { wrong as wrongName } from './world/pins';

export const EVENTS_VIEW = 'worldkeep-events';
const SOME = ['era', 'age', 'war', 'dynasty', 'building', 'journey', 'festival'];
const upper = (s: string): string => s.replace(/^\S/, c => c.toUpperCase());
const when = (i: Item): string => !i.start ? 'No first day' : i.end?.number === i.start.number ? i.start.title : `${i.start.title} – ${i.end?.title ?? 'still going on'}`;
type Sort = 'long' | Part | 'days';
const LISTS: [Sort, string][] = [['long', 'Long events'], ...ORDER.map((p): [Sort, string] => [p, PARTS[p].name]), ['days', 'Days']];
/** One thing in a list. `id` is its note, and for a line in a day also which one. */
interface Shown { id: string; path: string; sort: Sort; say: string; when: string; from: number; to: number; places: string[]; find: string; item?: Item; row?: Row }
const idOf = (path: string, r: Row): string => `${path}\n${r.part}\n${r.line}`;

/** Saves a day from its card. */
export async function keepDay(app: App, world: World, before: Index, d: WorldDate, was: Plan, now: Plan, name: string): Promise<{ text: string; path: string; undo: () => Promise<string> }> {
  const { index } = await world.state(), old = before.dayNote(d), at = index.dayNote(d); if (old !== at || at && index.text(at) !== before.text(at)) throw new Problem('That day has changed in its note. Close this and try again.');
  asText(app); const c = savedDay(d, was, now, index, name), undo = await apply(app, [c], old ? `${d.title} is as it was.` : `The note of ${d.title} is gone again.`); return { text: old ? `Saved ${d.title}.` : `Made ${d.title}.`, path: c.path.slice(0, -3), undo };
}

export class EventsView extends Panes {
  private all: Shown[] = []; private state!: State; private at?: string; private from = ''; private to = ''; private folds = new Set<Sort>(['long']);
  private print = ''; private drawn = new Component();
  constructor(leaf: WorkspaceLeaf, world: World, private seek: (day?: number) => void) { super(leaf, world); }
  protected readonly of = 'timeline';
  getViewType(): string { return EVENTS_VIEW; }
  getDisplayText(): string { return 'Days and Events'; }
  getIcon(): string { return 'flag'; }
  protected adds(): Tool[] { return [{ icon: 'flag', name: 'New event', run: () => this.add() }, { icon: 'calendar-plus', name: 'New day', run: () => this.addDay() }, { icon: 'heart-pulse', name: 'New span', run: () => this.addDay('span') }, { icon: 'footprints', name: 'New movement', run: () => this.addDay('movement') }]; }
  protected get mine(): string | undefined { return this.now?.path; }
  protected turnToRow(at: string): void { this.choose(at); }
  protected tools(): Tool[] {
    const i = this.now; if (!i) return []; const day = this.state.line && i.from >= 0 ? i.from : undefined, known = { day, seek: () => this.seek(day) };
    if (i.sort === 'long') return this.usual(i.path, () => this.card(this.state, i.item!, 'Edit Event'), i.places, known);
    const out = this.usual(i.path, () => this.day(WorldDate.of(i.from), { fixed: true, line: i.row?.line }), i.places, known);
    if (i.sort === 'events') out.push({ icon: 'calendar-clock', name: 'Move, lengthen or colour', run: () => this.card(this.state, i.item!, 'Edit Event') }); else if (i.row) out.push({ icon: 'calendar-clock', name: 'Move to another day', run: () => this.shift(i) }); return out;
  }
  async onOpen(): Promise<void> { this.addChild(this.drawn); await super.onOpen(); }
  protected below = (at: HTMLElement): void => {
    const y = at.createDiv({ cls: 'wb-years' }), year = (hint: string, set: (v: string) => void) => { const i = y.createEl('input', { type: 'number', placeholder: hint, attr: { min: 1, 'aria-label': hint } }); i.oninput = () => { set(i.value); this.again(); }; };
    year('From year', v => { this.from = v; }); year('To year', v => { this.to = v; });
  };
  protected take(state: State): boolean {
    const was = this.print, { index } = state; this.state = state; const all: Shown[] = [], put = (x: Omit<Shown, 'find'>, more: string[] = []) => all.push({ ...x, find: [x.say, x.when, ...x.places.map(label), ...more].join(' ').toLowerCase() }), lines = new Map<string, Item>();
    for (const i of items(index)) if (i.long) put({ id: i.path, path: i.path, sort: 'long', say: i.name, when: when(i), from: i.start?.number ?? -1, to: i.end?.number ?? Infinity, places: i.places, item: i }, [i.kind]); else lines.set(key(i), i);
    for (const [path, { n }] of [...index.days].sort((a, b) => a[1].n - b[1].n)) {
      const p = planOf(path, n, index), d = WorldDate.of(n), at = { path, when: d.title, from: n, to: n }; put({ ...at, id: path, sort: 'days', say: last(path) === d.name ? d.title : last(path), places: [] }, [last(path)]);
      for (const part of ORDER) for (const row of p.rows[part]) { const item = lines.get(`${path}\n${row.line}`); put({ ...at, id: idOf(path, row), sort: part, say: item ? called(item, index) : saying(row), places: row.place ? [row.place] : [], row, item }); }
    }
    this.all = all; if (this.at && !this.now) this.at = undefined; this.print = JSON.stringify([all, all.map(i => i.sort === 'long' || i.sort === 'days' ? this.campaigns(i.path) : 0), [...index.days.keys()].map(p => index.text(p))]); return was !== this.print;
  }
  private get now(): Shown | undefined { return this.at == null ? undefined : this.all.find(i => i.id === this.at); }
  choose(at?: string): void { this.at = at; const s = this.now?.sort; if (s) this.folds.add(s); this.message = undefined; this.page.scrollTop = 0; this.sides(); this.show(); this.list.querySelector('.is-on')?.scrollIntoView({ block: 'nearest' }); this.page.querySelector('.wb-day-line.is-on')?.scrollIntoView({ block: 'nearest' }); }

  protected sides(): void {
    const { index } = this.state;
    this.sieve.fill([...this.byCampaign<Shown>(), ...this.byFaction<Shown>(), { key: 'kind', name: 'Kind of long event', of: (i: Shown) => i.sort === 'long' ? [i.item!.kind ? upper(i.item!.kind) : 'Other'] : [] }, ...(this.state.on.world ? [{ key: 'place', name: 'Place', of: (i: Shown) => i.places.flatMap(l => { const p = index.find(l); return p ? within(p, index) : [label(l)]; }) }] : [])], this.all, !!this.from || !!this.to);
    const cal = calendars().length - 1, from = this.from ? new WorldDate(cal, +this.from, 0, 1).number : -Infinity, to = this.to ? new WorldDate(cal, +this.to + 1, 0, 1).number : Infinity, some = this.sieve.on || !!this.from || !!this.to;
    const fits = this.all.filter(i => i.from < to && i.to >= from && this.sieve.fits(i, [i.find])), top = this.list.scrollTop, hues = new Map(spans(index).map(s => [s.p, hueOf(s)])); this.list.empty();
    for (const [sort, name] of LISTS) {
      const mine = fits.filter(i => i.sort === sort); if (some && !mine.length) continue; const on = this.folds.has(sort), h = this.list.createEl('button', { cls: 'wb-side-row wb-list-head' + (on ? ' is-open' : ''), attr: { 'aria-expanded': String(on), 'data-list': sort } }); setIcon(h.createSpan({ cls: 'wb-list-twist' }), 'chevron-right'); h.createSpan({ text: name }); h.createSpan({ cls: 'wb-soft wb-end', text: mine.length.toLocaleString() });
      h.onclick = () => { if (!this.folds.delete(sort)) this.folds.add(sort); this.sides(); }; if (!on) continue; if (!mine.length) this.list.createDiv({ cls: 'wb-soft wb-none', text: 'None yet.' });
      for (const i of mine) {
        const on = i.id === this.at, b = this.list.createEl('button', { cls: 'wb-side-row wb-dated' + (on ? ' is-on' : ''), attr: { 'aria-current': String(on), 'data-note': i.id } }), hue = i.sort === 'long' ? hues.get(i.path) : i.item?.colour; if (hue) b.createSpan({ cls: 'wb-hue' }).style.background = hue;
        const d = b.createDiv(); d.createDiv({ text: i.say, cls: i.row?.raw ? 'wb-bad' : '' }); if (i.when !== i.say) d.createDiv({ cls: 'wb-soft wb-small', text: i.when }); if (i.sort === 'long') b.createSpan({ cls: 'wb-soft wb-end', text: i.item!.kind ? upper(i.item!.kind) : '' }); b.onclick = () => this.choose(i.id);
      }
    }
    if (some && !fits.length) this.list.createDiv({ cls: 'wb-soft wb-none', text: 'Nothing matches that.' }); this.list.scrollTop = top;
  }
  protected draw(): void {
    this.removeChild(this.drawn); this.drawn = this.addChild(new Component());
    const g = this.page, i = this.now, { index, on } = this.state; if (!i) { g.createDiv({ cls: 'worldkeep-message', text: 'Choose something from the lists, or add something with the plus at the top right.' }); return; }
    const soft = (names: string[], before = '') => { if (!names.length) return; const l = g.createDiv({ cls: 'wb-soft', text: before }); names.forEach((p, n) => { if (n) l.appendText(', '); this.linked(l, p); }); };
    if (i.sort === 'long') {
      const e = i.item!; g.createDiv({ cls: 'wb-across' }).createEl('h2', { text: i.say }); g.createDiv({ cls: 'wb-soft', text: i.when + (e.kind ? ` · ${upper(e.kind)}` : '') }); if (on.world) soft(e.places); this.partOf(g, i.path); this.words(g, e.text, i.path); return;
    }
    // Whatever is open, its whole day is shown, with it marked.
    const d = WorldDate.of(i.from), p = planOf(i.path, i.from, index); g.createDiv({ cls: 'wb-across' }).createEl('h2', { text: d.title }); if (last(i.path) !== d.name) g.createDiv({ cls: 'wb-soft', text: last(i.path) });
    const c = this.campaigns(i.path); if (c.length && on.sessions) g.createDiv({ cls: 'wb-soft', text: c.join(', ') }); soft(this.all.filter(x => x.sort === 'long' && x.from >= 0 && x.from <= i.from && x.to >= i.from).map(x => x.path), 'During ');
    this.words(g, p.story, i.path);
    for (const part of ORDER) {
      const h = g.createDiv({ cls: 'wb-across wb-day-head' }); h.createEl('h3', { text: PARTS[part].name }); const add = h.createEl('button', { cls: 'clickable-icon', attr: { 'aria-label': `Add ${part === 'events' ? 'an' : 'a'} ${PARTS[part].one} to this day` } }); setIcon(add, 'plus'); add.onclick = () => this.day(d, { fixed: true, part });
      if (!p.rows[part].length) g.createDiv({ cls: 'wb-soft wb-small', text: 'None.' });
      for (const r of p.rows[part]) {
        const id = idOf(i.path, r), l = g.createDiv({ cls: 'wb-day-line' + (id === this.at ? ' is-on' : '') }), t = l.createDiv(); if (r.colour) l.prepend(createSpan({ cls: 'wb-hue', attr: { style: `background:${r.colour}` } })); if (r.raw) t.addClass('wb-bad');
        saying(r, x => `\u0001${x}\u0001`).split('\u0001').forEach((x, n) => { if (n % 2) this.linked(t, x); else t.appendText(x); }); if (r.raw) t.appendText(' (this line can’t be read)'); if (part === 'events' && r.place) { const s = t.createSpan({ cls: 'wb-soft', text: ' · ' }); this.linked(s, r.place); }
        l.onclick = e => { if (!(e.target as Element).closest('a,button')) this.choose(id); }; const b = l.createEl('button', { cls: 'clickable-icon', attr: { 'aria-label': 'Edit' } }); setIcon(b, 'pencil'); b.onclick = () => this.day(d, { fixed: true, line: r.line });
      }
    }
  }
  private linked(at: HTMLElement, link: string): void { const to = this.state.index.find(link); if (to) at.createEl('a', { text: label(link), attr: { 'data-href': to } }); else at.appendText(label(link)); }
  private words(g: HTMLElement, text: string, path: string): void {
    const words = g.createDiv({ cls: 'wb-words' }); if (text) void MarkdownRenderer.render(this.app, text, words, path + '.md', this.drawn).then(() => words.querySelectorAll<HTMLElement>('a.internal-link').forEach(a => { a.onclick = e => { e.preventDefault(); void this.app.workspace.openLinkText(a.dataset.href ?? '', path, e.metaKey || e.ctrlKey ? 'tab' : false); }; }));
  }

  private failed = (e: unknown): void => { this.message = { text: e instanceof Error ? e.message : String(e), bad: true }; this.footer(); };
  /** Saves something from a card, and opens what `find` finds of it after. */
  private async done(message: Message, find: () => string | undefined): Promise<void> { await new Promise(r => setTimeout(r, 300)); await this.read(); this.choose(find()); this.message = message; this.footer(); }
  /** A new day, or one there is already. A new line starts out in the day that is open. */
  addDay(part?: Part): void { void this.world.state().then(s => { const i = this.now; this.day(i && i.sort !== 'long' ? WorldDate.of(i.from) : latest(s), part ? { part } : {}, s); }).catch(this.failed); }
  private day(date: WorldDate, at: { fixed?: boolean; part?: Part; line?: string }, state = this.state): void {
    if (at.part == null && !at.fixed) date = free(date, state);
    new DayCard(this.app, state, date, at, async (d, was, now, name) => {
      const x = await keepDay(this.app, this.world, state.index, d, was, now, name), old = new Set(ORDER.flatMap(p => was.rows[p].map(r => idOf(x.path, r)))), here = at.line ? this.at : undefined;
      await this.done({ text: x.text, undo: x.undo }, () => { const own = this.all.filter(i => i.path === x.path && i.row), part = at.part ?? own.find(i => i.id === here)?.row!.part; return own.find(i => i.id === here)?.id ?? (at.part || at.line ? own.find(i => !old.has(i.id) && (!part || i.sort === part))?.id : undefined) ?? x.path; });
    }).open();
  }
  private shift(i: Shown): void {
    const { index } = this.state; new MoveCard(this.app, this.state, i.say, WorldDate.of(i.from), async to => {
      const s = (await this.world.state()).index; if (s.text(i.path) !== index.text(i.path)) throw new Problem('That day has changed in its note. Close this and try again.');
      asText(this.app); const undo = await apply(this.app, moved(i.path, i.row!, to, s), 'It is as it was.'); await this.done({ text: `Moved to ${to.title}.`, undo }, () => this.all.find(x => x.from === to.number && x.row?.line === i.row!.line)?.id);
    }).open();
  }

  add(): void {
    void this.world.state().then(state => this.card(state, blankEvent(state), 'New Event')).catch(this.failed);
  }
  private card(state: State, was: Item, named: string): void {
    const card = new EventCard(this.app, state, was, named, async now => {
      const { index } = await this.world.state(), all = new Set(items(index).map(key)); if (was.path && !all.has(key(was))) throw new Problem('That event has changed in its note. Close this and try again.');
      const undo = await apply(this.app, saved(was, now, index), `${was.path ? 'It is as it was.' : `${called(now, index)} is gone again.`}`), name = now.name.trim().normalize('NFC');
      let back = undo; const from = was.path, to = from.slice(0, from.lastIndexOf('/') + 1) + name;
      if (was.long && from && now.long && to !== from) {
        const move = async (a: string, b: string) => { const f = this.app.vault.getFileByPath(a + '.md'); if (!f) throw new Problem(`${last(a)} is gone.`); await this.app.fileManager.renameFile(f, b + '.md'); };
        try { await move(from, to); } catch (e) { await undo(); throw e; } back = async () => { await move(to, from); return undo(); };
      }
      const said = { text: was.path ? `Saved ${called(now, index)}.` : `Made ${called(now, index)}.`, undo: back };
      await this.done(said, () => this.all.find(x => now.long ? x.sort === 'long' && x.say === name : x.sort === 'events' && x.item?.name === now.name.trim() && x.from === now.start!.number)?.id);
    }); if (was.path) card.away = () => void this.remove(); card.open();
  }
  /** Something told of in a day is only a line in its note. */
  async remove(): Promise<void> {
    const i = this.now; if (!i) return; if (!i.row) return super.remove(i.path); const { index } = this.state, d = WorldDate.of(i.from);
    new EraseCard(this.app, i.say, `It is taken out of the note of ${d.title}, and the rest of that note stays. You can undo it straight after.`, [], async () => this.run(async () => {
      const s = (await this.world.state()).index; if (s.text(i.path) !== index.text(i.path)) throw new Problem('That day has changed in its note. Try again.'); const was = planOf(i.path, i.from, s), part = i.row!.part, rows = was.rows[part].slice(); rows.splice(rows.findIndex(r => r.line === i.row!.line), 1);
      const text = s.text(i.path), undo = await apply(this.app, [{ path: i.path + '.md', before: text, after: rewritten(text, was, { ...was, rows: { ...was.rows, [part]: rows } }, i.from, s) }], `${i.say} is back.`); this.at = i.path; return { text: `${i.say} is deleted.`, undo };
    })).open();
  }
}

export const blankEvent = (state: State, d = latest(state)): Item => ({ path: '', name: '', long: false, kind: '', start: d, end: d, places: [], text: '' });
export class EventCard extends Card {
  /** The colour it has if none is chosen. */
  private hue: string; private now: Item; private notes: Choice[]; 
  constructor(app: App, private state: State, private was: Item, named: string, private keep: (now: Item) => Promise<void>) { super(app, named, 'Save'); this.now = { ...was, places: [...was.places] }; this.notes = choices(state.index); const s = spans(state.index).find(s => s.p === was.path); this.hue = HUES[(s?.c ?? 0) % HUES.length]!; }
  protected fill(): void {
    const d = this.now, change = () => this.changed(), { index } = this.state, list = this.body.createDiv({ cls: 'wb-list wb-block' }), sides = list.createDiv({ cls: 'wb-sides is-entry' }), left = sides.createDiv(), beside = sides.createDiv();
    const n = beside.createEl('input', { type: 'text', cls: 'wb-wide wb-named', value: d.name, placeholder: 'What happened, in a few words', attr: { 'aria-label': 'Name' } }); n.oninput = () => { d.name = n.value; change(); };
    const two = beside.createDiv({ cls: 'wb-what' }).createDiv({ cls: 'wb-switch' }), told = beside.createDiv(), put = () => {
      two.querySelectorAll('button').forEach((b, i) => { b.toggleClass('is-on', d.long === !!i); b.setAttr('aria-pressed', String(d.long === !!i)); }); told.empty();
      if (!d.long && this.was.line) told.createDiv({ cls: 'wb-soft wb-small', text: 'Its story is in the note of its day.' }); else storyBox(told, d.text, 7, index, this.notes, 'What there is to tell. Type [[ to link anything in your vault.', v => { d.text = v; change(); });
    };
    for (const [long, t] of [[false, 'One day'], [true, 'Longer']] as const) { const b = two.createEl('button', { text: t }); b.onclick = () => { if (d.long === long) return; d.long = long; if (!long) { d.end = d.start; if (d.places.length > 1) d.places.length = 1; } else if (d.end?.number === d.start?.number) d.end = this.was.long ? this.was.end : undefined; put(); all.sync('Colour', 'Places'); change(); }; }
    d.start ??= latest(this.state); const said = left.createEl('h3', { cls: 'wb-accent', text: d.start.title }); dayPicker(left.createDiv(), d.start, noted(this.state), x => { d.start = x; if (!d.long) d.end = x; said.setText(x.title); change(); }); put();
    const places = this.notes.filter(c => index.isPlace(index.find(c.link) ?? '')), era = () => d.kind.trim() === 'era'; let picking = false;
    const all: Details = new Details(list, [
      { name: 'About it', all: [
        { name: 'Last day', icon: 'calendar-check', when: () => d.long, has: () => d.long && !!d.end, clear: () => { d.end = undefined; }, start: () => { d.end = this.was.long && this.was.end || d.start; picking = true; }, draw: at => {
          const said = at.createEl('button', { cls: 'wb-day-said', text: d.end?.title, attr: { title: 'Change the day' } }), box = at.createDiv({ cls: 'wb-half' }), show = () => { box.empty(); said.setAttr('aria-expanded', String(picking)); if (picking) dayPicker(box, d.end ?? d.start!, noted(this.state), x => { d.end = x; said.setText(x.title); change(); }); }; said.onclick = () => { picking = !picking; show(); }; show();
        } },
        { name: 'Kind', icon: 'shapes', when: () => d.long, has: () => !!d.kind, clear: () => { d.kind = ''; all.sync(); }, draw: at => {
          const k = at.createEl('input', { type: 'text', cls: 'wb-kind wb-half', value: d.kind, placeholder: 'Any word', attr: { 'aria-label': 'Kind', list: 'wb-event-kinds' } }), some = at.createEl('datalist', { attr: { id: 'wb-event-kinds' } }), h = at.createDiv({ cls: 'wb-soft wb-small' }), hint = () => h.setText(era() ? 'Eras divide the whole timeline, and are named along its foot.' : '');
          for (const x of new Set([...SOME, ...[...index.events.values()].map(e => e.kind).filter(Boolean)])) some.createEl('option', { value: x }); k.oninput = () => { d.kind = k.value.toLowerCase(); hint(); all.sync(); change(); }; hint();
        } }] },
      { name: 'Connections', all: [{ name: 'Places', icon: 'map-pin', when: () => this.state.on.world, has: () => d.places.length > 0, clear: () => { d.places.length = 0; }, draw: at => { const draw = () => { at.empty(); chipBox(at, 'Places', d.long ? 'Without one, it is the whole world' : 'Where it happened', d.places, () => { if (!d.long && d.places.length > 1) { d.places.splice(0, d.places.length - 1); draw(); } change(); }, q => matches(q, places), null); }; draw(); } }] },
      { name: 'Looks', all: [{ name: 'Colour', icon: 'palette', when: () => !(d.long && era()), has: () => !!d.colour, start: () => { d.colour = d.long ? this.hue : '#ff9a45'; }, clear: () => { d.colour = undefined; }, draw: at => { const c = at.createEl('input', { type: 'color', value: d.colour ?? this.hue, attr: { 'aria-label': 'Colour', title: 'On the timeline, and on the map while it shows' } }); c.oninput = () => { d.colour = c.value; change(); }; } }] },
    ], change); n.focus();
  }
  protected check() {
    const d = this.now, w = this.was, bare = (i: Item) => JSON.stringify([i.name.trim(), i.long, i.long && i.kind.trim(), i.start?.number, i.long && i.end?.number, i.places, i.colour, i.text.trim()]), same = !!w.path && bare(d) === bare(w), why = same ? undefined : wrong(d, w, this.state.index, (n, but) => wrongName(n, this.state.index, but));
    return { can: !same && !why, why: d.name.trim() ? why : undefined };
  }
  protected save(): Promise<void> { return this.keep(copyOf(this.now)); }
}
const copyOf = (i: Item): Item => ({ ...i, places: [...i.places] });
