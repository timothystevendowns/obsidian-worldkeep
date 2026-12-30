// The Items and Lore tabs: a page for each thing, and the cards that make and change them.
import { App, ButtonComponent, Component, WorkspaceLeaf, setIcon } from 'obsidian';
import { FRESH, ended } from './characters';
import { Card, dayPicker, latest, noted, spanPickers, storyBox } from './forms';
import { Panes, Tool, copy } from './panes';
import { placeBox, relocate } from './placing';
import { Detail, Details } from './details';
import { chipBox, chipField, dayList, story } from './shown';
import { choosePictures, hueLine, huesOf, tokenRow } from './tokens';
import type { State, World } from './world';
import { isWords, label } from './world/characters';
import { folderOf, hall } from './world/atlas';
import { within } from './world/belong';
import { WorldDate } from './world/calendar';
import { apply, folder } from './world/edits';
import { Choice, choices, matches } from './world/entry';
import { factionTypes } from './world/factions';
import { Problem, last, property } from './world/index';
import { quote } from './world/note';
import { setting } from './world/place';
import { WAYS, Way, words as inWords } from './world/movement';
import { wrong as wrongName } from './world/pins';
import { Belongs, Going, Move, SORTS, Sort, Thing, going, home, moves, nothing, pictureHome, pictureName, rewritten, thing, things, unmoved, wrongMove } from './world/things';

export const ITEMS_VIEW = 'worldkeep-items', LORE_VIEW = 'worldkeep-lore';
export interface Beyond { follow(name: string): void; timeline(kind: string, name: string, day?: number): void; settled(): Promise<void> }
const SAYS: Record<Sort, { icon: string; add: string; title: string; kind: string; about: string; none: string }> = {
  items: { icon: 'little-chest', add: 'New item', title: 'Item', kind: 'Sword, amulet, ship…', about: 'What it is. Type [[ to link anything in your vault.', none: 'There are no items yet. A note shows up here once its properties say “type: item”, wherever you keep it.' },
  factions: { icon: 'crown', add: 'New faction', title: 'Faction', kind: '', about: 'What it is and what it wants. Type [[ to link anything in your vault.', none: 'There are no factions yet. A note shows up here once its properties say “type: faction”, wherever you keep it.' },
  lore: { icon: 'open-book', add: 'New lore', title: 'Lore', kind: 'History, magic, custom…', about: 'What is told of it. Type [[ to link anything in your vault.', none: 'There is no lore yet. A note shows up here once its properties say “type: lore”, wherever you keep it.' },
};
const NAMES: Record<Belongs, { name: string; hint: string; first: string }> = { owners: { name: 'Carried by', hint: 'Who has it', first: 'Character' }, places: { name: 'Places', hint: 'Where it is found', first: 'Place' }, campaigns: { name: 'Campaigns', hint: 'A campaign it is part of', first: 'Campaign' }, factions: { name: 'Factions', hint: 'A faction it belongs to', first: 'Faction' } };
/** What is asked, with what is turned on. */
const asked = (sort: Sort, { on }: State): Belongs[] => [...(sort === 'items' && on.characters ? ['owners' as const] : []), ...(on.world ? ['places' as const] : []), ...(on.factions && sort !== 'factions' ? ['factions' as const] : []), ...(on.sessions ? ['campaigns' as const] : [])];

const day1 = (n: number): string => WorldDate.of(n).title;

