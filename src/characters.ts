// The Characters tab: everyone in the world, a page for each, and the cards that make and change them.
import { App, ButtonComponent, Component, WorkspaceLeaf, sanitizeHTMLToDom, setIcon } from 'obsidian';
import { Card, asText, dayField, latest, offers, storyBox } from './forms';
import { Panes, Tool, copy } from './panes';
import { choosePictures, hueLine, huesOf, tokenRow } from './tokens';
import type { State, World } from './world';
import { WorldDate } from './world/calendar';
import { ALL, FIELDS, Field, Moment, Paper, Person, SHEETS, address, changes, freeName, home, isPlayed, isWords, label, nobody, people, person, portraitHome, siteName, words, wrong } from './world/characters';
import { apply, folder } from './world/edits';
import { Choice, choices, matches, simple } from './world/entry';
import { Detail, Details } from './details';
import { chipBox, dayList, story } from './shown';
import { thing } from './world/things';
import type { On } from './world/features';
import { Problem, last } from './world/index';
import { wrong as wrongName } from './world/pins';
import { blocks } from './world/beasts';

export const CHARACTERS_VIEW = 'worldkeep-characters';
/** Where else a character can be seen. */
export interface Elsewhere { follow(name: string): void; timeline(kind: string, name: string, day?: number): void; beast(path: string): void; settled(): Promise<void> }
/** Files that were chosen but aren't in the vault yet, by the name that stands for each. */
type Fresh = Map<string, File>;
export const FRESH = 'new file ';
/** What is asked about a character, with what is turned on. */
const asked = (on: On): Field[] => ALL.filter(f => f === 'places' ? on.world : f === 'factions' || f === 'religions' ? on.factions : f === 'campaigns' || f === 'players' ? on.sessions : true);
const clone = (p: Person): Person => ({ ...copy({ ...p, born: null, died: null }), born: { ...p.born }, died: { ...p.died } }) as Person;
export const ended = (f: File): string => f.name.match(/\.([a-z0-9]+)$/i)?.[1]!.toLowerCase() ?? '';

export class CharactersView extends Panes {
  private print = ''; private all: Person[] = []; private state!: State; private at?: string; private drawn = new Component();
  constructor(leaf: WorkspaceLeaf, world: World, private go: Elsewhere) { super(leaf, world); }
  protected readonly of = 'characters';
  getViewType(): string { return CHARACTERS_VIEW; }
  getDisplayText(): string { return 'Characters'; }
  getIcon(): string { return 'users'; }
  protected adds(): Tool[] { return [{ icon: 'user-plus', name: 'New character', run: () => void this.add() }]; }
  protected get mine(): string | undefined { return this.now?.path; }
  protected turnToRow(at: string): void { this.choose(at); }
  protected tools(): Tool[] {
    const p = this.now, { line, on } = this.state; return [...(p ? this.usual(p.path, () => void this.edit(p), p.places) : []), ...(p && on.world && line?.moves.some(m => m.whom === p.path && m.place) ? [{ icon: 'footprints', name: 'Follow on the map', run: () => this.go.follow(p.name) }] : [])];
  }
  async onOpen(): Promise<void> { this.addChild(this.drawn); await super.onOpen(); }
  protected take(state: State): boolean {
    const was = this.print; this.state = state; this.all = people(state.index).sort((a, b) => a.name.localeCompare(b.name));
    if (this.at && !this.now) this.at = undefined; this.print = JSON.stringify([this.all, state.line?.page.days.length, this.standing(this.all.map(p => p.path))]); return was !== this.print;
  }
  private get now(): Person | undefined { return this.all.find(p => p.path === this.at); }
  choose(at?: string): void { this.at = at; this.message = undefined; this.page.scrollTop = 0; this.sides(); this.show(); this.list.querySelector('.is-on')?.scrollIntoView({ block: 'nearest' }); }

