// A tab with a list on the left, a page for what is chosen, and a line of messages under both.
import { ButtonComponent, ItemView, Menu, WorkspaceLeaf, setIcon } from 'obsidian';
import { Facet, Sieve } from './sieve';
import { askErase, erase } from './erase';
import type { State, World } from './world';
import { chipField } from './shown';
import { campaignsOf, factionsOf, ownCampaigns, ownFactions, whereabouts, withCampaigns, withFactions, within } from './world/belong';
import { apply } from './world/edits';
import { choices, matches } from './world/entry';
import { FEATURES, Feature } from './world/features';
import { trail } from './world/trail';
import { Problem, last } from './world/index';

export interface Message { text: string; bad?: boolean; undo?: () => Promise<string> }
export const said = (n: number): string => n.toLocaleString();
export const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/** A button at the side. It is a square, which widens to show its name. */
export interface Tool { icon: string; name: string; run(at: MouseEvent): void; on?: boolean; /** Others that come out beside it when it is pressed. */ more?: Tool[]; /** It is about the page, not about what is open. */ page?: boolean }
/** Every page has the same two buttons at the top: the settings of what it shows, and one that adds what can be added there. */
export function topBar(view: ItemView, world: World, of: Feature, adds: Tool[]): void {
  view.addAction('settings', FEATURES[of].settings, () => world.ways.settings(of));
  if (adds.length) view.addAction('plus', adds.length > 1 ? 'Add' : adds[0]!.name, e => { if (adds.length === 1) { adds[0]!.run(e); return; } const m = new Menu(); for (const a of adds) m.addItem(i => i.setTitle(a.name).setIcon(a.icon).onClick(() => a.run(e))); m.showAtMouseEvent(e); });
}
export abstract class Panes extends ItemView {
  protected list!: HTMLElement; protected page!: HTMLElement; protected foot!: HTMLElement; private rail!: HTMLElement; private seen!: State; protected sieve!: Sieve<any>;
  protected busy = false; protected message?: Message; private token = 0; private drew = '';
  constructor(leaf: WorkspaceLeaf, protected world: World) { super(leaf); }
  /** Takes in the vault as it is now, and says whether anything here changed. */
  protected abstract take(state: State): boolean;
  protected abstract sides(): void;
  protected abstract draw(): void;
  /** Whether the page is being typed in and should stay as it is. */
  protected typing(): boolean { return this.page.contains(document.activeElement); }
  protected bar(): { text: string; bad?: boolean } | undefined { return undefined; }
  protected buttons(_: HTMLElement): void {}
  /** What the page is about, for its settings. */
  protected abstract readonly of: Feature;
  /** The note that is open. */
  protected abstract get mine(): string | undefined;
  /** Opens something in the list, by what its row is marked with. */
  protected turnToRow(_: string): void {}
  /** What can be added here, `free` of what is open, and what can be done with what is open. */
  protected abstract adds(free?: boolean): Tool[];
  protected abstract tools(): Tool[];
  /** The buttons every note has, always in this order: to change it, to open it, and to see where it was last, in the world and in time. `places` are the ones it names itself. */
  protected usual(path: string | undefined, edit?: Tool | (() => void), places: string[] = [], known: { day?: number; seek?: () => void } = {}): Tool[] {
    const out: Tool[] = edit ? [typeof edit === 'function' ? { icon: 'pencil', name: 'Edit', run: edit } : edit] : []; if (!path) return out; const { ways } = this.world, t = trail(this.seen, path, places), day = known.day ?? t.day;
    out.push({ icon: 'file-text', name: 'Show Obsidian note', run: () => this.note(path, true) }); if (t.place) out.push({ icon: 'globe', name: 'Show in world', run: () => ways.place(t.place!) }); if (day != null) out.push({ icon: 'calendar-days', name: 'Show in calendar', run: known.seek ?? (() => ways.timeline(t.kind, t.name, day)) }); return out;
  }
  /** The factions and campaigns a note is part of. Those it names itself can be changed. */
  protected partOf(g: HTMLElement, path: string): void {
    const { index, on } = this.seen, list = (name: string, one: string, own: string[], of: string[], fits: (p: string) => boolean, by: string, put: (text: string, now: string[]) => string) => {
      const names = own.map(l => last(l)), rest = of.filter(c => !names.includes(c)), at = g.createDiv({ cls: 'wb-part-of' }), all = choices(index).filter(c => fits(index.find(c.link) ?? '')), low = name.toLowerCase();
      chipField(at, name, one, own, () => void this.run(async () => { const { index } = await this.world.state(), before = index.text(path); return { text: `Saved the ${low} of ${last(path)}.`, undo: await apply(this.app, [{ path: path + '.md', before, after: put(before, own) }], `The ${low} are as they were.`) }; }), q => matches(q, all), null);
      if (rest.length) at.createDiv({ cls: 'wb-soft wb-small', text: `Also in ${rest.join(', ')}, ${by}.` });
    };
    if (on.factions && this.of !== 'beasts') list('Factions', 'Add a faction', ownFactions(index.text(path)), this.factions(path), p => index.isFaction(p), 'by what is written', withFactions);
    if (on.sessions) list('Campaigns', 'Add a campaign', ownCampaigns(index.text(path)), this.campaigns(path), p => index.isCampaign(p), 'by what was played and written', withCampaigns);
  }
  /** Asks whether to delete a note, and does it. */
  async remove(path = this.mine): Promise<void> {
    if (!path) return;
    try {
      await askErase(this.world, path, async () => {
        if (this.busy) throw new Problem('Something else is being saved. Try again.'); this.busy = true; let x: Awaited<ReturnType<typeof erase>>; try { x = await erase(this.world, path); } finally { this.busy = false; }
        this.forgot(path); await this.read(); this.message = { text: x.said, undo: x.undo }; this.sides(); this.show();
      });
    } catch (e) { if (!(e instanceof Problem)) console.error('Worldkeep', e); this.message = { text: e instanceof Error ? e.message : String(e), bad: true }; this.footer(); }
  }
  /** Something was deleted, so what wasn't saved of it goes too. */
  protected forgot(_: string): void {}
  protected deletion(): Tool { return { icon: 'trash-2', name: 'Delete', run: () => void this.remove() }; }
  /** What a right click offers: on something in the list all that can be done with it, and anywhere in the list what can be added. */
  private offer(e: MouseEvent): void {
    const row = (e.target as Element).closest<HTMLElement>('[data-note]'), m = new Menu(), seen = new Set<string>(['Delete']); e.preventDefault();
    const put = (section: string, t: Tool, name = t.name) => { if (seen.has(name)) return; seen.add(name); m.addItem(i => i.setSection(section).setTitle(name).setIcon(t.icon).onClick(() => t.run(e))); };
    if (row) { this.turnToRow(row.dataset.note!); for (const t of this.tools()) if (!t.page) { if (t.more) for (const x of t.more) put('open', x, `${t.name}: ${x.name}`); else put('open', t); } }
    for (const t of this.adds(true)) put('new', t);
    if (row && this.mine) m.addItem(i => i.setSection('danger').setTitle('Delete').setIcon('trash-2').setWarning(true).onClick(() => void this.remove())); if (seen.size > 1 || row) m.showAtMouseEvent(e);
  }
  /** The button whose others are out. */
  private out?: string;
  private side(): void {
    const r = this.rail; r.empty();
    for (const t of this.tools()) {
      const wide = !!t.more && this.out === t.name, b = r.createEl('button', { cls: 'wb-square' + (t.on || wide ? ' is-on' : '') }); setIcon(b.createSpan(), t.icon); b.createSpan({ text: t.name }); b.onclick = e => { if (!t.more) { t.run(e); return; } this.out = wide ? undefined : t.name; this.side(); if (!wide) this.rail.querySelector<HTMLElement>('.wb-more button')?.focus({ preventScroll: true }); }; if (!t.more) continue; b.setAttr('aria-expanded', String(wide)); if (!wide) continue;
      const m = r.createDiv({ cls: 'wb-more', attr: { role: 'group', 'aria-label': t.name } }); m.style.top = `${b.offsetTop}px`; for (const x of t.more) { const a = m.createEl('button'); setIcon(a.createSpan(), x.icon); a.createSpan({ text: x.name }); a.onclick = e => { this.out = undefined; this.side(); x.run(e); }; }
    }
  }
  /** What stands above the search box, and what stands below the filters. */
  protected above(_: HTMLElement): void {}
  protected below: (at: HTMLElement) => void = () => {};
  protected again(): void { this.sides(); this.list.scrollTop = 0; }
  /** The campaigns something is part of, and the places it was in last, the smallest first. */
  protected campaigns(path: string): string[] { return [...campaignsOf(this.seen.index).get(path) ?? []]; }
  protected factions(path: string): string[] { return [...factionsOf(this.seen.index).get(path) ?? []]; }
  protected whereNow(path: string): string[] { return within(whereabouts(this.seen.index, this.seen.line).get(path), this.seen.index); }
  /** Every list can be filtered by campaign, if there are campaigns, and some by where things were last. */
  protected byCampaign<T extends { path: string }>(of = (x: T): string[] => this.campaigns(x.path)): Facet<T>[] { return this.seen.on.sessions ? [{ key: 'campaign', name: 'Campaign', of }] : []; }
  protected byFaction<T extends { path: string }>(of = (x: T): string[] => this.factions(x.path)): Facet<T>[] { return this.seen.on.factions ? [{ key: 'faction', name: 'Faction', of }] : []; }
  protected byPlace<T extends { path: string }>(): Facet<T>[] { return this.seen.on.world && this.seen.line ? [{ key: 'place', name: 'Last place', of: x => this.whereNow(x.path) }] : []; }
  /** Changes when any of that does. */
  protected standing(paths: string[]): string { return JSON.stringify(paths.map(p => [this.campaigns(p), this.factions(p), this.whereNow(p)[0]])); }

