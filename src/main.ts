import { App, Menu, ItemView, Notice, Platform, Plugin, TAbstractFile, TFile, View, WorkspaceLeaf, addIcon, setIcon, setTooltip } from 'obsidian';
import { EVENTS_VIEW, EventCard, EventsView, blankEvent, keepDay } from './events';
import { BEASTS_VIEW, BeastsView, fresh } from './beasts';
import { Editor } from './editor';
import { CalendarCard } from './calendars';
import { CHARACTERS_VIEW, CharactersView } from './characters';
import { DayCard, free, Draft, EntryCard, asText, latest } from './forms';
import { plans, told } from './plan';
import { tags } from './tags';
import { follow as followPage, website } from './website';
import { dress, Kind, Live, Shared } from './live';
import type { Kept } from './maps/maker';
import { STATISTICS_VIEW, StatisticsView } from './statistics';
import { Draft as SessionDraft, SESSIONS_VIEW, SessionsView } from './sessions';
import { Desk, PLACES_VIEW, PlacesView } from './places';
import { topBar } from './panes';
import { World } from './world';
import { CALENDAR_FILE, WorldDate, calendars } from './world/calendar';
import { settled } from './world/days';
import { apply, current } from './world/edits';
import { dayNote, written } from './world/entry';
import { called, saved } from './world/events';
import { PINS, everywhere, follow, read, write } from './world/pins';
import { BRANDS } from './brands';
import { adoptMoon } from './adopt';
import { carryOver, takeOver } from './renamed';
import { HomesCard } from './homes';
import { KindsCard } from './kinds';
import { goesRound, inners } from './world/atlas';
import { canMove, moveAssets, offerMove } from './mover';
import { LAYERS } from './world/assets';
import { layerFor, layerOf } from './world/layers';
import { Homes, homes, useHomes } from './world/homes';
import { last, property } from './world/index';
import { MOON, PLACES_FILE, writeTypes } from './world/kinds';
import { setting } from './world/place';
import { SETUP } from './world/setup';
import { ALL_FEATURES, FEATURES, Feature, On, turned } from './world/features';
import { SettingsPage } from './settings';
import { ICONS } from './world/icons';
import { arranged } from './world/ribbon';
import { FACTIONS_VIEW, FactionsCard, FactionsView, kindOf } from './factions';
import { FACTIONS_FILE, writeFactionTypes } from './world/factions';
import { ITEMS_VIEW, ItemsView, LORE_VIEW, LoreView, ThingsView } from './things';

const VIEWS: Record<Kind, { type: string; name: string; icon: string }> = {
  globe: { type: 'worldkeep-globe', name: 'World', icon: 'globe' },
  timeline: { type: 'worldkeep-timeline', name: 'Calendars', icon: 'calendar-days' },
};

/** A dragon's eye, with a slit for its pupil that hangs from the top. */
/** A little treasure chest, for the items. */
const CHEST = '<g fill="none" stroke="currentColor" stroke-width="8.3" stroke-linecap="round" stroke-linejoin="round"><path d="M10 48V36a18 18 0 0 1 18-18h44a18 18 0 0 1 18 18v12M10 48v30a4 4 0 0 0 4 4h72a4 4 0 0 0 4-4V48M10 48h31M59 48h31"/><path d="M41 40h18v20H41z"/></g>';
/** An open book with curved pages, for the lore. */
const BOOK = '<path fill="none" stroke="currentColor" stroke-width="8.3" stroke-linecap="round" stroke-linejoin="round" d="M50 31C41 19 25 16 8 21v53c17-5 33-2 42 10 9-12 25-15 42-10V21c-17-5-33-2-42 10zM50 31v53"/>';
const EYE = '<g transform="translate(0 -8)" fill="none" stroke="currentColor" stroke-width="8.3" stroke-linecap="round" stroke-linejoin="round"><path d="M6 60C22 38 38 32 52 32s30 8 42 24C82 76 68 84 52 84S20 78 6 60z"/><path d="M52 34c6 9 6 20 0 29-6-9-6-20 0-29z" fill="currentColor" stroke-width="4"/></g>';