export abstract class ThingsView extends Panes {
  protected abstract readonly sort: Sort;
  protected get of(): Sort { return this.sort; }
  private gone: Move[] = [];
  protected all: Thing[] = []; protected state!: State; protected at?: string; private print = ''; private drawn = new Component();
  constructor(leaf: WorkspaceLeaf, world: World, private go: Beyond) { super(leaf, world); }
  protected adds(free = false): Tool[] { return [{ icon: SAYS[this.sort].icon, name: SAYS[this.sort].add, run: () => void (free ? this.add('') : this.add()) }]; }
  protected get mine(): string | undefined { return this.now?.path; }
  protected turnToRow(at: string): void { this.choose(at); }
  protected tools(): Tool[] { const t = this.now; return [...(t ? this.usual(t.path, () => void this.edit(t), t.places) : []), ...(t && this.moving ? [...(this.state.line?.moves.some(m => m.whom === t.path) ? [{ icon: 'footprints', name: 'Follow on the map', run: () => this.go.follow(t.name) }] : []), { icon: 'route', name: 'Move it', run: () => void this.move(t) }] : [])]; }
  /** Things only move where there are days and places. */
  private get moving(): boolean { return this.sort === 'items' && this.state.on.timeline && this.state.on.world; }
  async onOpen(): Promise<void> { this.addChild(this.drawn); await super.onOpen(); }
  protected take(state: State): boolean {
    const was = this.print; this.state = state; this.all = things(this.sort, state.index).sort((a, b) => a.name.localeCompare(b.name));
    if (this.at && !this.now) this.at = undefined; this.gone = this.sort === 'items' && this.at ? moves(this.at, state.index) : []; this.print = JSON.stringify([this.all, state.line?.page.days.length, this.gone, this.standing(this.all.map(t => t.path)), [...state.line?.held ?? []]]); return was !== this.print;
  }
  private get now(): Thing | undefined { return this.all.find(t => t.path === this.at); }
  choose(at?: string): void { this.at = at; this.gone = this.sort === 'items' && at && this.state ? moves(at, this.state.index) : []; this.message = undefined; this.page.scrollTop = 0; this.sides(); this.show(); this.list.querySelector('.is-on')?.scrollIntoView({ block: 'nearest' }); }

  protected sides(): void {
    const upper = (k: string) => k && k[0]!.toUpperCase() + k.slice(1), { index, line, on: has } = this.state;
    // Whoever has it now counts, and otherwise those its note names.
    const by = (t: Thing) => { const h = line?.held.get(t.path); return h ? [last(h)] : t.owners.map(label); };
    this.sieve.fill([...this.byCampaign<Thing>(t => [...new Set([...this.campaigns(t.path), ...t.campaigns.filter(isWords).map(label)])]), { key: 'type', name: 'Type', of: t => t.kind ? [upper(t.kind.toLowerCase())] : [] }, ...(this.sort === 'factions' ? [{ key: 'within', name: 'Part of', of: (t: Thing) => index.around(t.path).map(last) }] : this.byFaction<Thing>(t => [...new Set([...this.factions(t.path), ...t.factions.filter(isWords).map(label)])])),
      ...(this.sort === 'items' && has.characters ? [{ key: 'owner', name: 'Belongs to', of: by, more: [['-', 'Nobody', (t: Thing) => !by(t).length]] as [string, string, (t: Thing) => boolean][] }] : []), ...(this.sort === 'items' ? this.byPlace<Thing>() : has.world ? [{ key: 'place', name: 'Place', of: (t: Thing) => t.places.flatMap(v => { const p = isWords(v) ? undefined : index.find(v); return p ? within(p, index) : [label(v)]; }) }] : [])], this.all);
    const top = this.list.scrollTop; this.list.empty();
    this.rows();
    if (!this.list.childElementCount) this.list.createDiv({ cls: 'wb-soft wb-none', text: this.all.length ? 'Nothing matches that.' : 'Nothing yet.' }); this.list.scrollTop = top;
  }
  protected rows(): void {
    const use = asked(this.sort, this.state);
    for (const t of this.all) {
      if (!this.sieve.fits(t, [t.name, t.kind, ...t.aliases, ...use.flatMap(f => t[f].map(label))])) continue;
      const on = t.path === this.at, b = this.list.createEl('button', { cls: 'wb-side-row' + (on ? ' is-on' : ''), attr: { 'aria-current': String(on), 'data-note': t.path } }); if (this.sort === 'items') { const dot = b.createSpan({ cls: 'wb-hue is-gem' }); if (t.colour) dot.style.background = `linear-gradient(135deg, ${t.colour} 15%, ${t.second ?? t.colour} 85%)`; } b.createSpan({ text: t.name }); if (t.kind) b.createSpan({ cls: 'wb-soft wb-end', text: t.kind }); b.onclick = () => this.choose(t.path);
    }
  }
  /** What else the page tells, after the note. */
  protected more(_g: HTMLElement, _at: string): void {}

