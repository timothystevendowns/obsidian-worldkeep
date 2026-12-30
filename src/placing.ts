// The card that makes or changes a place, and how what it says is saved.
import type { App } from 'obsidian';
import { Detail, Details } from './details';
import { chipBox } from './shown';
import { Card, offers, pick, spanPickers, storyBox } from './forms';
import type { State, World } from './world';
import { centres, folderOf, girth, moving, pathFor } from './world/atlas';
import { TradeEditor, counted, rolled } from './trading';
import { copy } from './panes';
import { Change, apply, current, folder } from './world/edits';
import { Town, listPage, listed, sizeOf } from './world/towns';
import { Counts, Made, TRADES, Trade, blank, written } from './world/trade';
import { Choice, choices, matches } from './world/entry';
import { Index, Problem, last } from './world/index';
import { typeOf } from './world/globe';
import { Facts, isEvent, redated, wrong } from './world/place';
import { PINS, read, sorts, write, wrong as wrongName } from './world/pins';
import { MapField } from './mapping';
import { MOON, WORLD, isWide } from './world/kinds';
import { monthOf, moonsOf, usual } from './world/moons';

const title = (s: string): string => s.replace(/(^|\s)\S/g, c => c.toUpperCase());
/** A box to choose a place in, or to leave empty. */
export function placeBox(at: HTMLElement, index: Index, name: string, hint: string, value: string | undefined, fits: (p: string) => boolean, set: (p?: string) => void, from = index.places, home?: string): void {
  const hold = at.createDiv({ cls: 'wb-box' }), i = hold.createEl('input', { type: 'text', cls: 'wb-wide', value: value ?? home ? last((value ?? home)!) : '', placeholder: hint, attr: { 'aria-label': name } }); let now = value ?? home;
  const all = from.filter(fits).map((p): Choice => ({ name: last(p), detail: index.around(p).map(last).join(', '), link: p, key: last(p).toLowerCase() }));
  offers(i, () => { const q = i.value.trim(); return !q || now && last(now) === q ? [] : matches(q, all); }, c => { now = c.link; i.value = c.name; set(now); });
  i.addEventListener('change', () => { if (!i.value.trim()) { now = home; i.value = home ? last(home) : ''; set(home); } else window.setTimeout(() => { i.value = now ? last(now) : ''; }, 200); });
}

