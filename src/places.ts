// The Places tab: every place in a tree of what lies in what, a page for each, and shops, taverns, farms and temples rolled from the lists.
import { ButtonComponent, Component, Menu, WorkspaceLeaf, sanitizeHTMLToDom, setIcon } from 'obsidian';
import { Panes, Tool, copy, said } from './panes';
import { PlaceCard, freshPlace, keepPlace, makePlace, makeTrade, onList, today } from './placing';
import { dayList, story } from './shown';
import { TradeEditor, counted } from './trading';
import { branches } from './tree';
import type { State, World } from './world';
import { girth, goesRound, innerOf, mapsFor, outside, parentOf, tree } from './world/atlas';
import { apply } from './world/edits';
import { Index, Problem, body, last } from './world/index';
import { typeOf } from './world/globe';
import { svg } from './world/icons';
import { MOON, WORLD, typeNamed } from './world/kinds';
import { measures, monthOf, usual } from './world/moons';
import { fileName } from './world/note';
import { everywhere, wrong } from './world/pins';
import { facts } from './world/place';
import * as T from './world/trade';
import type { Counts, Made } from './world/trade';
import { Shop, Town, listPage, scan } from './world/towns';

export const PLACES_VIEW = 'worldkeep-places';
/** What is being changed: a place by its note's path. `was` is its note when the change began. */
export interface PlaceDraft { was: string; now: Made }
/** What outlives the tab: which places are folded open, and whatever isn't saved. */
export interface Desk { open: Set<string>; drafts: Map<string, PlaceDraft> }
const many = (n: number, one: string, more = one + 's'): string => `${said(n)} ${n === 1 ? one : more}`;

interface Spot { path: string; name: string; type: string }
const km = (n: number): string => Math.round(n).toLocaleString('en');
const upper = (t: string): string => t.replace(/^./, c => c.toUpperCase());
export class PlacesView extends Panes {
  protected get of() { return 'places' as const; }
  private at?: string; private index!: Index; private state!: State; private towns: Town[] = []; private shops: Shop[] = []; private all: Spot[] = []; private print = ''; private met = false; private counts = new Map<string, Counts>();
  constructor(leaf: WorkspaceLeaf, world: World, private desk: Desk, private settled: () => Promise<void>) { super(leaf, world); }
  getViewType(): string { return PLACES_VIEW; }
  getDisplayText(): string { return 'Places'; }
  getIcon(): string { return 'map-pinned'; }
  protected adds(free = false): Tool[] { return [{ icon: 'map-pin', name: 'New place', run: () => void (free ? this.add('') : this.add()) }]; }
  protected get mine(): string | undefined { return this.at; }
  protected turnToRow(at: string): void { this.choose(at); }
  protected forgot(path: string): void { this.desk.drafts.delete(path); this.counts.delete(path); }
  /** The place whose page is being changed. Otherwise it is shown as it reads. */
  private changing?: string; private drawn = new Component();
  /** The shop, tavern, farm or temple that is open. A temple that was never rolled is a place like any other. */
  private get shop(): Shop | undefined { const s = this.at ? this.shops.find(s => s.path === this.at) : undefined; return s && !(s.trade === 'temple' && s.what === 'Temple') ? s : undefined; }
  private get writing(): boolean { return !!this.shop && (this.desk.drafts.has(this.at!) || this.changing === this.at); }
  alter(): void { if (!this.shop) { void this.change(); return; } this.changing = this.changing === this.at ? undefined : this.at; this.show(); }
  protected tools(): Tool[] {
    const at = this.at, out: Tool[] = []; if (!at) return out; const { ways } = this.world, shop = this.shop;
    out.push(...this.usual(at, !shop ? () => this.alter() : this.desk.drafts.has(at) ? undefined : { icon: this.writing ? 'check' : 'pencil', name: this.writing ? 'Stop editing' : 'Edit', on: this.writing, run: () => this.alter() }));
    // It can go on the world's map, and on that of everything it lies in.
    const on = everywhere(this.state.pins, this.index).filter(p => p.path === at).map(p => p.on), left = mapsFor(at, this.index).filter(m => !on.includes(m)), called = (m?: string) => m ? last(m) : this.state.setup.name || 'The world';
    if (left.length) { const go = left.map(x => ({ icon: x ? 'map' : 'globe', name: called(x), run: () => ways.pin(at, x) })); out.push({ icon: 'map-pin-plus', name: on.length ? 'Add to another map' : 'Add to world', run: () => ways.pin(at, left[0]), ...(go.length > 1 || on.length ? { more: go } : {}) }); }
    if (at === this.index.world || innerOf(at, this.index)) out.push({ icon: 'map', name: 'Open its map', run: () => ways.map(at === this.index.world ? undefined : at) });
    if (shop) out.push({ icon: 'folder-tree', name: 'Its map, place and dates', run: () => void this.change() }); out.push({ icon: 'plus', name: 'New place in it', run: () => void this.add(at) });
    if (this.writing) out.push(this.deletion());
    return out;
  }
  async onOpen(): Promise<void> { this.addChild(this.drawn); await super.onOpen(); }
  onPaneMenu(menu: Menu, source: string): void { super.onPaneMenu(menu, source); menu.addItem(i => i.setSection('action').setTitle('Make the Shops and Taverns page').setIcon('list').onClick(() => this.listAll())); }
  protected take(state: State): boolean {
    const { index } = this.state = state; this.index = index; ({ towns: this.towns, shops: this.shops } = scan(index)); if (this.at && !index.isPlace(this.at)) { this.desk.drafts.delete(this.at); this.at = undefined; }
    if (index.world && !this.met) { this.met = true; this.desk.open.add(index.world); } this.all = index.places.map(path => ({ path, name: last(path), type: typeOf(index.text(path)) }));
    const now = JSON.stringify([this.all, index.places.map(p => parentOf(p, index)), this.shops.map(s => index.text(s.path)), this.at && index.text(this.at), state.pins, state.line?.page.days.length, this.standing(index.places)]), was = this.print; this.print = now; return now !== was;
  }
  protected typing(): boolean { return this.at != null && super.typing(); }