  private picture(name: string | undefined, path: string): string | undefined { const f = name ? this.app.metadataCache.getFirstLinkpathDest(name, path + '.md') : null; return f ? this.app.vault.getResourcePath(f) : undefined; }
  protected draw(): void {
    this.removeChild(this.drawn); this.drawn = this.addChild(new Component()); const g = this.page, t = this.now, { index, line, on: has } = this.state, say = SAYS[this.sort];
    if (!t) {
      const m = g.createDiv({ cls: 'worldkeep-message' }); if (this.all.length) { m.setText('Choose something from the list, or add to it with the button at the top right.'); return; }
      m.createDiv({ text: say.none }); new ButtonComponent(m.createDiv({ cls: 'wb-across wb-middle' })).setButtonText(say.add).setCta().onClick(() => void this.add()); return;
    }
    const kind = SORTS[this.sort].name, head = g.createDiv({ cls: 'wb-across' }); head.createEl('h2', { text: t.name });
    const who = line?.page.ents.findIndex(e => e.k === kind && e.n === t.name) ?? -1, days = who < 0 ? [] : line!.page.days.filter(d => d.e.includes(who));
    const src = this.picture(t.picture, t.path); if (src) g.createEl('img', { cls: 'wb-thing', attr: { src, alt: '' } });
    const facts = g.createDiv({ cls: 'wb-facts' }), fact = (name: string) => { const r = facts.createDiv({ cls: 'wb-fact' }); r.createSpan({ cls: 'wb-soft', text: name }); return r.createSpan(); };
    if (t.kind) fact(this.sort === 'factions' ? 'Type' : 'Kind').setText(this.sort === 'factions' ? t.kind.replace(/^./, c => c.toUpperCase()) : t.kind); if (t.within) { const at = fact('Part of'); [...index.around(t.path)].reverse().forEach((p, i) => { if (i) at.appendText(', '); at.createEl('a', { text: last(p), attr: { 'data-href': p } }); }); } if (has.timeline && (t.start != null || t.end != null)) fact('Lasted').setText([t.start != null && `From ${day1(t.start)}`, t.end != null && `${t.start != null ? 'to' : 'Until'} ${day1(t.end)}`].filter(Boolean).join(' ')); if (t.aliases.length) fact('Also called').setText(t.aliases.join(', '));
    for (const f of asked(this.sort, this.state)) if (t[f].length) { const at = fact(NAMES[f].name); t[f].forEach((v, i) => { if (i) at.appendText(', '); const to = v.startsWith('\n') ? undefined : index.find(v); if (to) at.createEl('a', { text: label(v), attr: { 'data-href': to } }); else at.appendText(label(v)); }); }
    if (this.moving) {
      const at = line?.moves.filter(m => m.whom === t.path && m.place).pop(), by = line?.held.get(t.path), link = (p: string, to: HTMLElement) => to.createEl('a', { text: last(p), attr: { 'data-href': p } });
      if (at || by) { const f = fact('Last known'); if (by) { f.appendText('With '); link(by, f); if (at) f.appendText(at.leaves ? ', on the way from ' : ', at '); } else f.appendText(at!.leaves ? 'On the way from ' : 'At '); if (at) link(at.place, f); }
    }
    if (t.text) story(this.app, g, t.text, t.path, this.drawn); else if (!src) g.createDiv({ cls: 'wb-soft', text: 'Nothing is written about it yet.' });
    this.more(g, t.path);
    if (this.sort === 'items') { g.createEl('h3', { text: 'Tokens' }); tokenRow(this.app, g, t.tokens, () => ({ beast: t.name, meta: '', hues: [t.colour, t.second], gold: true }), (tokens, hues) => void this.run(async () => { const undo = await this.keep(t, { ...copy(t), tokens, ...(hues ? { colour: hues[0], second: hues[1] } : {}) }); return { text: `The ${hues ? 'token and colours' : 'tokens'} of ${t.name} are saved.`, undo }; })); }
    if (this.moving && this.gone.length) {
      g.createEl('h3', { text: 'Movement' }); const rows = g.createEl('table', { cls: 'wb-awards' }).createEl('tbody');
      for (const m of this.gone) {
        const r = rows.createEl('tr'), a = r.createEl('td').createEl('a', { text: day1(m.day) }); a.onclick = () => this.go.timeline(kind, t.name, m.day); r.createEl('td', { text: inWords([m.step]).join(' ').replace(/^\[\[[^\]]+\]\] /, '').replace(/\[\[([^\]]+)\]\]/g, (_, l: string) => label(l)).replace(/^./, c => c.toUpperCase()) });
        const x = r.createEl('td').createEl('button', { cls: 'clickable-icon', attr: { 'aria-label': 'Take this move out' } }); setIcon(x, 'x'); x.onclick = () => void this.run(async () => ({ text: `${t.name} no longer moves on ${day1(m.day)}.`, undo: await apply(this.app, [unmoved(m, (await this.world.state()).index)], 'The move is back.') }));
      }
    }
    dayList(g, days, t.name, day => this.go.timeline(kind, t.name, day));
  }

  /** Saves something, new or changed: its picture, its name, then the note. Gives a way to undo all of it. */
  private async keep(was: Thing, now: Thing, file?: File): Promise<() => Promise<string>> {
    const { vault, fileManager } = this.app, name = now.name.trim().normalize('NFC'), back: (() => Promise<unknown>)[] = [], undoAll = async () => { for (const b of back.splice(0).reverse()) await b(); }; now = copy(now);
    const first = (await this.world.state()).index; if (was.path && !first.has(was.path)) throw new Problem(`${was.name}’s note is gone.`);
    try {
      if (file && now.picture?.startsWith(FRESH)) {
        const to = pictureHome(this.all, first); now.picture = pictureName(SORTS[this.sort].picture, name, ended(file) || 'png', vault.getFiles().map(f => f.path)); await folder(this.app, to);
        const made = await vault.createBinary(`${to}/${now.picture}`, await file.arrayBuffer()); back.push(async () => { const x = vault.getFileByPath(made.path); if (x) await fileManager.trashFile(x); });
      }
      let path = was.path;
      if (path && this.sort === 'factions') {
        const x = await relocate(this.world, () => this.go.settled(), path, name, now.within === was.within ? undefined : now.within ?? null, (i, p) => i.isFaction(p), i => hall(i, now.kind)); path = x.path; back.push(x.back);
      } else if (path && name !== was.name) {
        const from = path, to = path.slice(0, path.lastIndexOf('/') + 1) + name, move = async (a: string, b: string) => { const f = vault.getFileByPath(a + '.md'); if (!f) throw new Problem(`${last(a)} is gone.`); await fileManager.renameFile(f, b + '.md'); await this.go.settled(); };
        await move(from, to); back.push(() => move(to, from)); path = to;
      }
      const { index } = await this.world.state(); if (!path) path = (this.sort === 'factions' ? now.within ? folderOf(now.within) + '/' : hall(index, now.kind) : home(this.sort, index)) + name;
      const before = index.has(path) ? index.text(path) : undefined; let after = rewritten(this.sort, before ?? '', was, now, index); if (!was.path && before != null) throw new Problem(`There is already a note called “${name}”.`);
      // A note that says itself what it is part of keeps saying so.
      if (now.within !== was.within && property('part of', after) != null) after = setting('part of', now.within ? quote(`[[${last(now.within)}]]`) : '', after);
      const undo = after === before ? async () => `${was.name} is as it was.` : await apply(this.app, [{ path: path + '.md', before, after }], was.path ? `${was.name} is as it was.` : `${name} is gone again.`); this.at = path;
      return async () => { const said = await undo(); await undoAll(); if (was.path) this.at = was.path; return said; };
    } catch (e) { await undoAll().catch(x => console.error('Worldkeep', x)); throw e; }
  }

  async add(within = this.sort === 'factions' ? this.at : undefined): Promise<void> { try { this.card(await this.world.state(), { ...nothing(), ...(within ? { within } : {}) }, SAYS[this.sort].add.replace(/ ./, x => x.toUpperCase())); } catch (e) { this.message = { text: e instanceof Error ? e.message : String(e), bad: true }; this.footer(); } }
  private async edit(t: Thing): Promise<void> { const state = await this.world.state(); if (state.index.has(t.path)) this.card(state, thing(t.path, state.index), `Edit ${SAYS[this.sort].title}`); }
  private card(state: State, was: Thing, named: string): void {
    const card = new ThingCard(this.app, this.sort, state, was, named, this.all, name => this.picture(name, was.path), async (now, file) => {
      const undo = await this.keep(was, now, file), at = this.at; await this.read(); this.choose(at); this.message = { text: `${was.path ? 'Saved' : 'Added'} ${now.name.trim()}.`, undo }; this.footer();
    }); if (was.path) card.away = () => void this.remove(); card.open();
  }
  /** Asks where a thing goes, or with whom, and writes it in that day's note. */
  private async move(t: Thing): Promise<void> {
    const state = await this.world.state(); if (!state.index.has(t.path)) return;
    new MoveCard(this.app, state, t, async g => {
      const undo = await apply(this.app, [going(t.path, g, (await this.world.state()).index)], `${t.name} is where it was.`); await this.world.state().then(s => { if (g.how === 'with' && !s.line?.moves.some(m => m.whom === t.path)) this.message = { text: `${t.name} is with ${label(g.with)}, who isn’t anywhere on the map by then. It shows once they are.`, undo }; else this.message = { text: `${t.name} ${g.how === 'with' ? `is with ${label(g.with)} from ${g.day.title}` : `${g.how === 'leaves' ? 'leaves' : 'arrives at'} ${label(g.place)} on ${g.day.title}`}.`, undo }; });
      const said = this.message; await this.read(); this.gone = moves(t.path, this.state.index); this.show(); this.message = said; this.footer();
    }).open();
  }
}
// Obsidian asks a tab what it is before it is made, so each has a class of its own.
export class ItemsView extends ThingsView { protected get sort() { return 'items' as const; } getViewType(): string { return ITEMS_VIEW; } getDisplayText(): string { return 'Items'; } getIcon(): string { return SAYS.items.icon; } }
export class LoreView extends ThingsView { protected get sort() { return 'lore' as const; } getViewType(): string { return LORE_VIEW; } getDisplayText(): string { return 'Lore'; } getIcon(): string { return SAYS.lore.icon; } }

