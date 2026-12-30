// The Factions tab: what is part of what, a page for each, and the settings of their types.
import { App, ButtonComponent, Menu, WorkspaceLeaf, setIcon } from 'obsidian';
import { Card, offers } from './forms';
import { chosenHome, folderBox, usualHome } from './homes';
import type { Tool } from './panes';
import { Beyond, ThingsView } from './things';
import { branches } from './tree';
import { apply } from './world/edits';
import type { State, World } from './world';
import { tree } from './world/atlas';
import { joined, membersOf } from './world/belong';
import { choices, matches } from './world/entry';
import { FACTION_DEFAULTS, FactionType, SIGNS, factionTypes, signOf, writeFactionTypes, wrongFactionTypes } from './world/factions';
import { homes } from './world/homes';
import { last, property } from './world/index';
import { thing } from './world/things';

export const FACTIONS_VIEW = 'worldkeep-factions';
const upper = (t: string): string => t.replace(/^./, c => c.toUpperCase());
export class FactionsView extends ThingsView {
  protected get sort() { return 'factions' as const; }
  getViewType(): string { return FACTIONS_VIEW; } getDisplayText(): string { return 'Factions'; } getIcon(): string { return 'crown'; }
  constructor(leaf: WorkspaceLeaf, world: World, go: Beyond, private folds: Set<string>) { super(leaf, world, go); }
  protected tools(): Tool[] { return this.at ? [...super.tools(), { icon: 'plus', name: 'New faction in it', run: () => void this.add(this.at) }] : []; }
  choose(at?: string): void { if (at && this.state) for (const p of this.state.index.around(at)) this.folds.add(p); super.choose(at); }
  protected rows(): void {
    const { index } = this.state, { sieve } = this, about = new Map(this.all.map(t => [t.path, t])), fits = new Set(sieve.on ? this.all.filter(t => sieve.fits(t, [t.name, t.kind, ...t.aliases])).map(t => t.path) : []), seen = new Set(fits); for (const p of fits) for (const q of index.around(p)) seen.add(q);
    branches(this.list, tree(index, index.labelled('factions')), this.folds, sieve.on ? seen : undefined, last, () => this.sides(), (p, b) => {
      const t = about.get(p)!, on = p === this.at; b.toggleClass('is-on', on); b.toggleClass('wb-soft', sieve.on && !fits.has(p)); b.setAttrs({ 'aria-current': String(on), 'data-note': p, title: upper(t.kind || 'faction') }); setIcon(b.createSpan(), signOf(t.kind)); b.createDiv({ text: t.name }); b.onclick = () => this.choose(p);
    });
  }
  /** Its smaller parts, and everyone whose own note names it. */
  protected more(g: HTMLElement, at: string): void {
    const { index, on } = this.state, parts = tree(index, index.labelled('factions')).get(at) ?? []; if (parts.length) { g.createEl('h3', { text: 'Part of it' }); const box = g.createDiv({ cls: 'wb-in-it' }); for (const p of parts) box.createEl('a', { text: last(p), attr: { 'data-href': p } }); }
    // Those of its smaller parts are counted too. Only those whose own note names this one can be taken out here.
    const mine = (membersOf(index).get(last(at)) ?? []).filter(p => !index.days.has(p) && !index.events.has(p)).sort((a, b) => last(a).localeCompare(last(b))), named = thing(at, index).places.map(v => index.find(v)), all = choices(index).map(c => ({ ...c, path: index.find(c.link) ?? '' }));
    const list = (name: string, one: string, fits: (p: string) => boolean) => {
      const l = mine.filter(p => fits(p) && !named.includes(p)), add = `Add ${one}`; g.createEl('h3', { text: name }); const box = g.createDiv({ cls: 'wb-in-it' });
      for (const p of l) { const s = box.createSpan(); s.createEl('a', { text: last(p), attr: { 'data-href': p } }); if (joined(p, at, false, index) !== index.text(p)) { const x = s.createEl('button', { cls: 'clickable-icon', attr: { 'aria-label': `Take ${last(p)} out of ${last(at)}` } }); setIcon(x, 'x'); x.onclick = () => void this.join(p, at, false); } }
      const hold = g.createDiv({ cls: 'wb-box' }), typed = hold.createEl('input', { type: 'text', cls: 'wb-wide', placeholder: add, attr: { 'aria-label': add } }), near = all.filter(c => fits(c.path) && !l.includes(c.path));
      offers(typed, () => matches(typed.value, near), c => { typed.value = ''; typed.blur(); void this.join(near.find(n => n.link === c.link)!.path, at, true).then(() => this.page.querySelector<HTMLInputElement>(`[aria-label="${add}"]`)?.focus()); });
    };
    if (on.characters) list('Members', 'a character', p => index.isCharacter(p)); if (on.world) list('Its places', 'a place', p => index.isPlace(p)); if (on.items) list('Its items', 'an item', p => index.isItem(p));
    const rest = mine.filter(p => !index.isPlace(p) && !index.isCharacter(p) && !index.isItem(p)); if (rest.length) { g.createEl('h3', { text: 'Its belongings' }); const box = g.createDiv({ cls: 'wb-in-it' }); for (const p of rest) box.createEl('a', { text: last(p), attr: { 'data-href': p } }); }
  }
  /** Writes in someone's or something's own note that it belongs to a faction, or no longer does. */
  private join(path: string, faction: string, on: boolean): Promise<unknown> {
    return this.run(async () => { const { index } = await this.world.state(), before = index.text(path); return { text: `${last(path)} ${on ? 'now belongs' : 'no longer belongs'} to ${last(faction)}.`, undo: await apply(this.app, [{ path: path + '.md', before, after: joined(path, faction, on, index) }], `${last(path)} is as it was.`) }; });
  }
  /** A link to another faction stays in this tab. */
  protected note(path: string, tab = false): void { if (!tab && path !== this.at && this.state?.index.isFaction(path)) this.choose(path); else super.note(path, tab); }
}