  async onOpen(): Promise<void> {
    this.contentEl.empty(); this.contentEl.addClass('wb-tab');
    const sides = this.contentEl.createDiv({ cls: 'wb-panes' }), side = sides.createDiv({ cls: 'wb-side' }); this.above(side); this.sieve = new Sieve(side, () => this.again(), this.below); this.list = side.createDiv({ cls: 'wb-side-list' }); this.registerDomEvent(this.list, 'contextmenu', e => this.offer(e));
    const main = sides.createDiv({ cls: 'wb-main' }); this.page = main.createDiv({ cls: 'wb-page' }); this.rail = main.createDiv({ cls: 'wb-rail' }); topBar(this, this.world, this.of, this.adds()); this.foot = this.contentEl.createDiv({ cls: 'worldkeep-bar', attr: { role: 'status' } });
    // A name that is a link to a note opens it.
    this.registerDomEvent(this.page, 'click', e => { const a = (e.target as Element).closest?.('a[data-href]'); if (a) { e.preventDefault(); this.note(a.getAttribute('data-href')!, e.metaKey || e.ctrlKey); } });
    this.registerDomEvent(document, 'pointerdown', e => { if (this.out && !this.rail.contains(e.target as Node)) { this.out = undefined; this.side(); } }); this.registerDomEvent(document, 'keydown', e => { if (e.key === 'Escape' && this.out) { this.out = undefined; this.side(); } });
    this.register(this.world.listen(() => void this.read()));
    await this.read();
  }
  protected note(path: string, tab = false): void { void this.app.workspace.openLinkText(path, '', tab ? 'tab' : false); }
  /** Reads the notes again. What is being typed stays as it is. */
  protected async read(): Promise<void> {
    const mine = ++this.token, state = await this.world.state(); if (mine !== this.token || this.busy ) return; this.seen = state; const on = JSON.stringify(state.on); if (!this.take(state) && this.drew === on) return; this.drew = on;
    this.sides(); if (this.typing()) this.footer(); else this.show();
  }
  protected show(): void { const top = this.page.scrollTop; this.page.empty(); this.draw(); this.side(); this.footer(); this.page.scrollTop = top; }
  protected footer(): void {
    const f = this.foot, m = this.message, b = this.bar(); f.empty(); f.toggle(!!m || !!b); f.createSpan({ text: m?.text ?? b?.text ?? '', cls: m?.bad || !m && b?.bad ? 'wb-bad' : '' });
    if (m?.undo) new ButtonComponent(f).setButtonText('Undo').setDisabled(this.busy).onClick(() => void this.run(async () => ({ text: await m.undo!() })));
    this.buttons(f); if (m && !b) new ButtonComponent(f).setIcon('x').setTooltip('Close this message').onClick(() => { this.message = undefined; this.footer(); });
  }
  protected async run(what: () => Promise<Message>): Promise<void> {
    if (this.busy) return; this.busy = true; this.footer(); let m: Message;
    try { m = await what(); } catch (e) { if (!(e instanceof Problem)) console.error('Worldkeep', e); m = { text: e instanceof Error ? e.message : String(e), bad: true }; }
    this.busy = false; await this.read(); this.message = m; this.sides(); this.show();
  }
}