const ICON: Record<Belongs, string> = { owners: 'hand', places: 'map-pin', campaigns: 'book-open', factions: 'crown' };
class ThingCard extends Card {
  private days: (WorldDate | undefined)[] = [];
  private now: Thing; private notes: Choice[]; private file?: File; private shown?: string; private all0!: Details;
  constructor(app: App, private sort: Sort, private state: State, private was: Thing, named: string, private all: Thing[], private picture: (name?: string) => string | undefined, private keep: (now: Thing, file?: File) => Promise<void>) { super(app, named, 'Save'); this.now = copy(was); this.notes = choices(state.index); }
  protected fill(): void {
    const d = this.now, say = SAYS[this.sort], again = () => this.changed(), item = this.sort === 'items', { on } = this.state;
    const list = this.body.createDiv({ cls: 'wb-list wb-block' }), first = list.createDiv({ cls: 'wb-character' }), face = first.createDiv({ cls: 'wb-face is-thing' });
    const paint = () => {
      face.empty(); const src = d.picture && (d.picture.startsWith(FRESH) ? this.shown : this.picture(d.picture)), b = face.createEl('button', { cls: 'wb-face-picture', attr: { 'aria-label': 'Choose a picture' } }); if (src) b.createEl('img', { attr: { src, alt: '' } }); else { setIcon(b.createSpan(), 'image-plus'); b.createSpan({ text: 'Picture' }); }
      b.onclick = () => choosePictures(false, f => { if (!f[0]) return; this.forget(); this.file = f[0]; this.shown = URL.createObjectURL(f[0]); d.picture = FRESH + Date.now(); paint(); again(); if (!d.colour) void this.use(f[0]); });
      if (d.picture) new ButtonComponent(face).setButtonText('Remove').onClick(() => { d.picture = undefined; paint(); again(); });
    }; paint(); const beside = first.createDiv(), n = beside.createEl('input', { type: 'text', cls: 'wb-wide wb-named', value: d.name, placeholder: 'Name', attr: { 'aria-label': 'Name' } }); n.oninput = () => { d.name = n.value; again(); };
    const what = beside.createDiv({ cls: 'wb-what' }); if (this.sort === 'factions') this.order(what); else this.sorted(what);
    storyBox(beside, d.text, 7, this.state.index, this.notes, say.about, v => { d.text = v; again(); });
    const belongs = (f: Belongs): Detail => { const { name, hint, first } = NAMES[f], { index } = this.state, is = (c: Choice) => f === 'factions' ? index.isFaction(index.find(c.link) ?? '') : c.detail === first, near = this.notes.filter(is), rest = this.notes.filter(c => !is(c) && c.detail !== 'Day'); return { name, icon: ICON[f], has: () => d[f].length > 0, clear: () => { d[f].length = 0; }, draw: at => chipBox(at, name, hint, d[f], again, q => { const l = matches(q, near); return l.length > 3 ? l : [...l, ...matches(q, rest)].slice(0, 7); }) }; };
    const day = (n?: number) => n == null ? undefined : WorldDate.of(n), span = { start: day(d.start), end: day(d.end) }, dated = () => { this.days = [span.start, span.end]; d.start = span.start?.number; d.end = span.end?.number; again(); };
    this.all0 = new Details(list, [
      { name: 'About it', all: [
        { name: 'First and last day', icon: 'calendar-days', when: () => this.sort === 'factions' && on.timeline, has: () => !!span.start || !!span.end, clear: () => { span.start = span.end = undefined; dated(); }, draw: at => spanPickers(at.createDiv({ cls: 'wb-sides' }), this.state, span, { start: day(this.was.start), end: day(this.was.end) }, dated) },
        { name: 'Also called', icon: 'tag', has: () => d.aliases.length > 0, clear: () => { d.aliases.length = 0; }, draw: at => chipBox(at, 'Also called', 'Another name', d.aliases, again) }] },
      { name: 'Connections', all: asked(this.sort, this.state).map(belongs) },
      { name: 'Looks', all: [
        { name: 'Colours', icon: 'palette', when: () => item, has: () => !!d.colour, start: () => { if (d.picture) void this.use(); }, clear: () => { d.colour = d.second = undefined; }, draw: at => { hueLine(at, 'The colours of its mark on the map.', () => [d.colour, d.second], h => { [d.colour, d.second] = h; again(); }, () => void (d.picture ? this.use() : this.tellOf('Choose a picture first. The colours are picked from it.'))); } },
        { name: 'Tokens', icon: 'circle-user-round', when: () => item, has: () => d.tokens.length > 0, clear: () => { d.tokens = []; }, draw: at => { const draw = () => { at.empty(); tokenRow(this.app, at, d.tokens, () => ({ beast: d.name, meta: '', hues: [d.colour, d.second], gold: true }), (t, hues) => { d.tokens = t; if (hues) { [d.colour, d.second] = hues; this.all0.sync('Colours'); } draw(); again(); }); }; draw(); } }] },
    ], again); n.focus();
  }
  /** What kind of thing it is, in any words. */
  private sorted(at: HTMLElement): void {
    const d = this.now, k = at.createEl('label', { cls: 'wb-pick', text: 'Kind' }).createEl('input', { type: 'text', value: d.kind, placeholder: SAYS[this.sort].kind, attr: { 'aria-label': 'Kind', list: 'wb-kinds' } }), known = at.createEl('datalist', { attr: { id: 'wb-kinds' } }); k.oninput = () => { d.kind = k.value; this.changed(); };
    for (const x of new Set(this.all.map(t => t.kind).filter(Boolean))) known.createEl('option', { value: x });
  }
  /** Which sort of faction it is, and what it is part of. */
  private order(at: HTMLElement): void {
    const d = this.now, { index } = this.state, own = this.was.path, l = factionTypes().map(t => t.type), s = at.createEl('label', { cls: 'wb-pick', text: 'Type' }).createEl('select', { cls: 'dropdown', attr: { 'aria-label': 'Type' } }); s.createEl('option', { value: '', text: 'Not set' }); for (const t of d.kind && !l.some(t => t.toLowerCase() === d.kind.toLowerCase()) ? [d.kind, ...l] : l) s.createEl('option', { value: t, text: t.replace(/^./, c => c.toUpperCase()) });
    s.value = l.find(t => t.toLowerCase() === d.kind.toLowerCase()) ?? d.kind; s.onchange = () => { d.kind = s.value; this.changed(); };
    const up = at.createDiv({ cls: 'wb-pick' }), moves = at.createDiv({ cls: 'wb-soft wb-small', text: 'Its note moves into that faction’s folder, with everything that is part of it.' }); up.createSpan({ text: 'Part of' }); moves.hide();
    placeBox(up, index, 'Part of', 'A bigger faction, if there is one', d.within, p => p !== own && !index.around(p).includes(own), p => { d.within = p; moves.toggle(!!own && p !== this.was.within); this.changed(); }, index.labelled('factions'));
  }
  private async use(f: Blob | string | undefined = this.file ?? this.picture(this.now.picture)): Promise<void> { const d = this.now; if (f && this.sort === 'items') try { [d.colour, d.second] = await huesOf(f); this.all0.sync('Colours'); this.changed(); } catch { /* A picture that can't be read has no colours to offer. */ } }
  protected check() {
    const bare = (t: Thing) => JSON.stringify([t.name.trim(), t.kind.trim(), t.text.trim(), t.picture, t.aliases, t.owners, t.places, t.campaigns, t.factions, t.start, t.end, t.tokens, t.colour, t.second, t.within]), same = bare(this.now) === bare(this.was), name = this.now.name.trim().normalize('NFC');
    const [a, b] = this.days, when = a?.problem ?? b?.problem ?? (a && b && b.number < a.number ? 'It can’t end before it begins.' : undefined), why = same || !name ? undefined : when ? when : this.was.path && name === this.was.name ? undefined : wrongName(name, this.state.index, this.was.name); return { can: !same && !why && !!name, why };
  }
  protected save(): Promise<void> { return this.keep(this.now, this.file); }
  private forget(): void { if (this.shown) URL.revokeObjectURL(this.shown); this.shown = undefined; }
  onClose(): void { this.forget(); super.onClose(); }
}

