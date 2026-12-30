// Editing on the globe: pins, places, paths and layers. Everything done can be undone from the bar under the globe.
import { ButtonComponent, Component } from 'obsidian';
import { askErase, erase } from './erase';
import { GoneCard, PinCard } from './forms';
import { PlaceCard, freshPlace, keepPlace, makePlace, makeTrade, onList } from './placing';
import type { Editing, Live } from './live';
import { WorldCard } from './setup';
import { SKY, Skies, skyFile } from './sky';
import type { World } from './world';
import { Change, apply, current } from './world/edits';
import { goesRound, innerOf, mapsFor, root } from './world/atlas';
import { Pin, nameOf, typeOf } from './world/globe';
import { MOON, WORLD, look, orderOf } from './world/kinds';
import { Problem, last } from './world/index';
import { LAYERS } from './world/assets';
import { layerFor, layersIn, readLayer } from './world/layers';
import { load as loadTimeline } from './world/timeline';
import { Ask, ask } from './world/paths';
import { PINS, Pin as Filed, Place, gone, naming, pinnedAt, read, without, write } from './world/pins';
import { Facts, Way, facts, worldNote } from './world/place';
import { SETUP, Setup, writeSetup } from './world/setup';

interface Fresh { said: string; undo: () => Promise<string> }
export class Editor extends Component implements Editing {
  private placing?: { place: Place; pin?: Pin; /** What was made just before, which goes with the pin when that is undone. */ fresh?: Fresh };
  private busy = false;
  private undoing?: () => Promise<string>;
  private doing: Promise<unknown> = Promise.resolve();

  /** `settled` waits until pins have followed any notes that were just renamed. */
  constructor(private world: World, private live: Live, private bar: HTMLElement, private settled: () => Promise<void>) { super(); live.editing = { edit: w => this.edit(w), placed: a => this.placed(a), save: (p, n) => this.save(p, n), path: a => this.path(a) }; live.held = () => !!this.placing || this.busy; }

  onload(): void { this.registerDomEvent(document, 'keydown', e => { if (e.key === 'Escape' && this.placing && !this.busy) this.cancel(); }); }

  private say(text = '', bad = false, button?: [string, () => void]): void {
    this.bar.empty(); this.bar.toggle(!!text); if (!text) return;
    this.bar.createSpan({ text, cls: bad ? 'wb-bad' : '' });
    if (button) new ButtonComponent(this.bar).setButtonText(button[0]).onClick(button[1]);
    if (!this.placing) new ButtonComponent(this.bar).setIcon('x').setTooltip('Close this message').onClick(() => this.say());
  }
  private wrong(e: unknown): void { if (!(e instanceof Problem)) console.error('Worldkeep', e); this.say(e instanceof Error ? e.message : String(e), true); }
  /** Does one thing at a time, and shows what came of it, with a button to undo it. */
  private run(what: () => Promise<{ said: string; undo?: () => Promise<string> }>, failed?: (e: unknown) => void): Promise<boolean> {
    if (this.busy) { this.say('Something else is being saved. Try again.', true); return Promise.resolve(false); }
    const now = this.one(what, failed); this.doing = now; return now;
  }
  private async one(what: () => Promise<{ said: string; undo?: () => Promise<string> }>, failed?: (e: unknown) => void): Promise<boolean> {
    this.busy = true;
    try {
      const { said, undo } = await what(); this.undoing = undo;
      this.say(said, false, undo ? ['Undo', () => void this.undo()] : undefined); await this.live.refresh(); return true;
    } catch (e) { failed?.(e); this.wrong(e); return false; } finally { this.busy = false; }
  }
  private async undo(): Promise<void> {
    const u = this.undoing; this.undoing = undefined;
    // It may be pressed while the globe is still catching up with what was done.
    await this.doing; if (u) await this.run(async () => ({ said: await u() }));
  }

  // Pins

