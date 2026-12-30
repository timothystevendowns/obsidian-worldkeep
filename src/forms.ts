// The cards that ask for things: a place to pin, what a place is and when, and a new day on the timeline.
import { App, ButtonComponent, Modal, setIcon } from 'obsidian';
import { WorldDate, calendars } from './world/calendar';
import { Detail, Details } from './details';
import { Choice, choices, dayNote, matches, missing, simple, tagMatches, tagOf } from './world/entry';
import { Goes, ORDER, PARTS, Part, Plan, Row, SAYS, Says, blankRow, label, lineOf, planOf, rowOf, same, saysOf, wrongRow } from './world/daynote';
import { Index, body, last } from './world/index';
import { WAYS, Way } from './world/movement';
import { Place, sorts, places, wrong as wrongName } from './world/pins';
import { Facts, isEvent, wrong as wrongPlace } from './world/place';
import type { State } from './world';

/** Obsidian would take a day such as 1068-02-30 for a real date that is wrong, so it is told that these are words. */
export function asText(app: App): void { const m = (app as any).metadataTypeManager; try { if (m && !m.getAssignedWidget?.('day') && !m.getAssignedType?.('day')) m.setType?.('day', 'text'); } catch (e) { console.warn('Worldkeep', e); } }
const title = (s: string): string => s.replace(/(^|\s)\S/g, c => c.toUpperCase());
const messageOf = (e: unknown): string => e instanceof Error ? e.message : String(e);

/** A card with a title, a message line and its buttons. */
export abstract class Card extends Modal {
  protected body!: HTMLElement; private bad!: HTMLElement; protected go!: ButtonComponent; private busy = false; private problem?: string;
  constructor(app: App, private named: string, private saveLabel: string) { super(app); }
  protected abstract fill(): void;
  /** Whether it can be saved, and what is wrong with it if there is something to say. */
  protected abstract check(): { can: boolean; why?: string };
  protected abstract save(): Promise<void> | void;
  /** Asks to delete what the card is about. Without it there is no button for that. */
  away?: () => void;
  /** More buttons, to the left of the others. */
  protected extra(_: HTMLElement): void {}
  onOpen(): void {
    this.modalEl.addClass('wb-card'); this.titleEl.setText(this.named); this.body = this.contentEl.createDiv({ cls: 'wb-card-body' });
    const foot = this.contentEl.createDiv({ cls: 'wb-card-foot' }); if (this.away) new ButtonComponent(foot).setButtonText('Delete').setClass('wb-quiet').onClick(() => { this.close(); this.away!(); }); this.bad = foot.createDiv({ cls: 'wb-card-bad' }); this.extra(foot);
    new ButtonComponent(foot).setButtonText('Cancel').onClick(() => this.close());
    this.go = new ButtonComponent(foot).setButtonText(this.saveLabel).setCta().onClick(() => void this.submit());
    this.scope.register(['Mod'], 'Enter', () => { void this.submit(); return false; });
    this.fill(); this.changed();
    // Obsidian goes to the first box itself, which on some is that of the picture.
    window.setTimeout(() => { const n = this.body.querySelector<HTMLInputElement>('.wb-named:not(:disabled)'); if (n && this.body.contains(n.ownerDocument.activeElement)) n.focus(); });
  }
  onClose(): void { this.contentEl.empty(); }
  protected changed(): void { this.problem = undefined; this.tell(); }
  /** Says something went wrong, until the next change. */
  protected tellOf(problem: string): void { this.problem = problem; this.tell(); }
  private tell(): void { const { can, why } = this.check(); this.bad.setText(this.problem ?? why ?? ''); this.go.setDisabled(!can || this.busy); }
  private async submit(): Promise<void> {
    if (this.busy || !this.check().can) return;
    this.busy = true; this.tell();
    try { await this.save(); this.close(); } catch (e) { this.problem = messageOf(e); }
    this.busy = false; this.tell();
  }
}

export function pick(at: HTMLElement, label: string, options: [string, string][], value: string, set: (v: string) => void): HTMLSelectElement {
  const l = at.createEl('label', { cls: 'wb-pick', text: label }), s = l.createEl('select', { cls: 'dropdown' });
  for (const [v, t] of options) s.createEl('option', { value: v, text: t });
  s.value = value; s.onchange = () => set(s.value); return s;
}