/** Changing a place, or making one. A new one has no path yet. */
export class PlaceCard extends Card {
  private now: Facts; private words = ''; private all!: Details; private rolls = false; private naming!: HTMLInputElement; private trades!: HTMLElement; private made = new Map<Trade, Made>(); private many = new Map<Trade, Counts>(); private link = true; private drawn!: HTMLElement; private part!: HTMLElement;
  /** `round` is for making a world or a moon, and nothing else. */
  constructor(app: App, private state: State, private was: Facts, private keep: (now: Facts, words: string, made?: Trading) => Promise<void>, private round = false) { super(app, was.path ? `Edit ${was.name}` : round ? 'New World' : 'New Place', 'Save'); this.now = { ...was }; if (!was.path && was.kind !== WORLD) this.now.within ??= state.index.world; }
  /** Another world than the main one. It has a size and a shape even without a map. */
  private get apart(): boolean { return this.world && !this.main; }
  private field!: MapField;
  private get world(): boolean { return this.now.kind === WORLD; }
  private get moon(): boolean { return this.now.kind === MOON; }
  /** Whether it is the world that the others lie in, or will be once it is made. */
  private get main(): boolean { const { world } = this.state.index; return this.world && (!world || world === this.was.path); }
  protected fill(): void {
    this.field = new MapField(this.app, this.state.index.files, { label: 'Its own map', hint: 'Or a picture in your vault', name: () => this.now.name.trim(), file: () => this.now.map, wide: () => this.world || this.moon || !!this.now.globe, set: (f, wide) => { const d = this.now; if (!this.moon && wide != null && (!d.map || !this.was.map)) d.globe = wide && this.world; d.map = f; d.km ??= this.world ? this.state.setup.km : 10; this.map(); this.changed(); } });
    const d = this.now, { index, on } = this.state, own = this.was.path, change = () => this.changed(), list = this.body.createDiv({ cls: 'wb-list wb-block' }), first = list.createDiv({ cls: 'wb-character' }); this.drawn = first.createDiv({ cls: 'wb-own-map' });
    const beside = first.createDiv(), n = this.naming = beside.createEl('input', { type: 'text', cls: 'wb-wide wb-named', value: d.name, placeholder: 'Name', attr: { 'aria-label': 'Name' } }); n.oninput = () => { d.name = n.value; if (this.trade) this.making.name = n.value; change(); };
    const what = beside.createDiv({ cls: 'wb-what' }); pick(what, 'It is a', this.round ? [[WORLD, 'World'], [MOON, 'Moon']] : [...(sorts().includes(this.was.kind) ? [] : [[this.was.kind, title(this.was.kind) || 'Not set'] as [string, string]]), ...sorts().map(k => [k, title(k)] as [string, string])], d.kind, v => { d.kind = v; this.shape(); change(); });
    this.part = what.createDiv({ cls: 'wb-pick' }); this.part.createSpan({ text: 'Part of' }); const moves = beside.createDiv({ cls: 'wb-soft wb-small', text: 'Its note moves into that place’s folder, with everything that lies in it.' }); moves.hide();
    placeBox(this.part, index, 'Part of', 'A bigger place, if there is one', d.within, p => p !== own && !index.around(p).includes(own), p => { d.within = p ?? index.world; moves.toggle(!!own && d.within !== this.was.within); this.sized(); change(); }, undefined, own === index.world ? undefined : index.world);
    // What was rolled for a shop is changed on its page.
    if (!own || !index.has(own) || !TRADES.some(t => t === this.was.kind)) storyBox(beside, own ? d.about ?? '' : '', 6, index, choices(index), 'What it is like. Type [[ to link anything in your vault.', v => { if (own) d.about = v; else this.words = v; change(); });
    const notes = choices(index), links = (k: 'factions' | 'campaigns', name: string, icon: string, hint: string, fits: (p: string) => boolean): Detail => { const near = notes.filter(c => fits(index.find(c.link) ?? '')), l = d[k] = [...d[k] ?? []]; return { name, icon, when: () => k === 'factions' ? on.factions : on.sessions, has: () => l.length > 0, clear: () => { l.length = 0; }, draw: at => chipBox(at, name, hint, l, change, q => matches(q, near), null) }; };
    const names = d.aliases = [...d.aliases ?? []];
    this.all = new Details(list, [
      { name: 'About it', all: [
        { name: 'Size and distance', icon: 'moon', fixed: true, when: () => this.moon, has: () => true, clear: () => {}, draw: at => orbitBox(at, this.state, this.was.path, d, true, change) },
        { name: 'Goes round', icon: 'orbit', fixed: this.round, when: () => this.world && centres(own || undefined, index).length > 0, has: () => !!d.orbits, start: () => { d.orbits ??= centres(own || undefined, index)[0]; }, clear: () => { d.orbits = d.far = undefined; }, draw: at => orbitBox(at, this.state, this.was.path, d, false, change) },
        { name: 'First and last day', icon: 'calendar-days', when: () => on.timeline && !isEvent(d), has: () => !!d.start || !!d.end, clear: () => { d.start = d.end = undefined; }, draw: at => spanPickers(at.createDiv({ cls: 'wb-sides' }), this.state, d, this.was, change) },
        { name: 'Also called', icon: 'tag', has: () => names.length > 0, clear: () => { names.length = 0; }, draw: at => chipBox(at, 'Also called', 'Another name', names, change) }] },
      { name: 'Connections', all: [links('factions', 'Factions', 'crown', 'A faction it belongs to', p => index.isFaction(p)), links('campaigns', 'Campaigns', 'book-open', 'A campaign it is part of', p => index.isCampaign(p))] },
      { name: 'Extras for its type', all: [{ name: 'Roll its details', icon: 'dices', wide: true, when: () => !!this.trade, has: () => !!this.trade && rolled(this.making), start: () => { this.rolls = true; this.hint(); }, clear: () => { this.rolls = false; if (this.trade) this.made.delete(this.trade); this.hint(); }, draw: at => { this.trades = at.createDiv({ cls: 'wb-trade' }); this.roll(); } }] },
    ], change); this.map(); this.shape(); if (!own) n.focus();
  }
  /** A new shop, tavern, farm or temple also has the controls of its trade here. */
  private get trade(): Trade | undefined { return this.was.path ? undefined : TRADES.find(t => t === this.now.kind); }
  private get size(): string | undefined { const at = this.now.within; return at ? sizeOf({ kind: typeOf(this.state.index.text(at)) } as Town) : undefined; }
  private get making(): Made { const t = this.trade!; let m = this.made.get(t); if (!m) this.made.set(t, m = { ...blank(t, this.size), name: this.now.name }); return m; }
  private sized(): void { const { size } = this; if (this.trade && size && !rolled(this.making)) { const m = blank(this.trade, size); this.made.set(this.trade, { ...m, name: this.now.name }); } if (this.trade) this.all.sync('Roll its details'); }
  private editor = new TradeEditor((c => ({ get index() { return c.state.index; }, get now() { return c.making; }, fresh: true, get place() { return c.now.within && last(c.now.within); }, get many() { const t = c.trade!; let m = c.many.get(t); if (!m) c.many.set(t, m = counted(c.making)); return m; }, edit: (f: (m: Made) => void, redraw: boolean) => { const m = copy(c.making); f(m); c.made.set(c.trade!, m); if (m.name !== c.now.name) { c.now.name = m.name; c.naming.value = m.name; } if (redraw) c.roll(); c.changed(); } }))(this));
  /** What it is changed, and with it what it can have. */
  private shape(): void { this.part.toggle(!this.world && !this.round); if (this.world) this.now.within = undefined; else this.now.within ??= this.state.index.world; if (this.apart && !(this.was.path && this.was.kind === WORLD)) { this.now.globe ??= true; this.now.km ??= this.state.setup.km; } if (this.trade) this.making.name = this.now.name; this.map(); this.hint(); this.all.sync('Size and distance', 'Goes round', 'Roll its details'); }
  private hint(): void { this.naming.placeholder = this.trade && this.rolls ? 'Name, or leave it blank to roll one' : 'Name'; }
  /** The controls that roll what a shop, tavern, farm or temple has. */
  private roll(): void {
    const list = this.body.querySelector('.wb-list'), top = list?.scrollTop ?? 0; this.trades.empty(); if (!this.trade) return; this.editor.draw(this.trades);
    if (this.now.within && this.now.within !== this.state.index.world) { const l = this.trades.createEl('label', { cls: 'wb-tick' }), k = l.createEl('input', { type: 'checkbox' }); k.checked = this.link; l.appendText(`Link to it from ${last(this.now.within)}`); k.onchange = () => { this.link = k.checked; }; } if (list) list.scrollTop = top;
  }
  private map(): void {
    const d = this.now, g = this.drawn; g.empty(); this.field.draw(g, this.moon ? 'Picture' : 'Its own map'); if (this.moon) { g.createDiv({ cls: 'wb-soft wb-small', text: 'It goes round the moon, so twice as wide as it is high is best.' }); return; }
    if (!this.field.has && !this.apart) return;
    const two = g.createDiv({ cls: 'wb-switch', attr: { role: 'group', 'aria-label': 'Shown as' } }), round = d.globe ?? (this.main && this.state.setup.shape === 'globe'); for (const [on, t] of [[false, 'Flat'], [true, 'Globe']] as const) { const b = two.createEl('button', { text: t, cls: on === round ? 'is-on' : '', attr: { 'aria-pressed': String(on === round) } }); b.onclick = () => { d.globe = on; this.map(); this.changed(); }; }
    const row = g.createDiv({ cls: 'wb-across' }); row.createSpan({ text: round ? 'All the way round' : 'From left to right' }); const km = row.createEl('input', { type: 'number', value: String(Math.round((d.km ?? 10) * 100) / 100), attr: { min: 0.01, step: 'any', 'aria-label': 'Width in kilometres' } }); row.createSpan({ text: 'km' }); km.oninput = () => { d.km = km.valueAsNumber; this.changed(); };
  }
  private faults(): string | undefined { const { state: { index, setup }, now: { far, orbits, km } } = this, size = this.world ? (km ?? 0) / Math.PI : this.now.size, r = girth(orbits, index, setup) / (2 * Math.PI); return !(size! > 0) ? 'A moon is wider than nothing.' : !(far! > r + size! / 2) ? `It would touch the world. Its distance is from the middle of the world, so make it more than ${Math.ceil(r + size! / 2).toLocaleString('en')} km.` : undefined; }
  protected check() {
    const print = (f: Facts) => JSON.stringify([f.name, f.kind, f.start?.number, f.end?.number, f.within, f.map, f.map && f.km, f.map && !!f.globe, f.kind === MOON && f.size, (f.kind === MOON || f.kind === WORLD) && [f.orbits, f.far], f.kind === WORLD && [f.km, f.globe], f.about?.trim(), f.aliases ?? [], f.factions ?? [], f.campaigns ?? []]), same = print(this.now) === print(this.was) && !this.words && !this.field.fresh, name = this.now.name.trim();
    const why = same || !name ? undefined : wrong(this.now, this.was, this.state.index, this.state.line?.page.end ?? Infinity) ?? (this.moon ? this.faults() : (this.field.has || this.apart) && !(this.now.km! > 0) ? 'Its map is wider than nothing.' : this.world && this.now.orbits ? this.faults() : undefined); if (this.trade) { const left = !this.now.within ? 'Choose what it is part of.' : why; return { can: !left && !!name, why: left }; } return { can: !same && !why && !!name, why };
  }
  protected async save(): Promise<void> {
    const { file, back } = await this.field.save(this.now.name.trim()); try { await this.keep({ ...this.now, map: file }, this.words, this.trade ? { made: this.making, link: this.link, words: this.words.trim() } : undefined); this.field.settled(); } catch (e) { await back(); throw e; }
  }
}

