// The vault as Worldkeep sees it, read afresh whenever something in it changes.
import { App, Component, TAbstractFile, TFile } from 'obsidian';
import { Feature, On, turned } from './world/features';
import { FACTIONS_FILE, readFactionTypes, useFactionTypes } from './world/factions';
import { PLACES_FILE, readTypes, useTypes } from './world/kinds';
import { CALENDAR_FILE, hasOld, readCalendars, use } from './world/calendar';
import { Kept, Maker } from './maps/maker';
import { mapFile } from './world/files';
import { Globe, load as loadGlobe, nameOf, sources } from './world/globe';
import { girth, innerOf, setupOf, worldly } from './world/atlas';
import { Index, last } from './world/index';
import { SKY, moonLayer, skyFile } from './sky';
import { LAYERS, settle } from './world/assets';
import { Layer, layerOf, readLayer } from './world/layers';
import { moonsOf } from './world/moons';
import { PINS, Pin as Filed, read } from './world/pins';
import { SETUP, Setup, plain, readSetup } from './world/setup';
import { shader } from './world/shade';
import { Timeline, load as loadTimeline } from './world/timeline';

/** The vault at one moment. `line` is missing, and `problem` says why, if the timeline can't be read. `unread` is what is wrong with the file of its calendars, if something is. `on` says which features are turned on. `setup` is what the world is like, and `tall` how high its map is for its width. */
export interface State { index: Index; setup: Setup; tall: number; line?: Timeline; problem?: string; unread?: string; on: On; pins: Filed[]; /** The world, or the map of a place. */ globe(on?: string): Promise<Globe> }

/** Where one can go from any page: the settings of a feature, the timeline, the map and a new session. */
export interface Ways { settings(of: Feature): void; timeline(kind: string, name: string, day?: number): void; /** Shows a place on the map it is on, the page of a place, or a place's own map. */ place(path: string): void; page(path: string): void; map(path?: string): void; /** Asks where on a map a place goes. */ pin(path: string, on?: string): void; session(): void; event(): void; day(): void }
export class World extends Component {
  ways!: Ways;
  private texts = new Map<string, { stamp: string; text: string }>();
  private made = new Map<string, { stamp: string; url: string }>();
  private listeners = new Set<() => void>();
  private version = 0;
  private known?: { version: number; state: Promise<State> };
  private timer = 0;
  private shades;
  /** The vault as it was last read. */
  latest?: Index;
  private shapes = new Map<string, number>();

  readonly maker: Maker;
  constructor(readonly app: App, kept: () => Kept, keep: (k: Kept) => Promise<void>, readonly on: () => On = () => turned()) { super(); this.shades = shader(app); this.maker = new Maker(app, kept, keep); }

  onload(): void {
    // Obsidian says "create" for every file while it starts, so it is only listened to once that is over.
    this.app.workspace.onLayoutReady(() => {
      const { vault } = this.app;
      this.registerEvent(vault.on('modify', f => this.changed(f))); this.registerEvent(vault.on('create', f => this.changed(f)));
      this.registerEvent(vault.on('delete', f => this.changed(f))); this.registerEvent(vault.on('rename', f => this.changed(f)));
    });
  }
  onunload(): void { window.clearTimeout(this.timer); this.maker.stop(); this.listeners.clear(); for (const m of this.made.values()) URL.revokeObjectURL(m.url); }

  private changed(f: TAbstractFile): void {
    if (f instanceof TFile && !/^(md|json|html|png|jpe?g|webp|gif|pdf)$/i.test(f.extension)) return;
    this.version++;
    // While someone types, Obsidian saves every couple of seconds. A short wait lets a few changes go together.
    window.clearTimeout(this.timer); this.timer = window.setTimeout(() => this.listeners.forEach(l => l()), 600);
  }
  /** Has everything look again, as when a feature is turned on or off. */
  again(): void { this.version++; this.listeners.forEach(l => l()); }
  /** Calls back a moment after anything changes. Gives a way to stop. */
  listen(l: () => void): () => void { this.listeners.add(l); return () => this.listeners.delete(l); }