/** Whether only the pin of a place goes, or the place as well. */
export class GoneCard extends Card {
  private all = false;
  constructor(app: App, private place: string, private says: string[], private remove: (all: boolean) => Promise<void>) { super(app, `Delete ${place}?`, 'Just the Pin'); }
  protected fill(): void { this.body.createEl('p', { text: `You can delete just this pin, or ${this.place} as well.` }); for (const t of this.says) this.body.createEl('p', { cls: 'wb-soft', text: t }); }
  protected extra(foot: HTMLElement): void { new ButtonComponent(foot).setButtonText('The Place Too').setWarning().onClick(() => { this.all = true; this.go.buttonEl.click(); this.all = false; }); }
  protected check() { return { can: true }; }
  protected save(): Promise<void> { return this.remove(this.all); }
}

/** Choosing the place to pin, or naming a new one. */
export class PinCard extends Card {
  private q = ''; private picked?: Place; private making = false; private list!: HTMLElement;
  private all;
  /** `on` is the place whose own map it goes on, which only takes what lies in it. */
  constructor(app: App, private state: State, private choose: (p: Place) => void, private make: (name: string) => void, private on?: string) {
    super(app, on ? `New Pin in ${last(on)}` : 'New Pin', 'Next'); this.all = places(state.index, state.pins, on); if (on) { const { index } = state, inside = (p: Place) => index.around(p.path).includes(on); this.all.free = this.all.free.filter(inside); this.all.pinned = this.all.pinned.filter(inside); }
  }
  protected fill(): void {
    const i = this.body.createEl('input', { type: 'text', cls: 'wb-wide', placeholder: 'Search places, or name a new one' });
    i.oninput = () => { this.q = i.value.trim(); this.show(); this.changed(); };
    this.list = this.body.createDiv({ cls: 'wb-list' }); this.show(); i.focus();
  }
  protected check() { const why = this.making ? wrongName(this.q, this.state.index) : undefined; return { can: this.making ? !why : !!this.picked, why }; }
  protected save(): void { if (this.making) this.make(this.q.normalize('NFC')); else this.choose(this.picked!); }
  private show(): void {
    const q = simple(this.q), fits = (p: Place) => !q || simple(p.name).includes(q) || simple(p.within).includes(q), free = this.all.free.filter(fits), pinned = this.all.pinned.filter(fits), fresh = !!q && !this.state.index.names.has(this.q.normalize('NFC').toLowerCase());
    if (!fresh) this.making = false;
    this.list.empty();
    const row = (at: HTMLElement, on: boolean, name: string, sort: string, within: string, click: () => void) => {
      const b = at.createEl('button', { cls: 'wb-row' + (on ? ' is-on' : ''), attr: { 'aria-pressed': String(on) } }); setIcon(b.createSpan(), on ? 'check-circle-2' : 'circle');
      b.createSpan({ text: name }); b.createSpan({ cls: 'wb-soft', text: sort }); b.createSpan({ cls: 'wb-soft wb-end', text: within });
      b.onclick = () => { click(); const at = this.list.scrollTop; this.show(); this.list.scrollTop = at; this.changed(); };
    };
    if (fresh) {
      const g = this.group('New place'); row(g, this.making, `Create “${this.q}”`, '', '', () => { this.making = true; this.picked = undefined; });
    }
    const some = (name: string, l: Place[]) => { if (!l.length) return; const g = this.group(name); for (const p of l) row(g, !this.making && this.picked?.path === p.path, p.name, title(p.type), p.within, () => { this.picked = p; this.making = false; }); };
    some('Not on the map yet', free.filter(p => p.type !== 'lore')); some('Already on the map: choose one to add another pin', pinned); some('From Lore', free.filter(p => p.type === 'lore'));
    if (!free.length && !pinned.length && !fresh) this.list.createDiv({ cls: 'wb-soft', text: q ? `Nothing in the vault to pin called “${this.q}”. Lands and oceans are on the map once: right-click the name to move it.` : 'No places found in the vault.' });
  }
  private group(name: string): HTMLElement { this.list.createEl('h4', { text: name }); return this.list.createDiv({ cls: 'wb-group' }); }
}