abstract class LiveView extends ItemView {
  live!: Live;
  constructor(leaf: WorkspaceLeaf, protected plugin: Worldkeep) { super(leaf); }
  // Obsidian asks for these while the view is still being made, so they can't wait for the constructor.
  abstract get kind(): Kind;
  getViewType(): string { return VIEWS[this.kind].type; }
  getDisplayText(): string { return VIEWS[this.kind].name; }
  getIcon(): string { return VIEWS[this.kind].icon; }
  async onOpen(): Promise<void> {
    this.contentEl.empty(); this.contentEl.addClass('worldkeep-view');
    this.live = new Live(this.plugin.world, this.contentEl.createDiv({ cls: 'worldkeep-holder' }), this.kind, true); this.ready(); this.addChild(this.live);
  }
  onPaneMenu(menu: Menu, source: string): void { super.onPaneMenu(menu, source); menu.addItem(i => i.setSection('action').setTitle('Get the website ready').setIcon('send').onClick(() => void website(this.app, this.plugin.world))); }
  async onClose(): Promise<void> { this.plugin.story = this.live?.shared ?? this.plugin.story; }
  /** What the view needs before it is drawn. */
  protected abstract ready(): void;
}

class GlobeView extends LiveView {
  editor!: Editor; private crumbs!: HTMLElement;
  /** Shows the map of a place, or the world. */
  turnTo(on?: string, then?: (page: any) => void, from?: [number, number]): void { if (on === this.live.on) return; this.editor.leave(); const was = this.live.on; this.live.turnTo(on, !on || was && this.lies(was, on) ? 'out' : 'in', then, from); void this.name(); }
  private lies: (a: string, b: string) => boolean = () => false;
  /** Goes into the map of a place, which starts with all of it in sight. */
  private into(path: string, from?: [number, number]): void { this.turnTo(path, p => p.whole(), from); }
  /** Goes up to the map that the one shown lies on, with the place it is of in sight. */
  private async up(): Promise<void> { const { on } = this.live; if (!on) return; const { index } = await this.plugin.world.state(), has = inners(index).map(m => m.path), of = goesRound(on, index); this.turnTo(of ? of === index.world ? undefined : of : index.around(on).filter(p => has.includes(p)).at(-1), p => p.left(on)); }
  private async name(): Promise<void> {
    const { index, setup } = await this.plugin.world.state(), all = inners(index), { on } = this.live, c = this.crumbs; this.lies = (a, b) => index.around(a).includes(b); if (on && !all.some(m => m.path === on)) { this.turnTo(); return; }
    // The worlds come first, and the moons that have a picture. Then the way to the map that is shown, and what can be opened from it.
    const has = (p: string) => all.some(m => m.path === p), round = (p: string) => index.isWorld(p) || index.typeOf(p) === MOON, home = (p: string) => [...index.around(p), p].filter(q => has(q) && round(q)).at(-1), at = on && home(on), over = (p: string) => index.around(p).filter(has).at(-1);
    const main = !!index.world || !!setup.map || !all.some(m => m.world), worlds = [...(main ? [undefined] : []), ...all.map(m => m.path).filter(p => round(p)).sort((a, b) => Number(index.isWorld(b)) - Number(index.isWorld(a)))], way = on ? [...index.around(on).filter(has), on].filter(p => !round(p)) : [];
    c.empty(); c.toggle(all.length > 0); const put = (to: HTMLElement, p: string | undefined, here: boolean, icon?: string) => { const b = to.createEl('button', { cls: here ? 'is-on' : '' }); if (icon) setIcon(b.createSpan(), icon); b.appendText(p ? last(p) : setup.name || 'World'); if (p === on) b.setAttr('aria-current', 'page'); b.onclick = () => this.turnTo(p); };
    const bar = worlds.length > 1 ? c.createDiv({ cls: 'wb-worlds', attr: { role: 'group', 'aria-label': 'Worlds' } }) : c; for (const p of worlds) put(bar, p, p === at && (worlds.length > 1 || !on), worlds.length > 1 ? p && index.typeOf(p) === MOON ? 'moon' : 'globe' : undefined);
    way.forEach((p, i) => { c.createSpan({ text: '›', cls: 'wb-soft' }); put(c, p, i === way.length - 1); });
    const below = all.filter(m => !round(m.path) && over(m.path) === on && (on || !home(m.path))); if (below.length) { c.createSpan({ text: 'Maps in it:', cls: 'wb-soft wb-crumbs-in' }); for (const m of below) put(c, m.path, false); }
  }
  get kind(): Kind { return 'globe'; }
  protected ready(): void {
    this.live.up = () => void this.up(); this.live.into = (p, from) => this.into(p, from); const bar = this.contentEl.createDiv({ cls: 'worldkeep-bar', attr: { role: 'status' } }); bar.hide();
    this.editor = this.addChild(new Editor(this.plugin.world, this.live, bar, () => this.plugin.settled()));
    void this.plugin.world.state().then(s => { if (!s.setup.map && !this.app.vault.getFileByPath(SETUP)) this.editor.blank(); }, () => {});
    topBar(this, this.plugin.world, 'world', [{ icon: 'map-pin', name: 'New pin', run: () => void this.editor.newPin() }, { icon: 'spline', name: 'New path', run: () => void this.editor.newPath() }, { icon: 'orbit', name: 'New world', run: () => void this.editor.newWorld() }]);
    // Once a place has a map of its own, the maps are named over this one, to go from one to another.
    this.crumbs = this.contentEl.createDiv({ cls: 'worldkeep-crumbs', attr: { role: 'navigation', 'aria-label': 'Maps' } }); this.contentEl.prepend(this.crumbs); this.register(this.plugin.world.listen(() => void this.name())); void this.name();
  }
}
class TimelineView extends LiveView {
  get kind(): Kind { return 'timeline'; }
  protected ready(): void {
    topBar(this, this.plugin.world, 'timeline', [{ icon: 'flag', name: 'New event', run: () => void this.plugin.newEvent() }, { icon: 'calendar-plus', name: 'New day', run: () => void this.plugin.newDay() }]); this.live.keep = this.plugin.line;
  }
}