  private get whole(): { map: string } | undefined { const { map } = this.state.setup; return map ? { map } : undefined; }
  /** Where the shop that is open is. */
  private get town(): Town | undefined { const p = this.at && parentOf(this.at, this.index); return this.towns.find(t => t.path === p); }
  private saved(): Made { return T.read(last(this.at!), this.index.text(this.at!), this.shops.find(s => s.path === this.at)!.trade); }
  private get now(): Made { return this.desk.drafts.get(this.at!)?.now ?? this.saved(); }
  private get many(): Counts {
const had = this.counts.get(this.at!); if (had) return had; const c = counted(this.now); this.counts.set(this.at!, c); return c;
  }
  choose(at?: string): void {
    this.at = at; this.changing = undefined; this.message = undefined;
    if (at) for (const p of outside(at, this.index)) this.desk.open.add(p);
    this.page.scrollTop = 0; this.sides(); this.show(); this.list.querySelector('.is-on')?.scrollIntoView({ block: 'nearest' });
  }
  /** Opens a place from elsewhere, once the notes are read. */
  async seek(path: string): Promise<void> { for (let i = 0; i < 100 && !this.index; i++) await sleep(50); await this.read(); if (this.index.isPlace(path)) this.choose(path); }
  async add(within = this.at && !this.shop ? this.at : this.at ? parentOf(this.at, this.index) : undefined, kind = 'place'): Promise<void> {
    const state = await this.world.state(); new PlaceCard(this.app, state, freshPlace(within || undefined, kind), async (now, words, made) => { const x = made ? await makeTrade(this.world, now, made) : await makePlace(this.world, now, words); await this.read(); this.choose(x.path); this.message = { text: x.said, undo: x.undo }; this.footer(); }).open();
  }
  private async change(): Promise<void> {
    const at = this.at!; if (this.desk.drafts.has(at)) { this.message = { text: 'Save or discard your changes first.', bad: true }; this.footer(); return; }
    const state = await this.world.state(), was = facts(at, state.index), card = new PlaceCard(this.app, state, was, async now => {
      const x = await keepPlace(this.world, this.settled, now, was); this.at = x.path; await this.read(); this.choose(x.path); this.message = { text: x.said, undo: async () => { const t = await x.undo(); this.at = at; return t; } }; this.footer();
    }); if (at !== state.index.world) card.away = () => void this.remove(at); card.open();
  }
  /** Changes the place that is open. `redraw` is left out while typing, so the text box keeps its place. */
  private editor = new TradeEditor((v => ({ get index() { return v.index; }, get now() { return v.now; }, fresh: false, get place() { return v.town?.name; }, get many() { return v.many; }, edit: (f: (m: Made) => void, redraw: boolean) => v.edit(f, redraw) }))(this));
  private edit(change: (m: Made) => void, redraw = true): void {
    const at = this.at!, m = copy(this.now); change(m); if (at && JSON.stringify(m) === JSON.stringify(this.saved())) this.desk.drafts.delete(at); else this.desk.drafts.set(at, { was: this.desk.drafts.get(at)?.was ?? this.index.text(at), now: m });
    this.message = undefined; this.sides(); if (redraw) this.show(); else this.footer();
  }