  async newPin(): Promise<void> {
    // Something just done may still be showing on the globe. What is asked next waits for it.
    await this.doing;
    this.stop(); this.say();
    try { new PinCard(this.world.app, await this.world.state(), place => { this.placing = { place }; this.aim(); }, name => void this.newPlace(name), this.live.on).open(); } catch (e) { this.wrong(e); }
  }
  /** Makes a place, and then asks where it goes. */
  private async newPlace(name: string, kind?: string): Promise<void> {
    try { const s = await this.world.state(); const { on } = this.live; new PlaceCard(this.world.app, s, { ...freshPlace(kind ? undefined : on, kind), ...(kind === MOON && on && s.index.isWorld(on) ? { orbits: on } : {}), name }, async (now, words, made) => { const x = made ? await makeTrade(this.world, now, made) : await makePlace(this.world, now, words), { index } = await this.world.state(); if (mapsFor(x.path, index).includes(this.live.on)) void this.place(x.path, x); else this.unpinned({ ...x, moon: index.typeOf(x.path) === MOON && s.setup.shape === 'globe' }); }).open(); } catch (e) { this.wrong(e); }
  }
  /** Makes another world, or a moon, and shows it. In a vault without a world, it is the first one that is set up. */
  async newWorld(): Promise<void> {
    await this.doing; this.leave();
    try {
      const s = await this.world.state(); if (!s.index.world && !s.setup.map) return void this.settings();
      new PlaceCard(this.world.app, s, { ...freshPlace(undefined, WORLD), globe: true, km: s.setup.km }, async (now, words) => {
        const x = await makePlace(this.world, now, words), { index } = await this.world.state(), of = goesRound(x.path, index); this.undoing = x.undo;
        if (index.isWorld(x.path)) this.world.ways.map(x.path === index.world ? undefined : x.path); this.unpinned({ ...x, says: of ? `It goes round ${last(of)}.` : 'You are on it now.' });
      }, true).open();
    } catch (e) { this.wrong(e); }
  }
  /** Asks where a place goes on the map that is shown. */
  async place(path: string, fresh?: Fresh): Promise<void> {
    await this.doing; this.leave();
    try { const { index } = await this.world.state(); if (!index.has(path)) throw new Problem('That place isn’t in the vault any more.'); this.placing = { place: { path, name: last(path), type: typeOf(index.text(path)), within: '' }, fresh }; this.aim(); } catch (e) { this.wrong(e); }
  }
  private unpinned(f: Fresh & { moon?: boolean; says?: string }): void { this.undoing = f.undo; this.say(`${f.said} ${f.says ?? (f.moon ? 'It is in the sky.' : 'It has no pin yet.')}`, false, ['Undo', () => void this.undo()]); }
  private cancel(): void { const f = this.placing?.fresh; this.stop(); if (f) this.unpinned(f); else this.say(); }
  /** Lets go of what was being done, as when another map is shown. */
  leave(): void { this.stop(); this.say(); }
  private aim(): void {
    const { place, pin } = this.placing!; this.live.page.aim(true, pin ?? null);
    this.say(`Click where ${place.name} goes: the point of the pin marks the spot. You can still move about and zoom in.`, false, ['Cancel', () => { if (!this.busy) this.cancel(); }]);
  }
  private stop(): void { if (!this.placing) return; this.placing = undefined; this.live.page?.aim(false); }

  /** What the file of pins becomes, worked out from the file as it is now. */
  private async refiled(make: (pins: Filed[]) => Filed[]): Promise<Change> { const before = await current(this.world.app, PINS); return { path: PINS, before, after: write(make(before == null ? [] : read(before))) }; }

  placed([u, v]: [number, number]): void {
    const now = this.placing; if (!now || this.busy) return;
    const { place, pin, fresh } = now, [k, c] = look(place.type), shown: Pin = pin ? { ...pin, u, v } : { n: place.path ? nameOf(place.path) : place.name, p: place.path || undefined, k, o: orderOf(place.type), u, v, c };
    this.live.page.put(shown);
    void this.run(async () => {
      const { index } = await this.world.state(), { on } = this.live, pins = await this.refiled(l => pinnedAt(place, u, v, l, index, pin && { u: pin.u, v: pin.v }, on)), undo = await apply(this.world.app, [pins], pin ? 'The pin is back where it was.' : 'The pin is gone again.'); this.stop();
      return { said: `${place.name} is ${pin ? 'moved' : 'pinned'}.`, undo: fresh ? async () => { await undo(); return fresh.undo(); } : undo };
    }, () => this.live.page?.put(null)).then(ok => {
      // A place that begins later, or is over, would be gone again at once: the map goes to a day it is there.
      if (ok && place.path && this.live.page?.begin(place.path, u, v)) this.bar.firstElementChild?.append(' The map has moved to a day it is there.');
      // It can be tried again elsewhere.
      if (!ok && this.placing) this.bar.insertBefore(new ButtonComponent(createDiv()).setButtonText('Cancel').onClick(() => this.cancel()).buttonEl, null);
    });
  }