export default class Worldkeep extends Plugin {
  world!: World;
  /** What is remembered between sittings. `pictures` is what each of the globe's pictures was made from, and `town` the place last looked at. */
  private kept: { pictures: Kept; town?: string; on?: Partial<On>; ribbon?: string[]; /** The folders new notes go in. */ homes?: Homes; /** Whether moving the maps and tokens was put off. */ stay?: boolean; /** Whether Obsidian's side strip was seen to. */ strip?: boolean } = { pictures: {} };
  /** Where the timeline was left, for when one comes back to it. */
  readonly line: { back?: unknown } = {};
  /** The world or the calendars, whichever was looked at last, and where it was left if it was closed. */
  private last?: LiveView; story?: Shared;
  private draft: Draft = { text: '', event: '', tags: [] };
  /** Renames are dealt with one at a time, as a folder's notes all come at once. */
  private renames: Promise<void> = Promise.resolve();

  async onload(): Promise<void> {
    this.kept = Object.assign({ pictures: {} }, await carryOver(this.app, await this.loadData())); useHomes(this.kept.homes); for (const [k, i] of Object.entries(BRANDS)) addIcon(`wb-${k}`, i); addIcon('dragon-eye', EYE); addIcon('little-chest', CHEST); addIcon('open-book', BOOK); for (const [k, i] of Object.entries(ICONS)) addIcon(`wb-${k}`, `<path transform="scale(4.1667)" d="${i.path}" fill="currentColor" stroke="none"/>`);
    this.world = this.addChild(new World(this.app, () => this.kept.pictures, pictures => this.saveData(this.kept = { ...this.kept, pictures }), () => this.on));
    const icon = (f: Feature, name: string, title: string, run: () => void) => { (this.icons[f] ??= []).push(this.addRibbonIcon(name, title, run)); };
    // A command of something that is turned off isn't offered.
    const command = (f: Feature, c: { id: string; name: string; callback: () => void }) => { this.addCommand({ id: c.id, name: c.name, checkCallback: ask => { if (!this.on[f]) return false; if (!ask) c.callback(); return true; } }); };
    for (const kind of ['globe', 'timeline'] as const) {
      const v = VIEWS[kind];
      this.registerView(v.type, leaf => kind === 'globe' ? new GlobeView(leaf, this) : new TimelineView(leaf, this));
      // The button keeps the name Obsidian knows its place by, and only shows another.
      icon(kind === 'globe' ? 'world' : 'timeline', v.icon, kind === 'globe' ? 'Open the world' : 'Open the timeline', () => void this.show(kind)); if (kind === 'timeline') setTooltip(this.icons.timeline![0]!, 'Open the calendars', { placement: 'right' });
      if (kind === 'timeline') icon('timeline', 'flag', 'Open the days and events', () => void this.reveal(EVENTS_VIEW));
      command(kind === 'globe' ? 'world' : 'timeline', { id: `open-${kind}`, name: `Open the ${v.name.toLowerCase()}`, callback: () => void this.show(kind) });
    }
    const timeline = (kind: string, name: string, day?: number) => void this.show('timeline').then(v => v?.live.with(p => p.only(kind, name, day)));
    const settings = () => { const { setting } = this.app as any; setting.open(); setting.openTabById(this.manifest.id); };
    const globe = () => this.show('globe').then(v => v as GlobeView | undefined), at = async (path: string) => { const { index, pins } = await this.world.state(), l = everywhere(pins, index).filter(p => p.path === path); return l.some(p => !p.on) ? undefined : l[0]?.on; };
    this.world.ways = {
      settings: f => void this.settingsOf(f), timeline, session: () => void sessions().then(v => (v as SessionsView).choose('')), event: () => void this.newEvent(), day: () => void this.newDay(),
      place: path => void at(path).then(async on => { const v = await globe(); v?.turnTo(on); await v?.live.with(p => p.visit(path)); }), page: path => void places().then(v => (v as PlacesView).seek(path)),
      map: on => void globe().then(v => v?.turnTo(on)), pin: (path, on) => void globe().then(async v => { v?.turnTo(on); await v?.live.with(() => void v.editor.place(path)); }),
    };
    const drafts = new Map<string, SessionDraft>(), sessions = () => this.reveal(SESSIONS_VIEW);
    this.registerView(SESSIONS_VIEW, leaf => new SessionsView(leaf, this.world, drafts, { timeline, settled: () => this.settled() }));
    // The button keeps the name Obsidian knows its place by, and only shows another.
    icon('sessions','swords', 'Open the sessions', () => void sessions()); setTooltip(this.icons.sessions![0]!, 'Open the campaigns and sessions', { placement: 'right' }); command('sessions', { id: 'open-sessions', name: 'Open the campaigns and sessions', callback: () => void sessions() });
    command('sessions', { id: 'new-campaign', name: 'New campaign or one shot', callback: () => void sessions().then(v => (v as SessionsView).add()) });
    command('sessions', { id: 'new-player', name: 'New player', callback: () => void sessions().then(v => (v as SessionsView).enlist()) });
    command('sessions', { id: 'new-session', name: 'New session', callback: () => void sessions().then(v => (v as SessionsView).choose('')) });
    const statistics = () => this.reveal(STATISTICS_VIEW); this.registerView(STATISTICS_VIEW, leaf => new StatisticsView(leaf, this.world));
    icon('statistics','bar-chart-3', 'Open the statistics', () => void statistics()); command('statistics', { id: 'open-statistics', name: 'Open the statistics', callback: () => void statistics() });
    const beast = { now: fresh() }, beasts = () => this.reveal(BEASTS_VIEW), session = (path: string) => void sessions().then(v => (v as SessionsView).choose(path));
    this.registerView(BEASTS_VIEW, leaf => new BeastsView(leaf, this.world, beast, session));
    icon('beasts','dragon-eye', 'Open the beasts and goals', () => void beasts()); command('beasts', { id: 'open-beasts', name: 'Open the beasts and goals', callback: () => void beasts() });
    command('beasts', { id: 'new-beast', name: 'New beast or goal', callback: () => void beasts().then(v => (v as BeastsView).add()) });
    const cast = () => this.reveal(CHARACTERS_VIEW), follow = (name: string) => void this.show('globe').then(v => v?.live.with(p => p.follow(name)));
    this.registerView(CHARACTERS_VIEW, leaf => new CharactersView(leaf, this.world, {
      follow, timeline,
      beast: path => void beasts().then(v => (v as BeastsView).seek(path)), settled: () => this.settled(),
    }));
    icon('characters','users', 'Open the characters', () => void cast()); command('characters', { id: 'open-characters', name: 'Open the characters', callback: () => void cast() });
    command('characters', { id: 'new-character', name: 'New character', callback: () => void cast().then(v => (v as CharactersView).add()) });
    for (const [f, type, View, sign, one] of [['items', ITEMS_VIEW, ItemsView, 'little-chest', 'item'], ['lore', LORE_VIEW, LoreView, 'open-book', 'lore']] as const) {
      const at = () => this.reveal(type).then(v => v as ThingsView); this.registerView(type, leaf => new View(leaf, this.world, { follow, timeline, settled: () => this.settled() }));
      icon(f, sign, `Open the ${f}`, () => void at()); command(f, { id: `open-${f}`, name: `Open the ${f}`, callback: () => void at() });
      command(f, { id: `new-${one}`, name: `New ${one}`, callback: () => void at().then(v => v.add()) });
    }
    const folds = new Set<string>(), factions = () => this.reveal(FACTIONS_VIEW).then(v => v as FactionsView); this.registerView(FACTIONS_VIEW, leaf => new FactionsView(leaf, this.world, { follow, timeline, settled: () => this.settled() }, folds));
    icon('factions', 'crown', 'Open the factions', () => void factions()); command('factions', { id: 'open-factions', name: 'Open the factions', callback: () => void factions() }); command('factions', { id: 'new-faction', name: 'New faction', callback: () => void factions().then(v => v.add()) });
    const desk: Desk = { open: new Set(), drafts: new Map() }, places = () => this.reveal(PLACES_VIEW);
    this.registerView(PLACES_VIEW, leaf => new PlacesView(leaf, this.world, desk, () => this.settled()));
    icon('places','map-pinned', 'Open the places', () => void places()); command('places', { id: 'open-places', name: 'Open the places', callback: () => void places() });
    command('places', { id: 'add-place', name: 'New place', callback: () => void places().then(v => (v as PlacesView).add()) });
    command('places', { id: 'new-place', name: 'New shop', callback: () => void places().then(v => (v as PlacesView).add(undefined, 'shop')) });
    command('world', { id: 'world-settings', name: 'World settings', callback: () => void this.settingsOf('world') });
    for (const f of ['characters', 'factions', 'items', 'lore', 'sessions', 'beasts', 'places'] as const) command(f, { id: `${f}-settings`, name: FEATURES[f].settings, callback: () => void this.settingsOf(f) });
    command('world', { id: 'new-pin', name: 'New pin on the map', callback: () => void this.show('globe').then(v => (v as GlobeView | undefined)?.editor.newPin()) });
    command('world', { id: 'make-pictures', name: 'Make the world’s pictures again', callback: () => void this.world.remake().catch(e => new Notice(String(e.message ?? e))) });
    command('timeline', { id: 'new-entry', name: 'Write about a day', callback: () => void this.newEntry() });
    this.registerView(EVENTS_VIEW, leaf => new EventsView(leaf, this.world, day => void this.show('timeline').then(v => { if (day != null) void v?.live.refresh(day); })));
    command('timeline', { id: 'open-events', name: 'Open the days and events', callback: () => void this.reveal(EVENTS_VIEW) });
    command('timeline', { id: 'new-event', name: 'New event', callback: () => { const v = this.app.workspace.getActiveViewOfType(EventsView); if (v) v.add(); else void this.newEvent(); } });
    command('timeline', { id: 'calendars', name: 'Calendar settings', callback: () => void this.editCalendars() });
    command('timeline', { id: 'new-day', name: 'New day', callback: () => { const v = this.app.workspace.getActiveViewOfType(EventsView); if (v) v.addDay(); else void this.newDay(); } });
    this.addCommand({ id: 'website', name: 'Get the website ready', callback: () => void website(this.app, this.world) });
    // Obsidian leaves any tab that isn't a note for the last note when Escape is pressed, even if that only closed a menu or a card. Worldkeep's tabs stay.
    this.registerDomEvent(document, 'keydown', e => { if (e.key === 'Escape' && this.app.workspace.getActiveViewOfType(ItemView)?.getViewType().startsWith('worldkeep-')) e.preventDefault(); });
    this.addSettingTab(new SettingsPage(this)); this.addCommand({ id: 'connect', name: 'Connect Worldkeep to AI', callback: settings }); this.addCommand({ id: 'settings', name: 'Choose what Worldkeep does', callback: settings });
    this.app.workspace.onLayoutReady(() => { void takeOver(this.app); void adoptMoon(this.world).catch(e => console.error('Worldkeep', e)); this.arrange(); this.fit(); this.showStrip(); if (Platform.isDesktop && !this.kept.stay && canMove(this.app)) offerMove(this.app, () => void this.moveAssets(), () => void this.saveData(this.kept = { ...this.kept, stay: true })); });
    this.addCommand({ id: 'move-assets', name: 'Move the maps and tokens to the Worldkeep folder', checkCallback: ask => { if (!canMove(this.app)) return false; if (!ask) void this.moveAssets(); return true; } });
    this.register(followPage(this.app, this.world));
    plans(this, this.world); tags(this, this.world);
    this.registerEvent(this.app.vault.on('rename', (file, from) => { this.renames = this.renames.then(() => this.renamed(file, from)); }));
    this.registerEvent(this.app.workspace.on('css-change', () => dress()));
    // The world and the calendars go on from where the other was left.
    this.registerEvent(this.app.workspace.on('active-leaf-change', leaf => { const v = leaf?.view; if (!(v instanceof LiveView)) return; const s = this.last && this.last !== v ? this.last.live?.shared ?? this.story : undefined; this.last = v; if (s && v.live) void v.live.share(s); }));
    // In a note, Obsidian only shows Worldkeep's plain stand-in, as scripts don't run there. The real one takes its place.
    this.registerMarkdownPostProcessor((el, ctx) => {
      for (const kind of ['globe', 'timeline'] as const) if (this.on[kind === 'globe' ? 'world' : 'timeline'])
        el.querySelectorAll<HTMLElement>(`.wb-${kind}`).forEach(holder => ctx.addChild(new Live(this.world, holder, kind, false)));
    });
  }