  protected sides(): void {
    const { index } = this.state, use = asked(this.state.on), mine = (p: Person, f: Field) => p[f].map(label);
    this.sieve.fill([...this.byCampaign<Person>(p => [...new Set([...this.campaigns(p.path), ...p.campaigns.filter(isWords).map(label)])]), { key: 'species', name: 'Species', of: p => mine(p, 'species') }, { key: 'class', name: 'Class', of: p => mine(p, 'classes') }, ...(this.state.on.factions ? [{ key: 'faction', name: 'Faction', of: (p: Person) => [...new Set([...p.factions, ...p.religions].flatMap(v => { const f = isWords(v) ? undefined : index.find(v); return f ? [last(f), ...index.around(f).map(last)] : [label(v)]; }))] }] : []),
      ...(use.includes('players') ? [{ key: 'player', name: 'Played by', of: (p: Person) => isPlayed(p) ? mine(p, 'players') : [], more: [['*', 'Someone', isPlayed], ['-', 'Nobody', (p: Person) => !isPlayed(p)]] as [string, string, (p: Person) => boolean][] }] : []), ...this.byPlace<Person>()], this.all);
    const fits = (p: Person) => this.sieve.fits(p, [p.name, ...p.aliases, ...use.flatMap(f => mine(p, f))]);
    const top = this.list.scrollTop; this.list.empty();
    for (const p of this.all) {
      if (!fits(p)) continue; const on = p.path === this.at, b = this.list.createEl('button', { cls: 'wb-side-row' + (on ? ' is-on' : ''), attr: { 'aria-current': String(on), 'data-note': p.path } }), dot = b.createSpan({ cls: 'wb-hue' }); if (p.colour) dot.style.background = `linear-gradient(135deg, ${p.colour} 15%, ${p.second ?? p.colour} 85%)`;
      b.createSpan({ text: p.name }); if (use.includes('players') && isPlayed(p)) b.createSpan({ cls: 'wb-soft wb-end', text: p.players.map(label).join(', ') }); b.onclick = () => this.choose(p.path);
    }
    if (!this.list.childElementCount) this.list.createDiv({ cls: 'wb-soft wb-none', text: this.all.length ? 'Nobody matches that.' : 'Nobody yet.' }); this.list.scrollTop = top;
  }