  protected sides(): void {
    this.sieve.fill([{ key: 'type', name: 'Type', of: (x: Spot) => x.type ? [upper(x.type)] : [] }, ...this.byFaction<Spot>(), ...this.byCampaign<Spot>()], this.all);
    const top = this.list.scrollTop, { sieve, index, desk } = this, kids = tree(index), about = new Map(this.all.map(x => [x.path, x])), fits = new Set(sieve.on ? this.all.filter(x => sieve.fits(x, [x.name, x.type])).map(x => x.path) : []), seen = new Set(fits); for (const p of fits) for (const q of index.around(p)) seen.add(q);
    // A search shows the world only if it is what was looked for.
    if (sieve.on && index.world && !fits.has(index.world)) kids.set('', [...(kids.get('') ?? []).filter(p => p !== index.world), ...(kids.get(index.world) ?? [])]);
    this.list.empty();
    // What fits is shown with all that it lies in.
    branches(this.list, kids, desk.open, sieve.on ? seen : undefined, p => about.get(p)!.name, () => this.sides(), (p, b) => {
      const x = about.get(p)!, on = this.at === p, kind = typeNamed(x.type), sign = b.createSpan(); b.toggleClass('is-on', on); b.toggleClass('wb-soft', sieve.on && !fits.has(p)); b.setAttrs({ 'aria-current': String(on), 'data-note': p, title: upper(x.type || 'place') });
      if (kind?.icon === '') setIcon(sign, 'map'); else sign.append(sanitizeHTMLToDom(svg(kind?.icon ?? 'town'))); if (kind?.colour) sign.style.color = kind.colour;
      b.createDiv({ text: x.name.replace(/\u2028/g, ' ') }); if (desk.drafts.has(p)) b.createSpan({ cls: 'wb-dot-on', attr: { 'aria-label': 'Not saved yet' } }); b.onclick = () => this.choose(p);
    });
    if (!this.list.childElementCount) this.list.createDiv({ cls: 'wb-soft wb-none', text: this.all.length ? 'Nothing matches that.' : 'No places yet. Add one with the plus at the top right.' }); this.list.scrollTop = top;
  }

  private why(): string | undefined {
    const at = this.at!, m = this.now; return wrong(fileName(m.name) === m.name.trim() ? m.name : m.name || '/', this.index, last(at));
  }
  protected bar(): { text: string; bad?: boolean } | undefined { if (this.at == null || !this.desk.drafts.has(this.at)) return undefined; const w = this.why(); return { text: w ?? 'Not saved yet.' }; }
  protected buttons(f: HTMLElement): void {
    const at = this.at; if (at == null || !this.desk.drafts.has(at)) return;
    new ButtonComponent(f).setButtonText('Discard changes').onClick(() => { this.desk.drafts.delete(at); this.changing = undefined; this.counts.delete(at); this.message = undefined; this.sides(); this.show(); });
    new ButtonComponent(f).setButtonText('Save').setCta().setDisabled(!!this.why() || this.busy).onClick(() => void this.save());
  }