  /** Obsidian hides its side strip in a new vault, and this plugin's buttons with it. So it is shown once, and after that it is the person's own choice. Plugins aren't promised this setting, so it may be gone one day. */
  private showStrip(): void {
    if (!Platform.isDesktopApp || this.kept.strip) return; const v = this.app.vault as any; void this.saveData(this.kept = { ...this.kept, strip: true });
    try { if (v.getConfig('showRibbon') !== false) return; v.setConfig('showRibbon', true); new Notice('Worldkeep’s buttons are in the strip on the left, so it is now shown. You can hide it again in Obsidian’s settings, under Appearance.', 12_000); } catch { /* It stays as it was. */ }
  }
  /** What the pictures were made from goes along, or they would all be made again. */
  private moveAssets(): Promise<void> { return moveAssets(this.app, this.world, async (from, to) => { const pictures = { ...this.kept.pictures }; for (const [k, v] of Object.entries(pictures)) if (k.startsWith(from + '/')) pictures[to + k.slice(from.length)] = v; await this.saveData(this.kept = { ...this.kept, pictures }); }); }
  private icons: Partial<Record<Feature, HTMLElement[]>> = {};
  /** Which features are turned on. */
  get on(): On { return turned(this.kept.on); }
  async turnFeature(f: Feature, on: boolean): Promise<void> { this.kept = { ...this.kept, on: { ...this.kept.on, [f]: on } }; await this.saveData(this.kept); this.fit(); this.world.again(); }
  /** Another computer may have changed them. */
  async onExternalSettingsChange(): Promise<void> { this.kept = Object.assign({ pictures: {} }, await this.loadData()); useHomes(this.kept.homes); this.fit(); this.world.again(); }
  /** Puts the buttons at the side in order, if there are any that weren't there before. */
  private arrange(): void {
    const r = (this.app.workspace as any).leftRibbon as { items?: { id: string }[]; onChange?(save: boolean): void } | undefined, own = this.manifest.id + ':'; if (!Array.isArray(r?.items) || !r.onChange) return;
    const name = (x: { id: string }) => x.id.startsWith(own) ? x.id.slice(own.length) : undefined, names = r.items.map(name).filter((n): n is string => n != null), known = this.kept.ribbon; if (known && names.every(n => known.includes(n))) return;
    r.items.splice(0, r.items.length, ...arranged(r.items, name, known)); r.onChange(true); void this.saveData(this.kept = { ...this.kept, ribbon: names });
  }
  /** Shows the buttons of what is on, and closes the tabs of what is off. */
  private fit(): void {
    const on = this.on, tabs: Record<Feature, string[]> = { world: [VIEWS.globe.type], timeline: [VIEWS.timeline.type, EVENTS_VIEW], characters: [CHARACTERS_VIEW], factions: [FACTIONS_VIEW], items: [ITEMS_VIEW], lore: [LORE_VIEW], sessions: [SESSIONS_VIEW], statistics: [STATISTICS_VIEW], beasts: [BEASTS_VIEW], places: [PLACES_VIEW] };
    for (const f of ALL_FEATURES) { this.icons[f]?.forEach(i => i.toggleClass('wb-off', !on[f])); if (!on[f]) for (const t of tabs[f]) this.app.workspace.detachLeavesOfType(t); }
  }