  private picture(name: string | undefined, path: string): string | undefined { const f = name ? this.app.metadataCache.getFirstLinkpathDest(name, path + '.md') : null; return f ? this.app.vault.getResourcePath(f) : undefined; }
  protected draw(): void {
    this.removeChild(this.drawn); this.drawn = this.addChild(new Component()); const g = this.page, p = this.now, { index, line } = this.state;
    if (!p) {
      const m = g.createDiv({ cls: 'worldkeep-message' });
      if (this.all.length) m.setText('Choose someone from the list, or add someone with the button at the top right.');
      else { m.createDiv({ text: 'There are no characters yet. A note shows up here once its properties say “type: character”, wherever you keep it.' }); new ButtonComponent(m.createDiv({ cls: 'wb-across wb-middle' })).setButtonText('New character').setCta().onClick(() => void this.add()); }
      return;
    }
    const head = g.createDiv({ cls: 'wb-across' }); head.createEl('h2', { text: p.name });
    const who = line?.page.ents.findIndex(e => e.k === 'Characters' && e.n === p.name) ?? -1, days = who < 0 ? [] : line!.page.days.filter(d => d.e.includes(who));
    const top = g.createDiv({ cls: 'wb-character' }), src = this.picture(p.portrait, p.path); if (src) top.createEl('img', { cls: 'wb-portrait', attr: { src, alt: '' } });
    const facts = top.createDiv(), fact = (name: string) => { const r = facts.createDiv({ cls: 'wb-fact' }); r.createSpan({ cls: 'wb-soft', text: name }); return r.createSpan(); };
    const linked = (at: HTMLElement, v: string) => { const to = v.startsWith('\n') ? undefined : index.find(v); if (to) at.createEl('a', { text: label(v), attr: { 'data-href': to } }); else at.appendText(label(v)); };
    if (p.aliases.length) fact('Also called').setText(p.aliases.join(', ')); for (const f of asked(this.state.on)) if (p[f].length) { const at = fact(FIELDS[f].name); p[f].forEach((v, i) => { if (i) at.appendText(', '); linked(at, v); }); }
    for (const [k, n] of [['born', 'Born'], ['died', 'Died']] as const) { const m = p[k]; if (!m.day || !this.state.on.timeline) continue; const at = fact(n); const d = at.createEl('a', { text: m.day.title }); d.onclick = () => this.go.timeline('Characters', p.name, m.day!.number); if (m.place && this.state.on.world) { at.appendText(k === 'died' ? ', at ' : ', in '); linked(at, m.place); } }
    if (this.state.on.items) { const has = index.labelled('items').filter(i => this.state.line?.held.get(i) === p.path || thing(i, index).owners.some(o => index.find(o) === p.path)); if (has.length) { const at = fact('Carries'); has.forEach((i, n) => { if (n) at.appendText(', '); at.createEl('a', { text: last(i), attr: { 'data-href': i } }); }); } }
    if (!facts.childElementCount) facts.createDiv({ cls: 'wb-soft', text: 'Nothing is noted about them yet.' });
    if (p.about) story(this.app, g, p.about, p.path, this.drawn);
    g.createEl('h3', { text: 'Character sheets' }); sheetRow(this.app, g, p.sheets, p.path, (now, fresh) => this.change(p, x => { x.sheets = now; }, `${p.name}’s character sheets are saved.`, fresh));
    g.createEl('h3', { text: 'Tokens' }); tokenRow(this.app, g, p.tokens, () => ({ beast: p.name, meta: '', hues: [p.colour, p.second] }), (t, hues) => this.change(p, x => { x.tokens = t; if (hues) [x.colour, x.second] = hues; }, `${p.name}’s ${hues ? 'token and colours' : 'tokens'} are saved.`));
    if (this.state.on.beasts) {
    g.createEl('h3', { text: p.beasts.length > 1 ? 'Stat blocks' : 'Stat block' }); beastRow(g, p.beasts, this.state, now => this.change(p, x => { x.beasts = now; }, `${p.name}’s stat block is saved.`), path => this.go.beast(path));
    for (const b of p.beasts) for (const h of blocks(index.text(b))) g.append(sanitizeHTMLToDom(h));
    }
    dayList(g, days, p.name, day => this.go.timeline('Characters', p.name, day));
  }

  private change(p: Person, f: (x: Person) => void, text: string, fresh: Fresh = new Map()): void { void this.run(async () => { const now = clone(p); f(now); return { text, undo: await this.keep(p, now, fresh) }; }); }
  /** Saves someone, new or changed: the files that came along, the name, then the notes. Gives a way to undo all of it. */
  private async keep(was: Person, now: Person, fresh: Fresh): Promise<() => Promise<string>> {
    const { vault, fileManager } = this.app, name = now.name.trim().normalize('NFC'), back: (() => Promise<unknown>)[] = [], undoAll = async () => { for (const b of back.splice(0).reverse()) await b(); }; now = clone(now);
    const first = (await this.world.state()).index; if (was.path && !first.has(was.path)) throw new Problem(`${was.name}’s note is gone.`);
    try {
      const bring = async (stand: string, k: 'sheet' | 'portrait') => {
        const f = fresh.get(stand); if (!f) return stand; const to = k === 'sheet' ? SHEETS.folder : portraitHome(this.all, first), file = freeName(k, name, ended(f) || 'pdf', vault.getFiles().map(f => f.path)); await folder(this.app, to);
        const made = await vault.createBinary(`${to}/${file}`, await f.arrayBuffer()); back.push(async () => { const x = vault.getFileByPath(made.path); if (x) await fileManager.trashFile(x); }); return file;
      };
      for (const s of now.sheets) if (s.file && fresh.has(s.file)) { s.file = await bring(s.file, 'sheet'); s.name = s.file; } if (now.portrait) now.portrait = await bring(now.portrait, 'portrait');
      let path = was.path; const base = { ...was };
      if (path && name !== was.name) {
        const to = path.slice(0, path.lastIndexOf('/') + 1) + name, move = async (a: string, b: string) => { const f = vault.getFileByPath(a + '.md'); if (!f) throw new Problem(`${last(a)} is gone.`); await fileManager.renameFile(f, b + '.md'); await this.go.settled(); };
        const from = path; await move(from, to); back.push(() => move(to, from)); base.path = path = to;
      }
      const { index } = await this.world.state(); if (!path) path = home(index) + name; if (now.born.day || now.died.day) asText(this.app);
      const { changes: list, told } = changes(base, now, path, index), undo = await apply(this.app, list, was.path ? `${was.name} is as they were.` : `${name} is gone again.`); this.at = path; this.told = told;
      return async () => { const said = await undo(); await undoAll(); if (was.path) this.at = was.path; return said; };
    } catch (e) { await undoAll().catch(x => console.error('Worldkeep', x)); throw e; }
  }
  /** What may still need a look after the last change. */
  private told: string[] = [];