  /** The vault as it is now. It is only read again if something changed. */
  state(): Promise<State> {
    if (this.known?.version !== this.version) { const known = { version: this.version, state: this.read() }; this.known = known; known.state.catch(() => { if (this.known === known) this.known = undefined; }); }
    return this.known!.state;
  }
  private async read(): Promise<State> {
    const files: string[] = [], texts = new Map<string, string>(), old = this.texts, now: typeof old = new Map(), stamp = (f: TFile) => `${f.stat.mtime} ${f.stat.size}`;
    await Promise.all(this.app.vault.getFiles().map(async f => {
      if (f.extension !== 'md') { files.push(f.path.normalize('NFC')); return; }
      const p = f.path.slice(0, -3).normalize('NFC'), had = old.get(p), one = had?.stamp === stamp(f) ? had : { stamp: stamp(f), text: await this.app.vault.cachedRead(f) };
      now.set(p, one);
    }));
    for (const [p, t] of now) texts.set(p, t.text);
    this.texts = now;
    settle(files);
    // Every date is read and written with the vault's own calendars.
    const cal = this.app.vault.getFileByPath(CALENDAR_FILE); let unread: string | undefined;
    try { use(readCalendars(cal ? await this.app.vault.read(cal) : undefined, () => hasOld(texts.values()))); } catch (e) { unread = e instanceof Error ? e.message : String(e); }
    const orders = this.app.vault.getFileByPath(FACTIONS_FILE); try { useFactionTypes(readFactionTypes(orders ? await this.app.vault.read(orders) : undefined)); } catch (e) { console.error('Worldkeep', e); useFactionTypes(); }
    const sorts = this.app.vault.getFileByPath(PLACES_FILE); try { useTypes(readTypes(sorts ? await this.app.vault.read(sorts) : undefined)); } catch (e) { console.error('Worldkeep', e); useTypes(); }
    const index = this.latest = new Index(texts, files.sort()), file = this.app.vault.getFileByPath(PINS); let line: Timeline | undefined, problem: string | undefined;
    const on = this.on();
    if (!on.timeline) problem = 'Calendars are turned off in Worldkeep’s settings.'; else if (unread) problem = unread; else try { line = loadTimeline(index); } catch (e) { problem = e instanceof Error ? e.message : String(e); }
    const pins = file ? read(await this.app.vault.read(file)) : [], about = this.app.vault.getFileByPath(SETUP); let setup = plain(), wrong: unknown;
    try { setup = readSetup(about ? await this.app.vault.read(about) : undefined, index.files); } catch (e) { wrong = e; }
    // The world is a place like any other, and its note says what its map is.
    setup = worldly(setup, index);
    const moons = on.world ? moonsOf(index, setup.km, index.world, setup) : [], there = (p: string) => ({ s: line?.began.get(p), e: line?.ceased.get(p) });
    // Someone can also have a layer of their own that draws a moon, which takes 30 days.
    if (line && on.world) { if (moons.length) line.page.moons = moons.map(m => ({ n: m.name, d: m.days, o: m.ahead, ...there(m.path) })); else if ((await Promise.all(this.layerFiles().map(f => this.app.vault.cachedRead(f)))).some(t => /\bsky\s*\(/.test(t) && /\bmoon\b/.test(t))) line.page.moons = [{ d: 30, o: 0 }]; }
    const globes = new Map<string | undefined, Promise<Globe>>(), tall = setup.shape === 'flat' && setup.map ? await this.tall(setup.map) : 0.5;
    return { index, setup, tall, line, problem, unread, on, pins, globe: on => { const had = globes.get(on); if (had) return had; const now = on ? this.inner(on, index, setup, pins, line) : (async () => { if (wrong) throw wrong; void this.maker.refresh(sources(setup)); const layers = await this.readLayers(index); if (setup.shape === 'globe') layers.push(...await this.above(index, setup, index.world, line)); const shade = await this.shades(setup); return loadGlobe(index, pins, line, layers, shade, setup, tall); })(); globes.set(on, now); return now; } };
  }
  /** The moons and worlds in the sky of a world, the furthest first. */
  private async above(index: Index, setup: Setup, of: string | undefined, line?: Timeline): Promise<Layer[]> {
    const out: Layer[] = [], km = girth(of, index, setup); for (const m of moonsOf(index, km, of, setup).reverse()) out.push(moonLayer(m, km, m.map ? await this.picture(m.map) : undefined, line?.began.get(m.path), line?.ceased.get(m.path), m.path === index.world ? setup.ocean : undefined)); return out;
  }
  private async inner(on: string, index: Index, setup: Setup, pins: Filed[], line?: Timeline): Promise<Globe> {
    const m = innerOf(on, index); if (!m) throw new Error(`${last(on)} has no map.`); const own = setupOf(m, setup); void this.maker.also(sources(own, nameOf(on))); const layers = await this.readLayers(index, on); if (m.world && m.globe) layers.push(...await this.above(index, setup, on, line)); return loadGlobe(index, pins, line, layers, await this.shades(own), own, await this.tall(m.map), on);
  }
  /** How high a picture is for its width. */
  async tall(path: string): Promise<number> {
    const f = this.app.vault.getFileByPath(path); if (!f) return 0.5;
    const key = `${path} ${this.stamp(path)}`, had = this.shapes.get(key); if (had) return had;
    const i = new Image(); i.src = this.app.vault.getResourcePath(f); await i.decode().catch(() => {}); const tall = i.naturalWidth ? i.naturalHeight / i.naturalWidth : 0.5; this.shapes.set(key, tall); return tall;
  }

  /** A picture's address for the page to draw with. A vault file's own address can't be used by the globe's graphics. */
  async picture(path: string): Promise<string | undefined> {
    const f = this.app.vault.getFileByPath(path); if (!f) return undefined;
    const stamp = `${f.stat.mtime} ${f.stat.size}`, had = this.made.get(path); if (had?.stamp === stamp) return had.url;
    const kind = f.extension.toLowerCase(), url = URL.createObjectURL(new Blob([await this.app.vault.readBinary(f)], { type: `image/${kind === 'jpg' ? 'jpeg' : kind}` }));
    this.made.set(path, { stamp, url }); return url;
  }
  /** A layer's picture by its name with any ending: beside the layers, the newest if there are several, or else one of the vault's maps. */
  async layerPicture(name: string, files: string[]): Promise<string | undefined> {
    if (name.startsWith('data:image/')) return name;
    let whole = name; try { whole = decodeURIComponent(name); } catch { /* not an address, but a name with a % in it */ }
    const plain = (s: string) => last(s).replace(/\.[^.]*$/, '').normalize('NFC').toLowerCase(), when = (p: string) => this.app.vault.getFileByPath(p)?.stat.mtime ?? 0;
    const near = files.filter(f => f.startsWith(LAYERS) && !f.slice(LAYERS.length).includes('/') && /\.(png|jpe?g|webp)$/i.test(f) && plain(f) === plain(whole)).sort((a, b) => when(b) - when(a))[0] ?? mapFile(name, files);
    return near ? this.picture(near) : undefined;
  }
  /** Changes when the file does. */
  stamp(path: string): string { const s = this.app.vault.getFileByPath(path)?.stat; return s ? `${s.mtime} ${s.size}` : ''; }
  /** Makes all of the globe's pictures again. */
  async remake(): Promise<void> { const s = await this.state(); await this.maker.refresh(sources(s.setup), true); }
  layerFiles(): TFile[] { return this.app.vault.getFiles().filter(f => f.extension.toLowerCase() === 'html' && f.path.startsWith(LAYERS) && !f.path.slice(LAYERS.length).includes('/')); }
  /** The layers of the world's map, or of a place's own, by their paths. Those of a place's map say so themselves. */
  async layersOf(index: Index, on?: string, fresh = false): Promise<Map<string, string>> {
    const all = await Promise.all((on ? this.app.vault.getFiles().filter(f => f.extension.toLowerCase() === 'html' && f.path.startsWith(LAYERS)) : this.layerFiles()).map(async f => [f.path, await (fresh ? this.app.vault.read(f) : this.app.vault.cachedRead(f))] as [string, string]));
    return new Map(all.filter(([, t]) => { const place = layerOf(t); return on ? place != null && index.find(place) === on : place == null; }));
  }
  private async readLayers(index: Index, on?: string): Promise<Layer[]> {
    const note = (n: string) => index.all.find(p => (index.isLore(p) || index.isFaction(p)) && last(p) === n);
    const files = await this.layersOf(index, on);
    // Another world has the same sky.
    if (on && index.isWorld(on)) for (const [p, t] of await this.layersOf(index)) if (SKY.some(s => skyFile(s.name) === p)) files.set(p, t);
    const all = await Promise.all([...files].map(([path, text]) => readLayer(last(path).replace(/\.html$/i, '').normalize('NFC'), text, p => this.layerPicture(p, index.files), note)));
    return all.sort((a, b) => a.n.localeCompare(b.n, undefined, { numeric: true }));
  }
}