/** Where a thing goes on a day, or with whom. */
class MoveCard extends Card {
  private day: WorldDate; private how: Going['how'] = 'with'; private by: string[] = []; private at: string[] = []; private way: Way = 'foot'; private notes: Choice[]; private about!: HTMLElement;
  constructor(app: App, private state: State, private thing: Thing, private keep: (g: Going) => Promise<void>) { super(app, `Move ${thing.name}`, 'Save'); this.day = latest(state); this.notes = choices(state.index); }
  protected fill(): void {
    const sides = this.body.createDiv({ cls: 'wb-sides is-entry' }), left = sides.createDiv(), said = left.createDiv({ cls: 'wb-accent', text: this.day.title }); dayPicker(left.createDiv(), this.day, noted(this.state), d => { this.day = d; said.setText(d.title); this.changed(); });
    const side = sides.createDiv(), two = side.createDiv({ cls: 'wb-switch' }), put = () => two.querySelectorAll('button').forEach((b, i) => { const on = (['with', 'arrives', 'leaves'] as const)[i] === this.how; b.toggleClass('is-on', on); b.setAttr('aria-pressed', String(on)); });
    for (const [how, t] of [['with', 'Goes with someone'], ['arrives', 'Arrives'], ['leaves', 'Leaves']] as const) { const b = two.createEl('button', { text: t }); b.onclick = () => { this.how = how; put(); this.show(); this.changed(); }; } put(); this.about = side.createDiv(); this.show();
  }
  private show(): void {
    const g = this.about, { index } = this.state; g.empty(); const people = this.notes.filter(c => c.detail === 'Character'), near = this.notes.filter(c => index.isPlace(index.find(c.link) ?? ''));
    const one = (name: string, hint: string, list: string[], from: Choice[], done?: () => void) => { const at = g.createDiv(), draw = () => { at.empty(); chipField(at, name, hint, list, () => { list.splice(0, list.length - 1); draw(); done?.(); this.changed(); }, q => matches(q, from), null); }; draw(); };
    if (this.how !== 'with') one('Place', this.how === 'leaves' ? 'Where it leaves from' : 'Where it arrives', this.at, near);
    const ways = () => way?.toggle(!this.by.length); let way: HTMLElement | undefined; one('With', this.how === 'with' ? 'Who has it' : 'Who has it, if anyone', this.by, people, ways);
    if (this.how !== 'with') { way = g.createDiv(); way.createEl('h4', { text: 'How' }); const s = way.createEl('select', { cls: 'dropdown', attr: { 'aria-label': 'How' } }); for (const [k, n] of Object.entries(WAYS)) s.createEl('option', { value: k, text: n[0]!.toUpperCase() + n.slice(1) }); s.value = this.way; s.onchange = () => { this.way = s.value as Way; }; ways(); }
    g.createDiv({ cls: 'wb-soft wb-small', text: this.how === 'arrives' && !this.by.length ? 'It stays there until you move it again.' : this.how === 'leaves' && !this.by.length ? 'It goes by itself, until it arrives somewhere.' : 'It goes wherever they go, until you move it again.' });
  }
  private get going(): Going { return { how: this.how, with: this.by[0] ?? '', place: this.at[0] ?? '', way: this.way, day: this.day }; }
  protected check() { const g = this.going, why = wrongMove(g, this.thing.path, this.state.index); return { can: !why && (g.how === 'with' ? !!g.with : !!g.place), why }; }
  protected save(): Promise<void> { return this.keep(this.going); }
}