  async add(): Promise<void> { try { const state = await this.world.state(); this.card(state, nobody(), 'New Character'); } catch (e) { this.message = { text: e instanceof Error ? e.message : String(e), bad: true }; this.footer(); } }
  private async edit(p: Person): Promise<void> { const state = await this.world.state(); if (state.index.has(p.path)) this.card(state, person(p.path, state.index), 'Edit Character'); }
  private card(state: State, was: Person, named: string): void {
    const card = new CharacterCard(this.app, state, was, named, this.all, name => this.picture(name, was.path), async (now, fresh) => {
      const undo = await this.keep(was, now, fresh), name = now.name.trim(), at = this.at, dates = !was.path && [now.born.day && 'birth', now.died.day && 'death'].filter(Boolean).join(' and ');
      await this.read(); this.choose(at); this.message = { text: `${was.path ? 'Saved' : 'Added'} ${name}.${dates ? ` Their ${dates} ${dates.includes(' and ') ? 'are' : 'is'} on the timeline.` : ''}${this.told.length ? ` ${this.told.join(', and ')}.` : ''}`, undo }; this.footer();
    }); if (was.path) card.away = () => void this.remove(); card.open();
  }
}

/** The character sheets: files kept in the vault as they are, and pages elsewhere. */
function sheetRow(app: App, at: HTMLElement, sheets: Paper[], path: string, change: (now: Paper[], fresh: Fresh) => void, names: Fresh = new Map()): void {
  const box = at.createDiv({ cls: 'wb-papers' });
  for (const s of sheets) {
    const r = box.createDiv({ cls: 'wb-paper' }), named = s.file ? names.get(s.file)?.name ?? s.name : s.name; setIcon(r.createSpan(), s.url ? 'link' : 'file-text');
    if (s.url) r.createEl('a', { text: named, href: s.url, cls: 'external-link', attr: { target: '_blank', rel: 'noopener', title: s.url } }); else if (names.has(s.file!)) r.createSpan({ text: named }); else { const a = r.createEl('a', { text: named }); a.onclick = () => void app.workspace.openLinkText(s.file!, path + '.md', 'tab'); }
    const off = r.createEl('button', { cls: 'clickable-icon', attr: { 'aria-label': `Take off ${named}`, title: s.url ? 'Take off this link' : 'Take it off here. The file stays in the vault.' } }); setIcon(off, 'x'); off.onclick = () => change(sheets.filter(o => o !== s), new Map());
  }
  const bar = at.createDiv({ cls: 'wb-across' }); let n = Date.now();
  new ButtonComponent(bar).setButtonText('Add a file').setTooltip('A PDF, a picture or anything else, kept just as it is').onClick(() => chooseFiles(f => { const fresh: Fresh = new Map(), more = f.filter(f => ended(f) !== 'md').map((f): Paper => { const k = FRESH + n++; fresh.set(k, f); return { name: f.name, file: k }; }); if (more.length) change([...sheets, ...more], fresh); }));
  new ButtonComponent(bar).setButtonText('Add a link').setTooltip('A sheet on D&D Beyond, Roll20 or any other site').onClick(() => new LinkCard(app, l => change([...sheets, l], new Map())).open());
}
function chooseFiles(take: (f: File[]) => void): void { const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.onchange = () => take([...i.files ?? []]); i.click(); }