  protected draw(): void {
    this.removeChild(this.drawn); this.drawn = this.addChild(new Component()); const g = this.page; if (this.at == null) { g.createDiv({ cls: 'worldkeep-message', text: this.all.length ? 'Choose a place from the list, or add one with the plus at the top right.' : 'There are no places yet. Add one with the plus at the top right.' }); return; }
    if (!this.writing) { this.about(g, this.at); return; }
    this.editor.draw(g);
  }
  /** A place as it reads: what it lies in, its map, what its note says and what lies in it. */
  private about(g: HTMLElement, at: string): void {
    const { index } = this, link = (to: HTMLElement, p: string) => { const a = to.createEl('a', { text: last(p), href: '#' }); a.onclick = e => { e.preventDefault(); this.choose(p); }; }, type = typeOf(index.text(at)), f = facts(at, index), inner = at === index.world ? this.whole : innerOf(at, index);
    g.createEl('h2', { text: last(at) }); const line = g.createDiv({ cls: 'wb-soft' }); line.appendText(upper(type || 'place')); [...index.around(at)].reverse().forEach((p, i) => { line.appendText(i ? ', ' : ' in '); link(line, p); });
    if (this.state.on.timeline && (f.start || f.end)) g.createDiv({ cls: 'wb-soft', text: [f.start && `From ${f.start.title}`, f.end && `${f.start ? 'to' : 'Until'} ${f.end.title}`].filter(Boolean).join(' ') });
    if (type === MOON) { const m = measures(index.text(at)), round = girth(goesRound(at, index), index, this.state.setup), u = usual(round), size = m.size ?? u.size, far = m.far ?? u.far; g.createDiv({ cls: 'wb-soft', text: `${km(size)} km wide, ${km(far)} km away. It goes round in ${monthOf(far, round)} days.` }); }
    const of = goesRound(at, index); if (of && (type === WORLD || of !== index.world)) { const l = g.createDiv({ cls: 'wb-soft' }); l.appendText('It goes round '); link(l, of); l.appendText('.'); }
    this.partOf(g, at);
    if (inner) { const file = this.app.vault.getFileByPath(inner.map); if (file) { const b = g.createEl('button', { cls: 'wb-map-open', attr: { 'aria-label': `Open the map of ${last(at)}` } }); b.createEl('img', { cls: 'wb-map-small', attr: { src: this.app.vault.getResourcePath(file), alt: '' } }); b.onclick = () => this.world.ways.map(at === index.world ? undefined : at); } }
    const text = body(index.text(at)); if (text) story(this.app, g, text, at, this.drawn); else g.createEl('p', { cls: 'wb-soft', text: 'Nothing is written about it yet.' });
    const inside = tree(index).get(at) ?? []; if (inside.length) { g.createEl('h3', { text: 'What lies in it' }); const l = g.createDiv({ cls: 'wb-inside' }); for (const p of inside) { const r = l.createDiv(); link(r, p); r.createSpan({ cls: 'wb-soft wb-small', text: ' ' + upper(typeOf(index.text(p)) || 'place') }); } }
    const { line: days } = this.state, who = days?.page.ents.findIndex(e => e.k === 'Places' && e.n === last(at)) ?? -1; if (who >= 0) dayList(g, days!.page.days.filter(d => d.e.includes(who)), last(at), day => this.world.ways.timeline('Places', last(at), day));
  }

  private listAll(): void { void this.run(async () => { const l = listPage((await this.world.state()).index, true)!; return { text: `The Shops and Taverns page lists ${many(l.count, 'place')}. Publish that page to put it on the website.`, undo: await apply(this.app, [l.change], 'The page is as it was.') }; }); }

  private save(): Promise<void> {
    const at = this.at!, d = this.desk.drafts.get(at)!;
    return this.run(async () => {
      const { app } = this, m = { ...d.now, name: d.now.name.trim().normalize('NFC') }; let { index } = await this.world.state(), moved = false; const bad = wrong(m.name, index, last(at)); if (bad) throw new Problem(bad);
      if (index.text(at) !== d.was) throw new Problem('This place’s note was changed since you began. Discard your changes to see it.');
      const path = `${at.slice(0, at.lastIndexOf('/'))}/${m.name}`, move = async (a: string, b: string) => { const f = app.vault.getFileByPath(a + '.md'); if (!f) throw new Problem(`${last(a)} is gone.`); await app.fileManager.renameFile(f, b + '.md'); await this.settled(); };
      try {
        if (path !== at) { await move(at, path); moved = true; ({ index } = await this.world.state()); }
        const old = index.text(path), undo = await apply(app, onList(index, [{ path: path + '.md', before: old, after: T.written(m, this.town?.name ?? last(path.slice(0, path.lastIndexOf('/'))), today(), old) }]), `${last(at)} is as it was.`); this.desk.drafts.delete(at); this.counts.delete(at); this.at = path;
        return { text: `Saved ${m.name}.`, undo: async () => { const t = await undo(); if (moved) await move(path, at); this.at = at; return t; } };
      } catch (e) { if (moved) await move(path, at).catch(() => {}); throw e; }
    });
  }
}
