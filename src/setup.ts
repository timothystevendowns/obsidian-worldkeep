// The card with what the world itself is like: a globe or flat, its size, its sea and its map.
import { App, ButtonComponent } from 'obsidian';
import { Details } from './details';
import { Card, offers } from './forms';
import type { State, World } from './world';
import { last } from './world/index';
import { MapField } from './mapping';
import { orbitBox } from './placing';
import { centres, girth } from './world/atlas';
import { Way, facts } from './world/place';
import { SKY, Skies } from './sky';
import { LIMITS, Setup, pictures, plain, writeSetup } from './world/setup';

const EARTH = 40_075, count = (n: number): string => Math.round(n).toLocaleString('en');
export class WorldCard extends Card {
  private now: Setup; private tall: number; private drawn!: HTMLElement; private sizes!: HTMLElement; private about!: HTMLElement; private looks = 0; private sky = new Set<string>(); private had = '';
  constructor(app: App, private world: World, private state: State, private skies: Skies, private keep: (now: Setup, sky: Set<string>, way?: Way) => Promise<void>) {
    super(app, 'World settings', 'Save'); const { setup } = state; this.now = { ...setup, travel: setup.travel.map(t => ({ ...t })) }; this.tall = state.tall; const w = state.index.world; if (w) { const { orbits, far } = facts(w, state.index); this.way = { orbits, far }; this.came = JSON.stringify([orbits, far]); }
    // A world that has yet to be made begins with all of its sky.
    for (const s of SKY) if (skies[s.name] || !setup.map && !state.index.world) this.sky.add(s.name); this.had = SKY.filter(s => skies[s.name]).map(s => s.name).join();
  }
  /** What this world goes round itself, if it does. */
  private way: Way = {}; private came = '[null,null]'; private get turned(): boolean { return JSON.stringify([this.way.orbits, this.way.far]) !== this.came; }
  protected extra(foot: HTMLElement): void { new ButtonComponent(foot).setButtonText('Configure place types').setTooltip('Their pins, colours and order').onClick(() => this.world.ways.settings('places')); }
  protected fill(): void {
    this.field = new MapField(this.app, this.state.index.files, { label: 'Map of the whole world', hint: 'Or a picture in your vault', name: () => this.now.name.trim(), file: () => this.now.map, wide: () => this.now.shape === 'globe', set: f => { this.now.map = f; if (this.field.fresh) { this.tall = 0.5; this.say(); } else void this.measure(); this.map(); this.changed(); } });
    const d = this.now, change = () => this.changed(), list = this.body.createDiv({ cls: 'wb-list wb-block' }), first = list.createDiv({ cls: 'wb-character' }); this.drawn = first.createDiv({ cls: 'wb-own-map' }); const beside = first.createDiv();
    const n = beside.createEl('input', { type: 'text', cls: 'wb-wide wb-named', value: d.name, placeholder: 'What the world is called', attr: { 'aria-label': 'Name' } }); n.oninput = () => { d.name = n.value; change(); }; if (this.state.index.world) { n.disabled = true; n.setAttr('title', 'The world is a place too. Rename it in Places.'); }
    const two = beside.createDiv({ cls: 'wb-what' }).createDiv({ cls: 'wb-switch' }), put = () => two.querySelectorAll('button').forEach((b, i) => { const on = (d.shape === 'flat') === !!i; b.toggleClass('is-on', on); b.setAttr('aria-pressed', String(on)); });
    for (const [shape, t] of [['globe', 'Globe'], ['flat', 'Flat']] as const) { const b = two.createEl('button', { text: t }); b.onclick = () => { d.shape = shape; put(); this.map(); this.say(); all.sync('Sky'); change(); }; } put();
    const size = beside.createDiv({ cls: 'wb-across' }); this.sizes = size.createSpan(); const km = size.createEl('input', { type: 'number', value: String(Math.round(d.km)), attr: { min: LIMITS.km[0], max: LIMITS.km[1], step: 'any', 'aria-label': 'Size in kilometres' } }); size.createSpan({ text: 'km' }); this.about = beside.createDiv({ cls: 'wb-soft wb-small' }); km.oninput = () => { d.km = km.valueAsNumber; this.say(); change(); }; this.map(); this.say();
    const flat = () => d.shape === 'flat', ticks = (at: HTMLElement) => {
      const c = at.createEl('label', { cls: 'wb-tick' }), clouds = c.createEl('input', { type: 'checkbox' }); c.appendText('Clouds when it opens'); clouds.checked = d.clouds; clouds.onchange = () => { d.clouds = clouds.checked; change(); };
      for (const s of SKY) {
        if (flat() && s.round) continue; const own = this.skies[s.name] === 'own', l = at.createEl('label', { cls: 'wb-tick' }), i = l.createEl('input', { type: 'checkbox' }); l.appendText(s.about); i.checked = this.sky.has(s.name); i.disabled = own;
        if (own) l.createSpan({ cls: 'wb-soft wb-small', text: '(your own layer)' }); i.onchange = () => { if (i.checked) this.sky.add(s.name); else this.sky.delete(s.name); change(); };
      }
      at.createDiv({ cls: 'wb-soft wb-small', text: flat() ? 'Stars, a sun and moons need a globe.' : 'For a moon or another world, press + and choose New world.' });
    };
    const all: Details = new Details(list, [
      { name: 'Land and sea', all: [
        { name: 'Ocean colour', icon: 'waves', has: () => !!d.ocean, start: () => { d.ocean = '#3f7fb8'; }, clear: () => { d.ocean = undefined; }, draw: at => { const c = at.createEl('input', { type: 'color', value: d.ocean ?? '#3f7fb8', attr: { 'aria-label': 'Colour of the ocean' } }); c.oninput = () => { d.ocean = c.value; change(); }; } },
        { name: 'Ice at the poles', icon: 'snowflake', when: () => !flat(), has: () => d.ice > 0, start: () => { d.ice = plain().ice; }, clear: () => { d.ice = 0; }, draw: at => { const ice = at.createDiv({ cls: 'wb-across' }), r = ice.createEl('input', { type: 'range', cls: 'wb-wide', value: String(d.ice), attr: { min: LIMITS.ice[0], max: LIMITS.ice[1], step: 1, 'aria-label': 'Ice at the poles' } }), how = ice.createSpan({ cls: 'wb-soft wb-small wb-end' }), said = () => how.setText(d.ice ? `${d.ice}° round each` : 'None'); r.value = String(d.ice); r.oninput = () => { d.ice = r.valueAsNumber; said(); change(); }; said(); } },
        { name: 'Region colours', icon: 'shapes', has: () => !!d.regions, clear: () => { d.regions = undefined; }, draw: at => {
          const i = at.createDiv({ cls: 'wb-box' }).createEl('input', { type: 'text', cls: 'wb-wide', value: d.regions ? last(d.regions) : '', placeholder: 'A second picture in your vault', attr: { 'aria-label': 'Map of the regions' } }); at.createDiv({ cls: 'wb-soft wb-small', text: 'The same map, with every region filled in with its own colour.' });
          offers(i, () => { const q = i.value.trim().toLowerCase(); return pictures(this.state.index.files).filter(f => f !== d.regions && f.toLowerCase().includes(q)).slice(0, 40).map(f => ({ name: last(f), link: f, detail: f.split('/').slice(0, -1).join('/'), key: f })); }, c => { d.regions = c.link; i.value = last(c.link); change(); });
          i.addEventListener('change', () => { if (!i.value.trim()) { d.regions = undefined; change(); } else window.setTimeout(() => { i.value = d.regions ? last(d.regions) : ''; }, 200); });
        } }] },
      { name: 'Sky and travel', all: [
        { name: 'Sky', icon: 'cloud-sun', has: () => d.clouds || SKY.some(s => this.sky.has(s.name) && !(flat() && s.round)), clear: () => { d.clouds = false; for (const s of SKY) if (this.skies[s.name] !== 'own') this.sky.delete(s.name); }, draw: ticks },
        { name: 'Goes round', icon: 'orbit', when: () => !!this.state.index.world && centres(this.state.index.world, this.state.index).length > 0, has: () => !!this.way.orbits, start: () => { this.way.orbits ??= centres(this.state.index.world, this.state.index)[0]; }, clear: () => { this.way.orbits = this.way.far = undefined; }, draw: at => orbitBox(at, this.state, this.state.index.world!, this.way, false, change) },
        { name: 'A day’s travel', icon: 'footprints', has: () => JSON.stringify(d.travel) !== JSON.stringify(plain().travel), clear: () => { d.travel = plain().travel; }, draw: at => { for (const t of d.travel) { const row = at.createDiv({ cls: 'wb-across' }); row.createSpan({ text: t.name, cls: 'wb-way' }); const i = row.createEl('input', { type: 'number', value: String(+t.km.toFixed(1)), attr: { min: 1, step: 'any', 'aria-label': `${t.name}, in kilometres` } }); i.oninput = () => { t.km = i.valueAsNumber; change(); }; row.createSpan({ text: 'km' }); } } }] },
    ], change);
    if (d.shape === 'flat' || !d.map) void this.measure();
  }
  private field!: MapField;
  private map(): void { this.drawn.empty(); this.field.draw(this.drawn, 'Map of the whole world'); this.drawn.createDiv({ cls: 'wb-soft wb-small', text: `${this.now.shape === 'flat' ? '' : 'Twice as wide as it is high is best. '}Where its sea is left see-through, one is painted for you.` }); }
  /** What its size comes to. */
  private say(): void { const d = this.now, flat = d.shape === 'flat'; this.sizes.setText(flat ? 'From left to right' : 'All the way round'); this.about.setText(!this.sized() ? '' : flat ? `${count(d.km * this.tall)} km from top to bottom` : `${(d.km / EARTH).toFixed(d.km < EARTH / 10 ? 2 : 1)} times as far as round the Earth`); }
  /** What it is to have. A flat world gets none of what needs a globe, but keeps what it already had. */
  private chosen(): string[] { return SKY.filter(s => this.now.shape === 'flat' && s.round ? !!this.skies[s.name] : this.sky.has(s.name)).map(s => s.name); }
  private sized(): boolean { const { km } = this.now, [a, b] = LIMITS.km; return km >= a && km <= b; }
  /** A flat world is as high as its map says, which takes a moment to find out. */
  private async measure(): Promise<void> { const mine = ++this.looks, t = this.now.map ? await this.world.tall(this.now.map) : 0.5; if (mine !== this.looks) return; this.tall = t; this.say(); this.changed(); }
  protected check() {
    const d = this.now, why = !this.sized() ? `The size is a number from ${count(LIMITS.km[0])} to ${count(LIMITS.km[1])}.` : d.travel.some(t => !(t.km > 0)) ? 'A day’s travel is more than nothing.' : this.way.orbits && !(this.way.far! > girth(this.way.orbits, this.state.index, d) / (2 * Math.PI) + d.km / (2 * Math.PI)) ? 'It would touch the world it goes round. Make its distance more.' : undefined;
    return { can: !why && (!!this.field.fresh || writeSetup({ ...d, name: d.name.trim() }) !== writeSetup(this.state.setup) || this.chosen().join() !== this.had || this.turned), why };
  }
  protected async save(): Promise<void> { const name = this.now.name.trim(), { file, back } = await this.field.save(name || 'World'); try { await this.keep({ ...this.now, name, map: file }, new Set(this.chosen()), this.turned ? this.way : undefined); this.field.settled(); } catch (e) { await back(); throw e; } }
}