/** Which world something goes round, and how far away it is. A moon also says how big it is. */
export function orbitBox(at: HTMLElement, { index, setup }: State, path: string, d: { orbits?: string; size?: number; far?: number }, moon: boolean, change: () => void): void {
  const l = centres(path || undefined, index), draw = () => {
    at.empty(); if (moon ? l.length > 1 : true) { const row = at.createDiv({ cls: 'wb-across' }); const name = moon ? 'Goes round' : 'The world it goes round', s = pick(row, name, [...(moon ? [] : [['', 'Nothing'] as [string, string]]), ...l.map(p => [p, last(p)] as [string, string])], d.orbits ?? (moon ? index.world ?? '' : ''), v => { d.orbits = v || undefined; d.far = undefined; if (moon) d.size = undefined; draw(); change(); }); s.setAttr('aria-label', name); if (!moon) s.previousElementSibling?.remove(); }
    if (!moon && !d.orbits) return; const round = girth(d.orbits, index, setup), wide = round / Math.PI, u = usual(round, moonsOf(index, round, d.orbits ?? index.world, setup).filter(m => m.path !== path).length); if (moon) d.size ??= u.size; d.far ??= u.far;
    const box = (name: string, value: number, set: (n: number) => void) => { const row = at.createDiv({ cls: 'wb-across' }); row.createSpan({ cls: 'wb-way', text: name }); const i = row.createEl('input', { type: 'number', value: String(Math.round(value * 100) / 100), attr: { min: 0, step: 'any', 'aria-label': `${name}, in kilometres` } }); row.createSpan({ text: 'km' }); const about = row.createSpan({ cls: 'wb-soft wb-small' }); i.oninput = () => { set(i.valueAsNumber); say(); change(); }; return about; };
    const a = moon ? box('Size, from side to side', d.size!, n => { d.size = n; }) : undefined, b = box('Distance from the world', d.far, n => { d.far = n; }), say = () => { a?.setText(d.size! > 0 ? `${+(d.size! / wide).toPrecision(2)} times as wide as the world` : ''); b.setText(d.far! > 0 ? `Goes round in ${monthOf(d.far!, round)} days` : ''); }; say();
    if ((d.orbits ?? index.world) === index.world && setup.shape === 'flat') at.createDiv({ cls: 'wb-soft wb-small', text: `${index.world ? last(index.world) : 'Your world'} is flat, so what goes round it only shows in the calendar. Make it a globe to see it.` });
  }; draw();
}