export interface RenamedFaction extends FactionType { was?: string }
/** The settings of the factions: which sorts there are, and the icon of each. */
export class FactionsCard extends Card {
  private list: RenamedFaction[] = factionTypes().map(t => ({ ...t, was: t.type })); private home = homes().factions ?? ''; private used = new Map<string, number>(); private rows!: HTMLElement; private first = writeFactionTypes(factionTypes());
  constructor(app: App, private state: State, private keep: (l: RenamedFaction[], home: string) => Promise<void>) { super(app, 'Faction settings', 'Save'); for (const p of state.index.labelled('factions')) { const k = kindOf(state.index.text(p)); this.used.set(k, (this.used.get(k) ?? 0) + 1); } }
  protected fill(): void {
    this.body.createEl('h4', { text: 'Types of factions' }); this.body.createDiv({ cls: 'wb-soft wb-small wb-note', text: 'Renaming a type renames it in its notes too. Temples and characters can choose from those called “religion” and “god”.' }); this.rows = this.body.createDiv({ cls: 'wb-types' }); this.show();
    const foot = this.body.createDiv({ cls: 'wb-across' }); new ButtonComponent(foot).setButtonText('Add a type').onClick(() => { this.list.push({ type: '', icon: 'flag' }); this.show(); this.changed(); this.rows.querySelector<HTMLInputElement>('.wb-type:last-child input')?.focus(); });
    const left = () => FACTION_DEFAULTS.filter(d => !this.list.some(t => (t.was ?? t.type).toLowerCase() === d.type)); if (left().length) new ButtonComponent(foot).setButtonText('Bring back the usual ones').onClick(() => { this.list.push(...left().map(t => ({ ...t }))); this.show(); this.changed(); });
    this.body.createEl('h4', { text: 'New factions go in' }); folderBox(this.app, this.body, 'New factions go in', this.home || usualHome('factions', this.state.index), 'The folder the others of their type are in', v => { this.home = chosenHome('factions', v, this.state.index); this.changed(); }); this.body.createDiv({ cls: 'wb-soft wb-small', text: 'Only for factions that aren’t part of another.' });
  }
  private show(): void {
    const g = this.rows; g.empty();
    this.list.forEach((t, i) => {
      const r = g.createDiv({ cls: 'wb-type is-faction' }), b = r.createEl('button', { cls: 'wb-type-icon', attr: { 'aria-label': `Icon of ${t.type || 'the new type'}` } }); setIcon(b, t.icon);
      b.onclick = e => { const m = new Menu().setUseNativeMenu(false); for (const [k, name] of Object.entries(SIGNS)) m.addItem(x => x.setTitle(name).setIcon(k).setChecked(t.icon === k).onClick(() => { t.icon = k; this.show(); this.changed(); })); m.showAtMouseEvent(e); };
      const n = r.createEl('input', { type: 'text', cls: 'wb-wide', value: t.type, placeholder: 'What it is called', attr: { 'aria-label': 'Name of the type' } }); n.oninput = () => { t.type = n.value; this.changed(); };
      const uses = this.used.get(t.was?.toLowerCase() ?? '') ?? 0; r.createSpan({ cls: 'wb-soft wb-small', text: uses ? `${uses} in use` : '' }); const x = r.createEl('button', { cls: 'clickable-icon wb-end', attr: { 'aria-label': uses ? `${uses} ${uses === 1 ? 'faction is' : 'factions are'} of this type` : `Take out ${t.type || 'this type'}` } }); setIcon(x, 'x'); x.disabled = !!uses; x.onclick = () => { this.list.splice(i, 1); this.show(); this.changed(); };
    });
  }
  protected check() { const same = writeFactionTypes(this.list) === this.first && this.home === (homes().factions ?? ''), why = same ? undefined : wrongFactionTypes(this.list); return { can: !same && !why, why }; }
  protected save(): Promise<void> { return this.keep(this.list, this.home); }
}
export const kindOf = (text: string): string => (property('kind', text) ?? '').replace(/["']/g, '').trim().toLowerCase();