/** Picks a day, in any of the calendars. Days that already have a note are marked with a dot. */
export function dayPicker(at: HTMLElement, start: WorldDate, noted: Set<number>, set: (d: WorldDate) => void): void {
  let d = start; const box = at.createDiv({ cls: 'wb-days' }), all = calendars();
  const go = (n: WorldDate) => { d = n; set(d); show(); };
  const move = (n: number) => { const k = d.parts.length, to = (d.year - 1) * k + d.part + n; if (to >= 0) go(WorldDate.near(d.cal, Math.floor(to / k) + 1, to % k, d.day)); };
  const show = () => {
    box.empty();
    // With one calendar there is nothing to choose.
    if (all.length > 1) { const two = box.createDiv({ cls: 'wb-two' }); for (let i = all.length - 1; i >= 0; i--) { const b = two.createEl('button', { text: all[i]!.name, cls: d.cal === i ? 'is-on' : '' }); b.onclick = () => { if (d.cal !== i) go(WorldDate.within(i, i > d.cal ? all[i]!.from : all[i + 1]!.from - 1)); }; } }
    const y = box.createDiv({ cls: 'wb-across' }).createEl('label', { cls: 'wb-pick', text: all[d.cal]!.year }).createEl('input', { type: 'number', value: String(d.year), attr: { min: 1, max: 99999 } });
    y.onchange = () => go(new WorldDate(d.cal, Math.min(99999, Math.max(1, Math.floor(+y.value) || 1)), d.part, d.day));
    const m = box.createDiv({ cls: 'wb-across' }), arrow = (icon: string, label: string, n: number) => { const b = m.createEl('button', { attr: { 'aria-label': label } }); setIcon(b, icon); b.onclick = () => move(n); };
    arrow('chevron-left', 'Previous', -1);
    const s = m.createEl('select', { cls: 'dropdown wb-wide' }); d.parts.forEach((n, i) => s.createEl('option', { value: String(i), text: n })); s.value = String(d.part); s.onchange = () => go(WorldDate.near(d.cal, d.year, +s.value, d.day));
    arrow('chevron-right', 'Next', 1);
    const g = box.createDiv({ cls: 'wb-grid' + (d.length > 42 ? ' is-long' : '') });
    for (let i = 1; i <= d.length; i++) { const day = new WorldDate(d.cal, d.year, d.part, i), has = noted.has(day.number), b = g.createEl('button', { text: String(i), cls: (i === d.day ? 'is-on' : '') + (has ? ' has-note' : ''), attr: { 'aria-label': day.title + (has ? ', has a note' : '') } }); b.onclick = () => go(day); }
    box.createDiv({ cls: 'wb-soft wb-small', text: 'A dot marks a day that already has a note.' });
  };
  show();
}
export const noted = (s: State): Set<number> => new Set([...s.index.days.values()].map(d => d.n));

/** The first day from here on that has no note yet. */
export function free(d: WorldDate, s: State): WorldDate { const has = noted(s); let n = d.number; while (has.has(n)) n++; return n === d.number ? d : WorldDate.of(n); }

/** A menu of what can be picked under a text box. `query` is the part of the text being looked up, or nothing. */
export function offers(box: HTMLInputElement | HTMLTextAreaElement, find: () => Choice[], choose: (c: Choice) => void): () => void {
  const menu = box.parentElement!.createDiv({ cls: 'wb-offers' }); let items: Choice[] = [], at = 0;
  const show = () => { menu.empty(); menu.toggle(items.length > 0); items.forEach((c, i) => { const r = menu.createDiv({ cls: i === at ? 'is-on' : '' }); r.createSpan({ text: c.name }); r.createSpan({ cls: 'wb-soft', text: c.detail }); r.onmousedown = e => { e.preventDefault(); take(c); }; }); };
  const take = (c: Choice) => { items = []; show(); choose(c); };
  const look = () => { items = find(); at = 0; show(); if (items.length && menu.closest('.wb-list')) menu.scrollIntoView({ block: 'nearest' }); };
  box.addEventListener('input', look); box.addEventListener('click', look); box.addEventListener('blur', () => { items = []; show(); });
  box.addEventListener('keydown', e => {
    const k = (e as KeyboardEvent).key, n = items.length; if (!n) return;
    if (k === 'ArrowDown' || k === 'ArrowUp') at = (at + (k === 'ArrowDown' ? 1 : n - 1)) % n; else if ((k === 'Enter' || k === 'Tab') && !(e as KeyboardEvent).metaKey && !(e as KeyboardEvent).ctrlKey) { e.preventDefault(); e.stopPropagation(); take(items[at]!); return; } else if (k === 'Escape') items = []; else return;
    e.preventDefault(); e.stopPropagation(); show();
  });
  show(); return look;
}