  /** Waits until pins have followed the notes that were just renamed. */
  settled(): Promise<void> { return this.renames; }

  /** A renamed note keeps its pins, just as it keeps its links. */
  private async renamed(file: TAbstractFile, from: string): Promise<void> {
    if (!(file instanceof TFile) || file.extension !== 'md' || !from.endsWith('.md')) return;
    const pins = this.app.vault.getFileByPath(PINS), bare = (p: string) => p.slice(0, -3);
    try {
      const notes = this.app.vault.getMarkdownFiles().map(f => bare(f.path));
      // So do the paths drawn on its own map.
      for (const f of this.app.vault.getFiles()) if (f.extension === 'html' && f.path.startsWith(LAYERS)) { const of = layerOf(await this.app.vault.cachedRead(f)), now = of != null && follow([{ name: '', at: [0, 0], in: of }], bare(from), bare(file.path), notes)?.[0]?.in; if (now) await this.app.vault.process(f, text => layerFor(now, text)); }
      if (pins && follow(read(await this.app.vault.read(pins)), bare(from), bare(file.path), notes))
        await this.app.vault.process(pins, text => { const now = follow(read(text), bare(from), bare(file.path), notes); return now ? write(now) : text; });
    } catch (e) { console.error('Worldkeep', e); new Notice(`Worldkeep couldn't update the pin of ${file.basename}. ${e instanceof Error ? e.message : ''}`); }
  }