  edit(w: { do: string; n: string; p: string | null; k: number; u: number; v: number; c: string | null; t: string | null }): void {
    if (this.busy) { void this.doing.then(() => this.edit(w)); return; }
    if (w.do === 'new') return void this.newPin();
    if (w.do === 'layer') return this.addLayer();
    if (w.do === 'sky') return void this.settings();
    if (w.do === 'moon') return void this.newPlace('', MOON);
    if (w.do === 'open') { if (w.p) this.world.ways.map(w.p); return; }
    const pin: Pin = { n: w.n, p: w.p ?? undefined, k: w.k, u: w.u, v: w.v, c: w.c ?? undefined, t: w.t ?? undefined }, place: Place = { path: w.p ?? '', name: w.n, type: '', within: '' };
    this.stop(); this.say();
    if (w.do === 'move') { this.placing = { place, pin }; this.aim(); }
    if (w.do === 'change' && w.p) void this.change(w.p);
    if (w.do === 'delete') void this.away(place, pin);
  }
  /** Asks whether only the pin goes, or the place as well. One that is only a name is no more than its pin. */
  private async away(place: Place, pin: Pin): Promise<void> {
    if (!pin.p) { await this.unpin(place, pin); return; }
    try {
      const { index, pins } = await this.world.state(), name = last(pin.p), x = gone(pin.p, pins, index), some = (n: number, one: string, more: string) => n === 1 ? `1 ${one}` : `${n} ${more}`;
      const says = [`Deleting the place moves its note to the trash and takes away ${x.count > 1 ? `all ${x.count} of its pins${x.maps > 1 ? `, on ${x.maps} maps` : ''}` : 'its pin'}.`, ...(x.within.length ? [`${some(x.within.length, 'place that lies in it stays', 'places that lie in it stay')}.`] : []), ...(x.linked ? [`${some(x.linked, 'other note names it and is', 'other notes name it and are')} left as written.`] : [])];
      new GoneCard(this.world.app, name, says, all => all ? this.raze(pin.p!) : this.unpin(place, pin)).open();
    } catch (e) { this.wrong(e); }
  }
  private async raze(path: string): Promise<void> {
    let problem: unknown; await this.run(() => erase(this.world, path), e => { problem = e; });
    if (problem) { this.say(); throw problem; }
  }
  private async unpin(place: Place, pin: Pin): Promise<void> {
      this.live.page.hide(pin);
      await this.run(async () => {
        const { index } = await this.world.state(), undo = await apply(this.world.app, [await this.refiled(l => without(place, pin, l, index, this.live.on))], 'The pin is back.');
        return { said: `The pin of ${pin.n} is deleted.${pin.p ? ' Its note is still in the vault.' : ''}`, undo };
      }, () => this.live.page?.aim(false));
  }

  // Places

  private async change(path: string): Promise<void> {
    try { const s = await this.world.state(), was = facts(path, s.index), card = new PlaceCard(this.world.app, s, was, now => this.keep(now, was)); if (path !== s.index.world) card.away = () => void askErase(this.world, path, () => this.raze(path)).catch(e => this.wrong(e)); card.open(); } catch (e) { this.wrong(e); }
  }
  private async keep(now: Facts, was: Facts): Promise<void> {
    if (this.busy) throw new Problem('Something else is being saved. Try again.'); let problem: unknown;
    await this.run(() => keepPlace(this.world, this.settled, now, was), e => { problem = e; });
    if (problem) { this.say(); throw problem; }
  }

  // The world itself