/** A box for a story, which offers notes to link to after "[[" and says which links lead nowhere. */
export function storyBox(at: HTMLElement, text: string, rows: number, index: Index, notes: Choice[], hint: string, set: (v: string) => void): void {
  const box = at.createDiv({ cls: 'wb-box' }), t = box.createEl('textarea', { placeholder: hint, attr: { rows, spellcheck: 'true', 'aria-label': hint } }), lost = at.createDiv({ cls: 'wb-bad wb-small' }); t.value = text; t.placeholder = hint;
  const open = () => { const at = t.selectionStart, line = t.value.slice(t.value.lastIndexOf('\n', at - 1) + 1, at), i = line.lastIndexOf('[['); return at !== t.selectionEnd || i < 0 || /[\]|#]/.test(line.slice(i + 2)) ? undefined : line.slice(i + 2); };
  const wrote = () => { const l = missing(t.value, index); lost.setText(l.length ? `No note yet for: ${l.join(', ')}` : ''); set(t.value); };
  offers(t, () => { const q = open(); return q == null ? [] : matches(q, notes); }, c => { const q = open(); if (q == null) return; const end = t.selectionStart, from = end - q.length; t.setRangeText(c.link + ']]', from, t.value.startsWith(']]', end) ? end + 2 : end, 'end'); t.focus(); wrote(); }); t.addEventListener('input', wrote);
}

/** The last day of the campaign that was played last, or else of the whole timeline. */
export function latest(state: State): WorldDate {
  const { index, line } = state, page = line?.page, played = index.sessions.map(p => { const t = index.text(p), c = index.find(t.match(/^campaign: *"?\[\[([^\]|]+)/m)?.[1] ?? ''); return { n: t.match(/^date: *"?([\d-]+)/m)?.[1] ?? '', c: c && !index.isOneShot(c) ? last(c) : undefined }; }).filter(x => x.c).sort((a, b) => a.n < b.n ? 1 : -1)[0]?.c;
  if (!page?.days.length) return WorldDate.of([...index.days.values()].reduce((a, d) => Math.max(a, d.n), calendars().at(-1)!.from)); const i = page.ents.findIndex(e => e.k === 'Campaigns' && e.n === played), days = page.days.filter(d => i < 0 || d.e.includes(i)); return WorldDate.of((days.at(-1) ?? page.days.at(-1)!).s);
}

/** A day that something has or hasn't: a tick for whether it has one, and the day itself, which is pressed to change it. `first` is the one it starts with, and `under` draws what else is asked once there is one. */
export function dayField(at: HTMLElement, name: string, state: State, now: () => WorldDate | undefined, set: (d?: WorldDate) => void, first: () => WorldDate, under?: (at: HTMLElement) => void): void {
  const side = at.createDiv(), top = side.createDiv({ cls: 'wb-across' }), l = top.createEl('label', { cls: 'wb-tick' }), c = l.createEl('input', { type: 'checkbox', attr: { 'aria-label': name } }), said = top.createEl('button', { cls: 'wb-day-said', attr: { title: 'Change the day' } }), box = side.createDiv(), more = side.createDiv(); let open = false; l.appendText(name);
  const say = () => { const d = now(); said.toggle(!!d); said.setText(d?.title ?? ''); said.setAttr('aria-expanded', String(open)); };
  const show = () => { say(); box.empty(); more.empty(); const d = now(); if (!d) return; if (open) dayPicker(box, d, noted(state), x => { set(x); say(); }); under?.(more); };
  c.checked = !!now(); c.onchange = () => { open = c.checked; set(c.checked ? first() : undefined); show(); }; said.onclick = () => { open = !open; show(); }; show();
}
/** The first and the last day of something, each with a tick for whether it has one. */
export interface Span { start?: WorldDate; end?: WorldDate }
export function spanPickers(to: HTMLElement, state: State, now: Span, was: Span, changed: () => void): void {
  for (const [key, name] of [['start', 'Has a first day'], ['end', 'Has a last day']] as const) dayField(to, name, state, () => now[key], d => { now[key] = d; changed(); }, () => was[key] ?? now[key === 'start' ? 'end' : 'start'] ?? (state.line ? latest(state) : WorldDate.of(calendars().at(-1)!.from)));
}

/** What is being written for the timeline. It is kept when the card is closed, until it is saved. */
export interface Draft { date?: WorldDate; text: string; event: string; tags: Choice[] }

export class EntryCard extends Card {
  private notes; private used; private text!: HTMLTextAreaElement; private typed?: HTMLInputElement; private chips?: HTMLElement; private about!: HTMLElement; private lost!: HTMLElement;
  constructor(app: App, private state: State, private draft: Draft, private keep: (d: Draft & { date: WorldDate }) => Promise<void>) {
    super(app, 'Write About a Day', 'Save');
    this.notes = choices(state.index); this.used = state.line!.page.ents.filter(e => e.k === 'Tags').map(e => tagOf(e.n)).filter((t): t is Choice => !!t);
    draft.date ??= latest(state);
  }
  protected extra(foot: HTMLElement): void { new ButtonComponent(foot).setButtonText('Clear').onClick(() => { Object.assign(this.draft, { text: '', event: '', tags: [] }); this.body.empty(); this.fill(); this.changed(); }); }
  protected fill(): void {
    const sides = this.body.createDiv({ cls: 'wb-sides is-entry' }), d = this.draft; dayPicker(sides.createDiv(), d.date!, noted(this.state), x => { d.date = x; this.day(); this.changed(); });
    const side = sides.createDiv(); this.about = side.createDiv();
    const hold = side.createDiv({ cls: 'wb-box' }); this.text = hold.createEl('textarea', { placeholder: 'What happened? Type [[ to link anything in your vault.', attr: { rows: 9, spellcheck: 'true' } }); this.text.value = d.text;
    const open = () => { const at = this.text.selectionStart, line = this.text.value.slice(this.text.value.lastIndexOf('\n', at - 1) + 1, at), i = line.lastIndexOf('[['); return at !== this.text.selectionEnd || i < 0 || /[\]|#]/.test(line.slice(i + 2)) ? undefined : line.slice(i + 2); };
    offers(this.text, () => { const q = open(); return q == null ? [] : matches(q, this.notes); }, c => {
      const q = open(); if (q == null) return; const end = this.text.selectionStart, from = end - q.length;
      this.text.setRangeText(c.link + ']]', from, this.text.value.startsWith(']]', end) ? end + 2 : end, 'end'); this.text.focus(); this.wrote();
    });
    this.text.addEventListener('input', () => this.wrote()); this.lost = side.createDiv({ cls: 'wb-bad wb-small' });
    new Details(side, [{ name: 'About the day', all: [
      { name: 'Event', icon: 'flag', has: () => !!d.event, clear: () => { d.event = ''; }, draw: at => { const i = at.createEl('input', { type: 'text', cls: 'wb-wide', value: d.event, placeholder: `In a few words, to show it on the timeline${this.state.on.world ? ' and globe' : ''}`, attr: { 'aria-label': 'Event' } }); i.oninput = () => { d.event = i.value; }; } },
      { name: 'Tags', icon: 'tag', has: () => d.tags.length > 0, clear: () => { d.tags = []; this.typed = undefined; }, draw: at => {
        this.chips = at.createDiv({ cls: 'wb-chips' }); const tagged = at.createDiv({ cls: 'wb-box is-low' }), typed = this.typed = tagged.createEl('input', { type: 'text', cls: 'wb-wide', placeholder: 'Any note, or #tags', attr: { 'aria-label': 'Tags' } });
        offers(typed, () => typed.value.trim() ? tagMatches(typed.value, this.used, this.notes).filter(c => !this.has(c)) : [], c => this.tag(c));
        typed.addEventListener('keydown', e => { if (e.key === 'Backspace' && !typed.value && d.tags.pop()) this.show(); }); this.show();
      } },
    ] }], () => this.changed());
    this.day(); this.wrote(); this.text.focus();
  }
  private wrote(): void { this.draft.text = this.text.value; const l = missing(this.text.value, this.state.index); this.lost.setText(l.length ? `No note yet for: ${l.join(', ')}` : ''); this.changed(); }
  private has(c: Choice): boolean { return this.draft.tags.some(t => (t.link || t.name) === (c.link || c.name)); }
  private tag(c: Choice): void { if (!this.has(c)) this.draft.tags.push(c); if (this.typed) this.typed.value = ''; this.show(); }
  private show(): void { const { chips } = this; if (!chips) return; chips.empty(); for (const t of this.draft.tags) { const b = chips.createEl('button', { text: t.name, attr: { 'aria-label': `Remove ${t.name}` } }); setIcon(b.createSpan(), 'x'); b.onclick = () => { this.draft.tags.remove(t); this.show(); }; } }
  private day(): void {
    const { path, there } = dayNote(this.draft.date!, this.state.index), text = there ? body(this.state.index.text(path)) : ''; this.about.empty(); this.about.createEl('h3', { cls: 'wb-accent', text: this.draft.date!.title });
    if (there) this.about.createDiv({ cls: 'wb-soft', text: text ? 'This day already has a note. What you write is added to it:' : 'This day has an empty note, which this will fill.' });
    if (text) this.about.createDiv({ cls: 'wb-there', text });
  }
  protected check() { const why = this.draft.date!.problem; return { can: !why && !!this.draft.text.trim(), why }; }
  protected async save(): Promise<void> {
    // A tag typed but not picked still counts.
    const v = this.typed?.value ?? '', t = tagOf(v); if (t) this.tag(tagMatches(v, this.used, this.notes).find(c => c.key === t.key) ?? t);
    await this.keep({ ...this.draft, date: this.draft.date! });
  }
}

/** A box that takes a note, by its name. What is typed and isn't one yet is kept as it is. */
function noteBox(at: HTMLElement, value: string, hint: string, find: () => Choice[], set: (link: string) => void): void {
  const hold = at.createDiv({ cls: 'wb-box' }), i = hold.createEl('input', { type: 'text', cls: 'wb-wide', value: value ? label(value) : '', placeholder: hint, attr: { 'aria-label': hint } });
  offers(i, () => i.value.trim() ? matches(i.value, find()) : [], c => { i.value = c.name; set(c.link); }); i.addEventListener('input', () => { const q = i.value.trim(); set(find().find(c => simple(c.name) === simple(q))?.link ?? q); });
}
const SIGN: Record<Part, string> = { events: 'flag', span: 'hourglass', movement: 'footprints' };
/** What there is of a day: its story, and its events, spans and movements, each with boxes of its own. It makes the day's note if there is none. */
export class DayCard extends Card {
  private now!: Plan; private was!: Plan; private path?: string; private name = ''; private form!: HTMLElement; private days?: HTMLElement; private notes: Choice[]; private lands: Choice[]; private seek = true;
  /** `fixed` leaves the day as it is. `part` starts with a new line there, and `line` with the one that is to be changed. */
  constructor(app: App, private state: State, private date: WorldDate, private at: { fixed?: boolean; part?: Part; line?: string }, private keep: (d: WorldDate, was: Plan, now: Plan, name: string) => Promise<void>) {
    super(app, at.fixed ? 'Edit Day' : 'New Day', 'Save'); this.notes = choices(state.index); this.lands = this.notes.filter(c => state.index.isPlace(state.index.find(c.link) ?? ''));
  }
  protected fill(): void {
    this.modalEl.addClass('wb-day-card'); this.read(); if (this.at.part) this.now.rows[this.at.part].push(blankRow(this.at.part)); if (this.at.fixed) this.form = this.body.createDiv(); else { const s = this.body.createDiv({ cls: 'wb-sides is-entry' }); this.days = s.createDiv(); dayPicker(this.days, this.date, noted(this.state), d => this.turn(d)); this.form = s.createDiv(); } this.show();
  }
  private read(): void { const { index } = this.state; this.path = index.dayNote(this.date); this.was = planOf(this.path, this.date.number, index); this.now = planOf(this.path, this.date.number, index); }
  /** Whether what the day's note told already is still all there, before anything new. */
  private get kept(): boolean { return this.now.story.startsWith(this.was.story.trim()); }
  /** Another day. What was written goes along to it. */
  private turn(d: WorldDate): void {
    const story = this.kept ? this.now.story.slice(this.was.story.trim().length) : '', own = ORDER.flatMap(p => this.now.rows[p].filter(r => !r.line)); this.date = d; this.read(); if (story.trim()) this.now.story = [this.now.story, story.trim()].filter(Boolean).join('\n\n'); for (const r of own) this.now.rows[r.part].push(r); this.show(); this.changed();
  }
  private show(): void {
    const f = this.form, { index } = this.state; f.empty(); f.createEl('h3', { cls: 'wb-accent', text: this.date.title });
    if (!this.at.fixed) f.createDiv({ cls: 'wb-soft wb-small', text: this.path ? `This day has a note already: ${last(this.path)}. What you change here changes that.` : 'The note will say which day it is, so you can call it anything and keep it anywhere.' });
    f.createEl('h4', { text: 'Story' }); storyBox(f, this.now.story, 6, index, this.notes, 'What happened? Type [[ to link anything in your vault.', v => { this.now.story = v; this.changed(); });
    const part = (p: Part): Detail => { const { rows } = this.now, a = `${/^[aeiou]/.test(PARTS[p].one) ? 'an' : 'a'} ${PARTS[p].one}`; return {
      name: PARTS[p].name, icon: SIGN[p], has: () => rows[p].length > 0, start: () => { rows[p].push(blankRow(p)); }, clear: () => { rows[p].length = 0; }, draw: at => {
        const list = at.createDiv({ cls: 'wb-day-rows', attr: { 'data-part': p } }), put = () => { list.empty(); rows[p].forEach((r, n) => this.row(list, r, () => { rows[p].splice(n, 1); put(); this.changed(); })); }; put();
        const b = at.createEl('button', { cls: 'wb-another', attr: { 'aria-label': `Add ${a}` } }); setIcon(b.createSpan(), 'plus'); b.createSpan({ text: 'Another' }); b.onclick = () => { rows[p].push(blankRow(p)); put(); this.changed(); list.lastElementChild?.querySelector('input')?.focus(); };
      } }; };
    new Details(f, [{ name: 'What happened', all: ORDER.map(part) }, { name: 'Its note', all: this.path ? [] : [{ name: 'Name of the note', icon: 'file-text', has: () => !!this.name, clear: () => { this.name = ''; }, draw: at => { const i = at.createEl('input', { type: 'text', cls: 'wb-wide', value: this.name, placeholder: this.date.name, attr: { 'aria-label': 'Name of the note' } }); i.oninput = () => { this.name = i.value; this.changed(); }; } }] }], () => this.changed());
    if (this.seek) { this.seek = false; const p = this.at.part, own = p ? f.querySelector(`.wb-day-rows[data-part="${p}"]`)?.lastElementChild : this.at.line != null ? [...f.querySelectorAll<HTMLElement>('.wb-day-row')].find(r => r.dataset.line === this.at.line) : undefined; /* Obsidian goes to the first box itself when a card opens. */ window.setTimeout(() => { if (own) { own.querySelector('input')?.focus(); own.scrollIntoView({ block: 'nearest' }); } else f.querySelector('textarea')?.focus(); }); }
  }
  private row(at: HTMLElement, r: Row, gone: () => void): void {
    const { index, on } = this.state, d = at.createDiv({ cls: `wb-day-row is-${r.part}`, attr: { 'data-line': r.line } }), set = () => this.changed(), draw = () => {
      d.empty(); const pick = (o: [string, string][], v: string, name: string, to: (v: string) => void) => { const s = d.createEl('select', { cls: 'dropdown', attr: { 'aria-label': name } }); for (const [k, t] of o) s.createEl('option', { value: k, text: t }); s.value = v; s.onchange = () => { to(s.value); draw(); set(); }; };
      const place = (hint: string) => { if (on.world || r.place) noteBox(d, r.place, hint, () => this.lands, v => { r.place = v; set(); }); };
      if (r.raw) { const i = d.createEl('input', { type: 'text', cls: 'wb-wide', value: r.text, attr: { 'aria-label': 'A line that can’t be read' } }); i.oninput = () => { r.text = i.value; set(); }; d.createSpan({ cls: 'wb-bad wb-small', text: 'Can’t be read' }); }
      else if (r.part === 'events') { const i = d.createEl('input', { type: 'text', cls: 'wb-wide', value: r.text, placeholder: 'What happened, in a few words', attr: { 'aria-label': 'What happened' } }); i.oninput = () => { r.text = i.value; set(); }; place('Where, if anywhere'); }
      else if (r.part === 'span') {
        const says = () => [...new Set([...(r.who ? saysOf(r.who, index) : Object.keys(SAYS) as Says[]), ...(r.line ? [r.does as Says] : [])])]; if (!says().includes(r.does as Says)) r.does = says()[0]!;
        noteBox(d, r.who, 'Who or what', () => this.notes, v => { const was = says().join(); r.who = v; if (says().join() !== was) { if (!says().includes(r.does as Says)) r.does = says()[0]!; const s = d.querySelector('select')!; s.empty(); for (const k of says()) s.createEl('option', { value: k, text: SAYS[k].say }); s.value = r.does; s.dispatchEvent(new CustomEvent('wb-says')); } set(); });
        pick(says().map(k => [k, SAYS[k].say]), r.does, 'What happens', v => { r.does = v as Says; if (!('at' in SAYS[r.does])) r.place = ''; }); d.querySelector('select')!.addEventListener('wb-says', () => where.toggle('at' in SAYS[r.does as Says]));
        place(r.does === 'moves' ? 'Where to' : 'Where, if known'); const where = d.lastElementChild as HTMLElement; if (where.hasClass('wb-box')) where.toggle('at' in SAYS[r.does as Says]);
      } else {
        noteBox(d, r.who, 'Who or what', () => this.notes, v => { r.who = v; set(); }); pick([['leaves', 'leaves'], ['arrives', 'arrives at'], ['with', 'is with']], r.does, 'What happens', v => { r.does = v as Goes; if (r.does === 'with') r.place = ''; });
        if (r.does !== 'with') { noteBox(d, r.place, 'Where', () => this.lands, v => { r.place = v; set(); }); pick(Object.entries(WAYS), r.way, 'How', v => { r.way = v as Way; }); }
        noteBox(d, r.by, r.does === 'with' ? 'Whom' : 'With whom, if anyone', () => this.notes, v => { r.by = v; set(); });
      }
      const x = d.createEl('button', { cls: 'clickable-icon', attr: { 'aria-label': 'Take it out' } }); setIcon(x, 'x'); x.onclick = gone;
    }; draw();
  }
  /** What there is to save. A new line that was left empty isn't. */
  private get plan(): Plan { const rows = {} as Plan['rows']; for (const p of ORDER) rows[p] = this.now.rows[p].filter(r => r.line || r.text.trim() || r.who || r.place || r.by); return { story: this.now.story, rows }; }
  protected check() {
    if (!this.form) return { can: false }; const { index } = this.state, n = this.date.number, p = this.plan, name = this.name.trim().normalize('NFC'), all = ORDER.flatMap(k => p.rows[k]);
    const changed = p.story.trim() !== this.was.story.trim() || ORDER.some(k => p.rows[k].map(r => lineOf(r, n, index)).join('\n') !== this.was.rows[k].map(r => r.line).join('\n')), own = all.some(r => r.line && !same(r, rowOf(r.line, r.part, n, index))) || ORDER.some(k => p.rows[k].filter(r => r.line).length !== this.was.rows[k].length) || !this.kept;
    // What was changed in one day can't go along to another.
    this.days?.toggleClass('is-off', own); this.days?.toggleAttribute('inert', own);
    const why = this.date.problem ?? (!this.path && name ? wrongName(name, index) : undefined) ?? all.map(r => wrongRow(r, n, index)).find(Boolean); return { can: !why && (changed || !this.path), why };
  }
  protected save(): Promise<void> { return this.keep(this.date, this.was, this.plan, this.name.trim().normalize('NFC') || this.date.name); }
}
/** Puts something that is told of on one day in another. */
export class MoveCard extends Card {
  private to: WorldDate; constructor(app: App, private state: State, says: string, private from: WorldDate, private keep: (d: WorldDate) => Promise<void>) { super(app, says, 'Move'); this.to = from; }
  protected fill(): void { const top = this.body.createEl('h3', { cls: 'wb-accent', text: this.to.title }); dayPicker(this.body.createDiv(), this.to, noted(this.state), d => { this.to = d; top.setText(d.title); this.changed(); }); }
  protected check() { const why = this.to.problem; return { can: !why && this.to.number !== this.from.number, why }; }
  protected save(): Promise<void> { return this.keep(this.to); }
}

/** A handle to drag a row of a list to another place in it, or to move it with the arrow keys. `first` is the highest it can go. `move` draws the list again. */
export function sortable(row: HTMLElement, name: string, first: number, move: (from: number, to: number) => void): void {
  const grip = row.createEl('button', { cls: 'clickable-icon wb-grip', attr: { 'aria-label': `Move ${name}` } }), list = row.parentElement!, rows = () => [...list.children] as HTMLElement[]; setIcon(grip, 'grip-vertical');
  grip.onkeydown = e => { const by = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0, from = rows().indexOf(row), to = from + by; if (!by) return; e.preventDefault(); if (to < first || to >= rows().length) return; move(from, to); rows()[to]?.querySelector<HTMLElement>('.wb-grip')?.focus(); };
  grip.onpointerdown = e => {
    if (e.button) return; e.preventDefault(); const w = row.ownerDocument.defaultView!, from = rows().indexOf(row); let y = e.clientY, frame = 0; row.addClass('is-held');
    // The others make way as it goes, and the list scrolls at its ends.
    const step = () => {
      const box = list.getBoundingClientRect(), over = y < box.top + 32 ? y - box.top - 32 : y > box.bottom - 32 ? y - box.bottom + 32 : 0; if (over) list.scrollTop += Math.max(-12, Math.min(12, over / 3));
      const before = rows().slice(first).find(r => r !== row && y < r.offsetTop - list.offsetTop - list.scrollTop + box.top + r.offsetHeight / 2) ?? null; if (row.nextElementSibling !== before) list.insertBefore(row, before); frame = w.requestAnimationFrame(step);
    };
    const go = (m: PointerEvent) => { y = m.clientY; }, end = () => { w.cancelAnimationFrame(frame); w.removeEventListener('pointermove', go); w.removeEventListener('pointerup', end); w.removeEventListener('pointercancel', end); row.removeClass('is-held'); const to = rows().indexOf(row); if (row.isConnected && to !== from) { const at = list.scrollTop; move(from, to); list.scrollTop = at; } };
    w.addEventListener('pointermove', go); w.addEventListener('pointerup', end); w.addEventListener('pointercancel', end); frame = w.requestAnimationFrame(step);
  };
}