  /** The day last written about, unless the calendars have changed since. */
  private get lately(): WorldDate | undefined { if (this.counted !== calendars()) { this.counted = calendars(); this.draft.date = undefined; } return this.draft.date; }
  private counted: unknown;
  /** Opens the settings of one of the features, wherever one is. */
  async settingsOf(f: Feature): Promise<void> {
    if (f === 'world') { const v = await this.show('globe'); await (v as GlobeView | undefined)?.editor.settings(); return; }
    if (f === 'timeline') return this.editCalendars();
    const keep = async (homes: Homes) => { await this.saveData(this.kept = { ...this.kept, homes }); useHomes(homes); this.world.again(); };
    if (f === 'factions') {
      new FactionsCard(this.app, await this.world.state(), async (list, home) => {
        const { index } = await this.world.state(), was = { ...homes() }, to = new Map(list.filter(t => t.was && t.was !== t.type.trim()).map(t => [t.was!.toLowerCase(), t.type.trim()])), notes = index.labelled('factions').flatMap(p => { const text = index.text(p), n = to.get(kindOf(text)); return n ? [{ path: p + '.md', before: text, after: setting('kind', n, text) }] : []; });
        const undo = await apply(this.app, [{ path: FACTIONS_FILE, before: await current(this.app, FACTIONS_FILE), after: writeFactionTypes(list) }, ...notes], 'The types of factions are as they were.'), now = { ...was, factions: home || undefined }; if (!home) delete now.factions; await keep(now);
        told('Saved the faction settings.', async () => { const t = await undo(); await keep(was); return t; });
      }).open(); return;
    }
    if (f !== 'places') { new HomesCard(this.app, f === 'statistics' ? 'sessions' : f, (await this.world.state()).index, async h => { await keep(h); told('Saved the settings.'); }).open(); return; }
    try {
      new KindsCard(this.app, await this.world.state(), async (list, home) => {
        const { index } = await this.world.state(), was = { ...homes() }, type = (p: string) => (property('type', index.text(p)) ?? '').replace(/["']/g, '').toLowerCase(), to = new Map(list.filter(t => t.was && t.was !== t.type.trim()).map(t => [t.was!.toLowerCase(), t.type.trim()]));
        const notes = index.places.flatMap(p => { const n = to.get(type(p)); return n ? [{ path: p + '.md', before: index.text(p), after: setting('type', n, index.text(p)) }] : []; });
        const undo = await apply(this.app, [{ path: PLACES_FILE, before: await current(this.app, PLACES_FILE), after: writeTypes(list) }, ...notes], 'The types of places are as they were.'), now = { ...was, places: home || undefined }; if (!home) delete now.places; await keep(now);
        told('Saved the place settings.', async () => { const t = await undo(); await keep(was); return t; });
      }).open();
    } catch (e) { console.error('Worldkeep', e); new Notice(e instanceof Error ? e.message : 'The places can’t be read.'); }
  }
  async editCalendars(): Promise<void> {
    try {
      const state = await this.world.state(); if (state.unread) throw new Error(state.unread);
      new CalendarCard(this.app, state, async list => {
        const { index } = await this.world.state(), undo = await apply(this.app, settled(list, index, await current(this.app, CALENDAR_FILE)), 'The calendars are as they were.'); told(list.length > 1 ? 'Saved the calendars.' : 'Saved the calendar.', undo);
      }).open();
    } catch (e) { console.error('Worldkeep', e); new Notice(e instanceof Error ? e.message : 'The calendars can’t be read.'); }
  }
  async newDay(): Promise<void> {
    try {
      const state = await this.world.state();
      new DayCard(this.app, state, free(this.lately ?? latest(state), state), {}, async (date, was, now, name) => {
        const x = await keepDay(this.app, this.world, state.index, date, was, now, name); this.draft.date = date; told(x.text, x.undo);
        for (const l of this.app.workspace.getLeavesOfType(VIEWS.timeline.type)) if (l.view instanceof TimelineView) void l.view.live.refresh(date.number);
      }).open();
    } catch (e) { console.error('Worldkeep', e); new Notice(e instanceof Error ? e.message : 'The days can’t be read.'); }
  }

  async newEvent(): Promise<void> {
    try {
      const state = await this.world.state(), was = blankEvent(state, this.lately);
      new EventCard(this.app, state, was, 'New Event', async now => {
        const { index } = await this.world.state(), name = called(now, index); asText(this.app);
        const undo = await apply(this.app, saved(was, now, index), `${name} is gone again.`); this.draft.date = now.start; told(`Made ${name}.`, undo);
        for (const l of this.app.workspace.getLeavesOfType(VIEWS.timeline.type)) if (l.view instanceof TimelineView) void l.view.live.refresh(now.start?.number);
      }).open();
    } catch (e) { console.error('Worldkeep', e); new Notice(e instanceof Error ? e.message : 'The events can’t be read.'); }
  }
  /** Writes about a day, in the note it has or a new one. */
  async newEntry(): Promise<void> {
    try {
      const state = await this.world.state(); if (!state.line) throw new Error(state.problem); void this.lately;
      new EntryCard(this.app, state, this.draft, async d => {
        const { index } = await this.world.state();
        const undo = await apply(this.app, [written(d.text, d.date, d.tags, d.event, index)], `${d.date.title} is as it was.`);
        this.draft = { date: d.date, text: '', event: '', tags: [] }; told(`Saved ${d.date.title}.`, undo);
        for (const l of this.app.workspace.getLeavesOfType(VIEWS.timeline.type)) if (l.view instanceof TimelineView) void l.view.live.refresh(d.date.number);
      }).open();
    } catch (e) { console.error('Worldkeep', e); new Notice(e instanceof Error ? e.message : 'The timeline can’t be read.'); }
  }

  /** Goes to the tab that is open already, or opens one. */
  private async reveal(type: string): Promise<View> {
    const { workspace } = this.app; let leaf = workspace.getLeavesOfType(type)[0];
    if (!leaf) { leaf = workspace.getLeaf('tab'); await leaf.setViewState({ type, active: true }); }
    await workspace.revealLeaf(leaf); workspace.setActiveLeaf(leaf, { focus: true }); return leaf.view;
  }
  private async show(kind: Kind): Promise<LiveView | undefined> { const v = await this.reveal(VIEWS[kind].type); return v instanceof LiveView ? v : undefined; }
}