/** The stat blocks from the Bestiary that a character uses. */
function beastRow(at: HTMLElement, have: string[], state: State, change: (now: string[]) => void, open?: (path: string) => void): void {
  const chips = at.createDiv({ cls: 'wb-papers' }), title = (p: string) => last(p).replace(/^Stat Block - /, '');
  for (const p of have) { const r = chips.createDiv({ cls: 'wb-paper' }); setIcon(r.createSpan(), 'dragon-eye'); if (open) { const a = r.createEl('a', { text: title(p) }); a.onclick = () => open(p); } else r.createSpan({ text: title(p) }); const off = r.createEl('button', { cls: 'clickable-icon', attr: { 'aria-label': `Take off ${title(p)}`, title: 'Take it off here. It stays in Beasts and goals.' } }); setIcon(off, 'x'); off.onclick = () => change(have.filter(o => o !== p)); }
  const hold = at.createDiv({ cls: 'wb-box is-low wb-half' }), typed = hold.createEl('input', { type: 'text', cls: 'wb-wide', placeholder: 'Link one from Beasts and goals', attr: { 'aria-label': 'Stat block' } });
  const all = choices(state.index).filter(c => c.name.startsWith('Stat Block - ')).map(c => ({ ...c, name: c.name.slice(13), key: c.key.replace(/^stat block - /, ''), detail: 'Stat block', path: state.index.find(c.link)! }));
  offers(typed, () => typed.value.trim() ? matches(typed.value, all.filter(c => !have.includes(c.path))) : [], c => change([...have, (c as Choice & { path: string }).path]));
}

class LinkCard extends Card {
  private url = ''; private name = '';
  constructor(app: App, private take: (p: Paper) => void) { super(app, 'Link a Character Sheet', 'Add'); }
  protected fill(): void {
    const u = this.body.createEl('input', { type: 'text', cls: 'wb-wide', placeholder: 'Paste its address', attr: { 'aria-label': 'Address' } }), n = this.body.createDiv({ cls: 'wb-across' }).createEl('input', { type: 'text', cls: 'wb-wide', placeholder: 'What to call it', attr: { 'aria-label': 'Name' } });
    u.oninput = () => { this.url = u.value; const a = address(u.value); n.placeholder = a ? siteName(a) : 'What to call it'; this.changed(); }; n.oninput = () => { this.name = n.value; }; u.focus();
  }
  protected check() { const a = address(this.url); return { can: !!a, why: this.url.trim() && !a ? 'That isn’t an address on the web.' : undefined }; }
  protected save(): void { const url = address(this.url)!; this.take({ url, name: this.name.trim().replace(/[[\]\n]/g, '') || siteName(url) }); }
}

/** What is offered first for each thing about a character. */
const OFFERED: Record<Field, string[]> = { species: ['Species or culture', 'Culture', 'Creature'], classes: [], factions: ['Faction', 'Culture'], religions: ['Religion or god'], places: ['Place'], campaigns: ['Campaign', 'One shot'], players: ['Player'] };
const HINT: Record<Field, string> = { species: 'Human, elf…', classes: 'Wizard, rogue…', factions: 'Who they belong to', religions: 'What they believe in', places: 'Where they are found', campaigns: 'Where they play a part', players: 'Empty means they are yours' };