/** What was rolled for a new shop, tavern, farm or temple, if anything was, whether the place it is in links to it, and what else was written about it. */
export interface Trading { made: Made; link: boolean; words: string }
/** Renames a note and moves it into another's folder, with all that lies in it. `under` is undefined if what it is part of stays as it is, and null for nothing. `like` says what it can be part of, and `top` where it goes when that is nothing. */
export async function relocate(world: World, settled: () => Promise<void>, path: string, name: string, under: string | null | undefined, like: (index: Index, p: string) => boolean, top?: (index: Index) => string): Promise<{ path: string; under?: string; told: string[]; back: () => Promise<void> }> {
  const { app } = world, moves: [string, string][] = [], made: string[] = [], told: string[] = [];
  const rename = async (from: string, to: string) => {
    const f = app.vault.getAbstractFileByPath(from), bare = (p: string) => last(p).replace(/\.md$/, ''); if (!f) throw new Problem(`${bare(from)} isn’t in the vault under that name any more.`);
    if (from.toLowerCase() !== to.toLowerCase() && app.vault.getAbstractFileByPath(to)) throw new Problem(`There is already something called “${bare(to)}” there.`);
    const up = to.slice(0, Math.max(0, to.lastIndexOf('/'))); if (up && !app.vault.getAbstractFileByPath(up)) { await folder(app, up); made.push(up); }
    await app.fileManager.renameFile(f, to); await settled();
  };
  const step = async (a: string, b: string) => { await rename(a, b); moves.push([a, b]); };
  const back = async () => {
    for (const [a, b] of moves.splice(0).reverse()) await rename(b, a);
    for (const p of made.splice(0)) { const f = app.vault.getFolderByPath(p); if (f && !f.children.length) await app.fileManager.trashFile(f); }
  };
  try {
    if (name !== last(path)) {
      // Obsidian changes the links to it. One with a folder of its own takes it along, and all that is in it.
      const folder = path.slice(0, Math.max(0, path.lastIndexOf('/'))), own = folderOf(path), housed = own !== path, beside = !housed && !!app.vault.getFolderByPath(path), sibling = (p: string) => [...p.split('/').slice(0, -1), name].join('/'), home = housed ? sibling(own) : folder;
      if ((housed ? own : path).toLowerCase() !== sibling(housed ? own : path).toLowerCase() && (housed || beside) && app.vault.getAbstractFileByPath(sibling(housed ? own : path))) throw new Problem(`There is already a folder called “${name}”.`);
      await step(`${path}.md`, `${sibling(path)}.md`); if (housed) await step(own, home); else if (beside) await step(path, sibling(path));
      path = home ? `${home}/${name}` : name; told.push(`is now called ${name}`);
    }
    let parent: string | undefined;
    if (under !== undefined) {
      const { index } = await world.state(), found = under && index.has(under) ? under : under ? index.find(last(under)) : undefined; parent = found && like(index, found) ? found : undefined; if (under && !parent) throw new Problem(`${last(under)} isn’t in the vault any more.`);
      const go = moving(path, parent, index, top?.(index)), first = go[0]; for (const [a, b] of go) await step(a, b);
      if (first) path = first[0] === path + '.md' ? first[1].slice(0, -3) : first[1] + path.slice(first[0].length); told.push(parent ? `is now part of ${last(parent)}` : 'is no longer part of another');
    }
    return { path, under: parent, told, back };
  } catch (e) { await back().catch(x => console.error('Worldkeep', x)); throw e; }
}
/** A land has its name written over it in place of a pin. One that is no longer wide, or now lies in another, gets a pin like any other. */
async function relabelled(world: World, path: string, kind: string): Promise<Change[]> {
  const before = await current(world.app, PINS); if (before == null) return []; const { index } = await world.state(), pins = read(before);
  // A moon is in the sky, not on a map.
  if (kind === MOON) { const left = pins.filter(p => p.place == null || index.find(p.place) !== path); return left.length === pins.length ? [] : [{ path: PINS, before, after: write(left) }]; }
  if (path.endsWith(' Ocean') || isWide(kind) && !index.around(path).length || !pins.some(p => p.as === 'land' && p.place != null && index.find(p.place) === path)) return [];
  return [{ path: PINS, before, after: write(pins.map(p => { if (p.as !== 'land' || p.place == null || index.find(p.place) !== path) return p; const { as: _, ...rest } = p; return rest; })) }];
}
/** Saves a place that was changed: its name, what it is part of, and then the notes. All of it is done, or none. */
export async function keepPlace(world: World, settled: () => Promise<void>, now: Facts, was: Facts): Promise<{ said: string; undo: () => Promise<string>; path: string }> {
  const { app } = world, name = now.name.trim().normalize('NFC'), { path, under, told, back } = await relocate(world, settled, was.path, name, now.within === was.within ? undefined : now.within ?? null, (i, p) => i.isPlace(p));
  try {
    if (now.within !== was.within) now = { ...now, within: under };
    const x = redated(now, was, path, name, (await world.state()).index); told.push(...x.told);
    if (now.kind !== was.kind || now.within !== was.within) x.changes.push(...await relabelled(world, path, now.kind));
    const undo = await apply(app, x.changes, `${was.name} is as it was.`);
    return { said: told.length ? `${was.name} ${told.length < 2 ? told.join('') : told.slice(0, -1).join(', ') + ' and ' + told[told.length - 1]}.` : `Saved ${name}.`, path, undo: async () => { const s = await undo(); await back(); return s; } };
  } catch (e) { await back().catch(x => console.error('Worldkeep', x)); throw e; }
}
/** Makes the note of a new place, in the folder of the one it is part of. */
export async function makePlace(world: World, now: Facts, words: string): Promise<{ said: string; undo: () => Promise<string>; path: string }> {
  const { index } = await world.state(), name = now.name.trim().normalize('NFC'), path = pathFor(name, now.kind, now.within, index), after = `---\ntype: ${now.kind}\n${now.kind === WORLD ? index.world ? '' : 'main world: true\n' : 'start:\nend:\n'}---\n${words.trim() ? words.trim() + '\n' : ''}`;
  if (index.has(path)) throw new Problem(`There is already a note called “${name}”.`);
  const none: Facts = { path, name, kind: now.kind, within: now.within }, changes = redated(now, none, path, name, index.with([{ path: path + '.md', after }])).changes.map(c => c.path === path + '.md' ? { ...c, before: undefined } : c);
  return { said: `Made ${name}.`, undo: await apply(world.app, changes, `${name} is gone again.`), path };
}
/** The same changes, with the page that lists the shops and taverns brought up to date if there is one. */
export function onList(index: Index, changes: Change[]): Change[] { const page = listPage(index.with(changes)); return page ? [...changes, { path: page.change.path, before: page.change.before, after: page.change.after! }] : changes; }
/** Makes a new shop, tavern, farm or temple from what was rolled. One that wasn't rolled is a place like any other, and can be rolled later. */
export async function makeTrade(world: World, now: Facts, { made, link, words }: Trading): Promise<{ said: string; undo: () => Promise<string>; path: string }> {
  const { index } = await world.state(), at = now.within, name = now.name.trim().normalize('NFC'), bad = wrongName(name, index); if (bad) throw new Problem(bad); if (!at || !index.has(at)) throw new Problem('Choose what it is part of.');
  const path = pathFor(name, now.kind, at, index); const bare = (props: string) => `---\n${props}---\n${words ? words + '\n' : ''}`, after = rolled(made) ? written({ ...made, name }, last(at), today(), words ? bare('type: ' + now.kind + '\n') : undefined) : bare(`type: ${now.kind}\nstart:\nend:\n`); if (index.has(path)) throw new Problem(`There is already a note called “${name}”.`); const own = path + '.md', none: Facts = { path, name, kind: now.kind, within: at };
  // Its days are put in what was just written, which is then all one new note.
  const dated = redated(now, none, path, name, index.with([{ path: own, after }])).changes, text = [...dated].reverse().find(c => c.path === own)?.after ?? after, changes: Change[] = [{ path: own, after: text }, ...dated.filter(c => c.path !== own)]; if (link && at !== index.world) changes.push({ path: at + '.md', before: index.text(at), after: listed(name, made.trade, index.text(at)) });
  return { said: `Saved ${name}.`, undo: await apply(world.app, onList(index, changes), `${name} is gone again.`), path };
}
export const today = (): string => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
export const freshPlace = (within?: string, kind = 'place'): Facts => ({ path: '', name: '', kind, within });