  async settings(): Promise<void> {
    await this.doing; this.stop(); this.say();
    // Another world, or a moon, has its settings in its own card.
    try { const s = await this.world.state(), { on } = this.live; if (on && (s.index.isWorld(on) || s.index.typeOf(on) === MOON)) return void this.change(on); new WorldCard(this.world.app, this.world, s, await this.skies(), (now, sky, way) => this.settle(now, sky, way)).open(); } catch (e) { this.wrong(e); }
  }
  private async skies(): Promise<Skies> { const has: Skies = {}; for (const s of SKY) { const t = await current(this.world.app, skyFile(s.name)); has[s.name] = t == null ? undefined : t === s.html ? 'ours' : 'own'; } return has; }
  private async settle(now: Setup, sky: Set<string>, way?: Way): Promise<void> {
    const { app } = this.world; let problem: unknown;
    await this.run(async () => { const { index, setup } = await this.world.state(), above: Change[] = [];
      for (const s of SKY) { const path = skyFile(s.name), before = await current(app, path); if (sky.has(s.name) ? before == null : before === s.html) above.push({ path, before, after: sky.has(s.name) ? s.html : undefined }); }
      return { said: `${now.name || 'The world'} is saved.`, undo: await apply(app, [{ path: SETUP, before: await current(app, SETUP), after: writeSetup(now) }, ...worldNote(now, setup, index, root(index), way), ...above], 'The world is as it was.') }; }, e => { problem = e; });
    if (problem) { this.say(); throw problem; }
  }
  /** What a vault with no world yet is asked. */
  /** Says that there is no map yet, until there is one, whoever puts it there. */
  blank(): void {
    const stop = this.world.listen(() => void this.world.state().then(s => { if (!s.setup.map) return; stop(); if (/only sea so far/.test(this.bar.textContent ?? '')) this.say(); }, () => {})); this.register(stop);
    this.say('This world is only sea so far. Choose whether it is a globe or flat, how big it is, and its map.', false, ['World settings', () => void this.settings()]);
  }

  // Paths and layers

  async newPath(): Promise<void> { await this.doing; this.stop(); this.say(); this.live.page?.path(); }
  path(a: Ask): void {
    if (this.busy) { void this.doing.then(() => this.path(a)); return; }
    void this.run(async () => {
      const { on } = this.live, { index } = await this.world.state(), inner = on ? innerOf(on, index) : undefined, { changes, said } = await ask(a, await this.world.layersOf(index, on, true), inner && { place: naming(on!, index), tall: await this.world.tall(inner.map) });
      const undo = await apply(this.world.app, changes, 'The paths are as they were.'), s = await this.world.state();
      this.live.page?.pathed(JSON.parse(JSON.stringify((await s.globe(on)).layers.filter(l => l.w != null)))); return { said, undo };
    }, e => this.live.page?.pathed([], e instanceof Error ? e.message : String(e)));
  }
  private addLayer(): void {
    const i = createEl('input', { type: 'file', attr: { accept: '.html,image/*', multiple: 'true' } });
    i.onchange = () => void this.run(async () => {
      const files = Array.from(i.files ?? []), page = files.find(f => /\.html$/i.test(f.name)), { app } = this.world; if (!page) throw new Problem('Choose the layer’s HTML file. Any pictures it uses can be chosen along with it.');
      const name = page.name.replace(/\.html$/i, '').normalize('NFC'), text = await page.text(), pictures = files.filter(f => f !== page), { index } = await this.world.state(), bare = (s: string) => last(s).replace(/\.[^.]*$/, '').toLowerCase();
      const layer = await readLayer(name, text, async p => pictures.some(f => bare(f.name) === bare(p)) ? 'data:image/png;base64,' : this.world.layerPicture(p, index.files), () => undefined); if (layer.e) throw new Problem(`${name} wasn’t added. ${layer.e}. If it has one, choose it along with the layer.`);
      const { on } = this.live, own = on && naming(on, index), path = `${layersIn(own)}${name}.html`, undo = await apply(app, [{ path, before: await current(app, path), after: own ? layerFor(own, text) : text }], `${name} is as it was.`);
      for (const f of pictures) if (!app.vault.getFileByPath(LAYERS + f.name)) await app.vault.createBinary(LAYERS + f.name, await f.arrayBuffer());
      return { said: `${name} is now in the Layers list.`, undo };
    });
    i.click();
  }
  /** Saves a flat map that was drawn from the globe, asking where. */
  save(picture: string, name: string): void {
    const a = createEl('a', { attr: { download: `${name.replace(/[/\\:]/g, ' ')}.png`, href: URL.createObjectURL(new Blob([Uint8Array.from(atob(picture), c => c.charCodeAt(0))], { type: 'image/png' })) } });
    a.click(); window.setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
  }
}