const ICON: Record<Field, string> = { species: 'dna', classes: 'swords', factions: 'crown', religions: 'sparkles', places: 'map-pin', campaigns: 'book-open', players: 'gamepad-2' };
export class CharacterCard extends Card {
  private now: Person; private notes: Choice[]; private fresh: Fresh = new Map(); private shown = new Map<string, string>();
  constructor(app: App, private state: State, private was: Person, named: string, private all: Person[], private picture: (name?: string) => string | undefined, private keep: (now: Person, fresh: Fresh) => Promise<void>) { super(app, named, 'Save'); this.now = clone(was); this.notes = choices(state.index); }
  protected fill(): void {
    const d = this.now, { index, on } = this.state;
    const pick = async () => { const f = d.portrait && this.fresh.get(d.portrait), src = f ?? this.picture(d.portrait); if (src) try { [d.colour, d.second] = await huesOf(src, 0.76); all.sync('Colours'); this.changed(); } catch { /* A picture that can't be read has no colours to offer. */ } };
    const list = this.body.createDiv({ cls: 'wb-list wb-block' }), first = list.createDiv({ cls: 'wb-character' }), face = first.createDiv({ cls: 'wb-face' });
    const paint = () => {
      face.empty(); const src = d.portrait && (this.shown.get(d.portrait) ?? this.picture(d.portrait)), b = face.createEl('button', { cls: 'wb-face-picture', attr: { 'aria-label': 'Choose a portrait' } }); if (src) b.createEl('img', { attr: { src, alt: '' } }); else { setIcon(b.createSpan(), 'image-plus'); b.createSpan({ text: 'Portrait' }); }
      b.onclick = () => choosePictures(false, f => { if (!f[0]) return; const k = FRESH + 'portrait ' + Date.now(); this.fresh.set(k, f[0]); this.shown.set(k, URL.createObjectURL(f[0])); d.portrait = k; paint(); this.changed(); if (!d.colour) void pick(); });
      if (d.portrait) new ButtonComponent(face).setButtonText('Remove').onClick(() => { d.portrait = undefined; paint(); this.changed(); });
    }; paint();
    const beside = first.createDiv(), n = beside.createEl('input', { type: 'text', cls: 'wb-wide wb-named', value: d.name, placeholder: 'Name', attr: { 'aria-label': 'Name' } }); n.oninput = () => { d.name = n.value; this.changed(); };
    storyBox(beside, d.about, 7, index, this.notes, 'Who they are. Type [[ to link anything in your vault.', v => { d.about = v; this.changed(); });
    const change = () => this.changed(), use = asked(on), field = (f: Field): Detail => ({ name: FIELDS[f].name, icon: ICON[f], when: () => use.includes(f), has: () => d[f].length > 0, clear: () => { d[f].length = 0; }, draw: at => chipBox(at, FIELDS[f].name, HINT[f], d[f], change, this.offered(f)) });
    // A row that is drawn again whenever what is in it changes.
    const row = (name: string, icon: string, own: 'sheets' | 'tokens' | 'beasts', draw: (at: HTMLElement, again: () => void) => void, when?: () => boolean): Detail => ({ name, icon, when, has: () => d[own].length > 0, clear: () => { d[own] = []; }, draw: at => { const again = () => { at.empty(); draw(at, () => { again(); change(); }); }; again(); } });
    const all: Details = new Details(list, [
      { name: 'About them', all: [field('species'), field('classes'), field('religions'),
        { name: 'Also called', icon: 'tag', has: () => d.aliases.length > 0, clear: () => { d.aliases.length = 0; }, draw: at => chipBox(at, 'Also called', 'Another name', d.aliases, change) },
        { name: 'Birth and death', icon: 'cake', when: () => on.timeline, has: () => !!d.born.day || !!d.died.day, clear: () => { d.born = { place: '' }; d.died = { place: '' }; }, draw: at => { const lives = at.createDiv({ cls: 'wb-sides' }); this.life(lives, 'born', 'Day of birth', 'Born in'); this.life(lives, 'died', 'Day of death', 'Died at'); } }] },
      { name: 'Connections', all: [field('factions'), field('places'), field('campaigns'), field('players')] },
      { name: 'Looks and files', all: [
        { name: 'Colours', icon: 'palette', has: () => !!d.colour, start: () => { if (d.portrait) void pick(); }, clear: () => { d.colour = d.second = undefined; }, draw: at => { hueLine(at, 'The colours of their dot on the map and of their token. Their line takes the first.', () => [d.colour, d.second], h => { [d.colour, d.second] = h; change(); }, () => void (d.portrait ? pick() : this.tellOf('Choose a portrait first. The colours are picked from it.'))); } },
        row('Tokens', 'circle-user-round', 'tokens', (at, again) => tokenRow(this.app, at, d.tokens, () => ({ beast: d.name, meta: '', hues: [d.colour, d.second] }), (t, hues) => { d.tokens = t; if (hues) { [d.colour, d.second] = hues; all.sync('Colours'); } again(); })),
        row('Character sheets', 'file-text', 'sheets', (at, again) => sheetRow(this.app, at, d.sheets, d.path, (now, fresh) => { d.sheets = now; fresh.forEach((f, k) => this.fresh.set(k, f)); again(); }, this.fresh)),
        row('Stat block', 'dragon-eye', 'beasts', (at, again) => beastRow(at, d.beasts, this.state, now => { d.beasts = now; again(); }), () => on.beasts)] },
    ], change); n.focus();
  }
  private offered(f: Field): (q: string) => Choice[] {
    const own = new Map<string, Choice>(); for (const p of this.all) for (const v of p[f]) { const name = label(v); if (!own.has(name)) own.set(name, { name, detail: FIELDS[f].name === 'Played by' ? 'Plays' : 'In use', link: v, key: name.toLowerCase() }); }
    const kind = this.notes.filter(c => OFFERED[f].includes(c.detail)), first = [...kind, ...[...own.values()].filter(c => !kind.some(k => k.name === c.name))], rest = this.notes.filter(c => !first.some(k => k.name === c.name) && c.detail !== 'Day');
    return q => { const l = matches(q, first); return l.length > 3 ? l : [...l, ...matches(q, rest)].slice(0, 7); };
  }
  private life(at: HTMLElement, k: 'born' | 'died', name: string, where: string): void {
    const d = this.now; if (this.state.unread) { if (k === 'born') at.createDiv({ cls: 'wb-soft', text: 'The calendars can’t be read' }); return; }
    const places = this.notes.filter(c => this.state.index.isPlace(this.state.index.find(c.link) ?? '')), set = (m: Moment) => { d[k] = m; this.changed(); };
    dayField(at, name, this.state, () => d[k].day, day => set(day ? { place: d[k].place || this.was[k].place, day } : { place: '' }), () => this.was[k].day ?? d[k === 'born' ? 'died' : 'born'].day ?? latest(this.state), box => {
      if (!this.state.on.world) return; const hold = box.createDiv({ cls: 'wb-box is-low' }), p = hold.createEl('input', { type: 'text', cls: 'wb-wide', value: d[k].place && label(d[k].place), placeholder: `${where}, if you know`, attr: { 'aria-label': where } });
      p.addEventListener('input', () => { const v = p.value.trim(); set({ ...d[k], place: places.find(x => x.key === simple(v))?.link ?? v }); }); offers(p, () => p.value.trim() && label(d[k].place) !== p.value.trim() ? matches(p.value, places) : [], x => { p.value = x.name; set({ ...d[k], place: x.link }); });
    });
  }
  protected check() {
    const bare = (p: Person) => JSON.stringify([p.name.trim(), p.about.trim(), p.portrait, p.colour, p.second, p.aliases, p.tokens, p.sheets, p.beasts, ...ALL.map(f => p[f]), p.born.day?.number, p.born.day && p.born.place, p.died.day?.number, p.died.day && p.died.place]), same = bare(this.now) === bare(this.was);
    const why = same || !this.now.name.trim() ? undefined : wrong(this.now, this.was, this.state.index, (n, but) => wrongName(n, this.state.index, but)); return { can: !same && !why && !!this.now.name.trim(), why };
  }
  protected save(): Promise<void> { return this.keep(this.now, this.fresh); }
  onClose(): void { this.shown.forEach(u => URL.revokeObjectURL(u)); super.onClose(); }
}
