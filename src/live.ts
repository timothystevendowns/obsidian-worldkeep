import { goesRound } from './world/atlas';
import { Keymap, MarkdownRenderChild, getIcon } from 'obsidian';
import type { World } from './world';
import './shared/globe.js';
import './shared/timeline.js';

type Way = 'in' | 'out';
export type Kind = 'globe' | 'timeline';
/** What the world and the calendars have in common: the day, and the names of the characters and items, campaigns and factions that are followed. */
export interface Shared { day: number; who: string[]; camps: string[]; flags: string[] }
/** What the globe calls back with while it is being edited. */
export interface Editing { edit(what: any): void; placed(at: [number, number]): void; save(picture: string, name: string): void; path(ask: any): void }

/** Lets go of a globe or timeline that is no longer shown. A page may only have a few pictures drawn by the graphics card, so they are given back at once. */
function drop(el: HTMLElement | null): void {
  el?.shadowRoot?.querySelectorAll('canvas').forEach(c => { if (el.hasClass('is-globe')) (c.getContext('webgl2') ?? c.getContext('webgl'))?.getExtension('WEBGL_lose_context')?.loseContext(); });
  el?.remove();
}

/** What moves when one map gives way to another: all but the buttons and the story, which stay where they are. */
const moving = (el: HTMLElement): [HTMLElement[], HTMLElement[]] => { const all = [...el.shadowRoot!.children].filter(c => c.nodeName !== 'STYLE') as HTMLElement[], stays = (c: HTMLElement) => c.matches('.story, .top, .bar, .cast, .tally'); return [all.filter(c => !stays(c)), all.filter(stays)]; };
const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** How long a map is on its way, at the least, before the next takes over. */
const AWAY = 850;
/** A map sets off at once, into the place that is `from` its middle or back out, and blurs. It goes on slowly for as long as the next one takes to load. */
function leave(el: HTMLElement, way: Way, from: [number, number]): Animation[] {
  const at = (k: number, blur: number) => ({ transform: `translate(${-from[0] * k}px, ${-from[1] * k}px) scale(${k})`, filter: `blur(${blur}px)` }), start = { transform: 'translate(0px, 0px) scale(1)', filter: 'blur(0px)' };
  return moving(el)[0].flatMap(m => [
    ...(calm() ? [] : [m.animate([{ ...start, easing: 'cubic-bezier(.4,0,.6,1)' }, { ...(way === 'in' ? at(2.4, 5) : at(0.5, 9)), offset: 0.15 }, way === 'in' ? at(3.2, 7) : at(0.38, 12)], { duration: 6000, fill: 'forwards' })]),
    ...(m.matches('.names') ? [m.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: 'forwards' })] : []),
  ]);
}
/** The next map comes out of the blur over the one that is on its way. */
function arrive(was: HTMLElement, el: HTMLElement, way: Way): void {
  const [old, stays] = moving(was), end = () => drop(was); was.addClass('is-leaving'); stays.forEach(c => c.style.opacity = '0'); old.forEach(m => m.animate([{ opacity: m.matches('.names') ? 0 : 1 }, { opacity: 0 }], { duration: 600, easing: 'ease-in', fill: 'forwards' }));
  for (const m of moving(el)[0]) { m.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 550, easing: 'ease-out' }); if (!calm()) m.animate([{ transform: `scale(${way === 'in' ? 0.6 : 1.7})`, filter: 'blur(10px)' }, { transform: 'scale(1)', filter: 'blur(0px)' }], { duration: 900, easing: 'cubic-bezier(.15,.6,.25,1)' }); }
  window.setTimeout(end, 620);
}

/** Takes on the colours and letters of the vault's theme afresh, once it has changed. */
export const dress = (): void => document.querySelectorAll('.worldkeep-live, .worldkeep-plan').forEach(el => { const { globe, timeline, plan } = el as any, page = globe ?? timeline ?? plan; page?.dress(); });

/** A running globe or timeline. `fill` makes it as large as what holds it, as in a tab of its own, and keeps it up to date as the vault changes. */
export class Live extends MarkdownRenderChild {
  private el: HTMLElement | null = null;
  private lie = '';
  private turn = 0;
  private drawn = '';
  private stale = false;
  private start?: number;
  private busy: Promise<void> = Promise.resolve();
  /** Holds where it was left, from one time it is opened to the next. */
  keep?: { back?: unknown };
  /** The place whose own map is shown, instead of the world. */
  on?: string;
  private shows?: string;
  /** The day asked for when a map was turned to, and the one it could stand at. */
  private came?: { day: number; got: number };
  /** Where each map was left. */
  private backs = new Map<string | undefined, any>();
  /** How the next map comes: as one goes into it, or out to it. `then` is done with its page before it is seen. */
  private coming?: { way: Way; then?: (page: any) => void };
  /** Shows another map. The day stays the same. */
  turnTo(on?: string, way: Way = 'in', then?: (page: any) => void, from: [number, number] = [0, 0]): void { if (on === this.on) return; const b = this.page?.back; if (b && this.shows === this.on) this.backs.set(this.on, JSON.parse(JSON.stringify(b))); this.on = on; this.coming = { way, then };
    if (this.fill && this.kind === 'globe' && this.el && on !== this.shows && this.holder.isShown()) { this.stay(); this.off = { el: this.el, at: performance.now(), runs: leave(this.el, way, from) }; } void this.refresh(); }
  /** The map that has set off, to make way for another. */
  private off?: { el: HTMLElement; at: number; runs: Animation[] };
  /** Puts it back as it was, if it stays after all. */
  private stay(): void { this.off?.runs.forEach(r => r.cancel()); this.off = undefined; }
  editing?: Editing;
  /** Goes to the map that this one lies on, if it lies on one. */
  up?: () => void;
  /** Goes into the map of a place on this one. */
  into?: (path: string, from?: [number, number]) => void;
  /** What the other page was told, and what became of it here: a day that isn't on a map, or someone it doesn't know, comes back as it was. */
  private took?: { given: Shared; got: string };
  /** The day and those followed, as they are here. */
  get shared(): Shared | undefined { const s = this.page?.shared as Shared | null | undefined; if (!s) return undefined; const now = JSON.parse(JSON.stringify(s)) as Shared; return this.took && this.took.got === JSON.stringify(now) ? this.took.given : now; }
  /** Goes on from where the other page was left. */
  async share(s: Shared): Promise<void> { await this.with(p => { const now = this.shared; if (!now || JSON.stringify(now) === JSON.stringify(s)) return; p.shared = JSON.parse(JSON.stringify(s)); this.took = { given: s, got: JSON.stringify(p.shared) }; }); }
  /** More buttons for the side, below its own. */
  tools: { name: string; icon: string; run(): void }[] = [];
  /** Whether it must be left as it is for now, as something is being put on it. */
  held = (): boolean => false;

  constructor(private world: World, private holder: HTMLElement, private kind: Kind, private fill: boolean) { super(holder); }

  /** The page's own hold on itself. */
  get page(): any { return (this.el as any)?.[this.kind]; }
  get sketching(): boolean { return !!(this.el as any)?.sketch?.now; }

  onload(): void {
    void this.refresh();
    if (!this.fill) return;
    this.register(this.world.listen(() => { this.stale = true; this.look(); }));
    // One that is out of sight waits until it is looked at.
    const seen = new IntersectionObserver(() => this.look()); seen.observe(this.holder); this.register(() => seen.disconnect());
    this.registerInterval(window.setInterval(() => this.look(), 2000));
  }
  onunload(): void { if (this.keep && this.el) this.keep.back = JSON.parse(JSON.stringify(this.page.back)); this.turn++; drop(this.el); this.el = null; }

  private look(): void { if (this.stale && this.holder.isShown() && !this.held() && !this.sketching) void this.refresh(); }
  private say(text: string): void { drop(this.el); this.el = null; this.drawn = ''; this.holder.empty(); this.holder.createDiv({ cls: 'worldkeep-message', text }); }

  /** Does something with the page once it is there, is back where it was left and shows the vault as it is. */
  /** Does something with the page once it is there. What is asked first is done first, so that following someone isn't undone by taking over the day and filters of the other tab. */
  with(what: (page: any) => void): Promise<void> { const turn = this.turns.then(() => this.soon(what)); this.turns = turn.catch(() => {}); return turn; }
  private turns: Promise<void> = Promise.resolve();
  private async soon(what: (page: any) => void): Promise<void> { if (!this.held() && !this.sketching) void this.refresh(); const there = () => !!this.page && this.shows === this.on; for (let i = 0; i < 600 && !there(); i++) { await this.busy; if (!there()) await sleep(100); } await this.busy; await sleep(30); if (there()) what(this.page); }
  /** Shows the vault as it is now. `day` is one to open on the timeline. */
  refresh(day?: number): Promise<void> { this.stale = false; if (day != null) this.start = day; return this.busy = this.busy.then(() => this.draw()).then(() => { if (this.shows === this.on || this.off?.el !== this.el) this.stay(); }); }

  private async draw(): Promise<void> {
    const mine = ++this.turn, { on } = this; if (this.off) await sleep(50);   // so that it is seen to move before the work begins
    try {
      const state = await this.world.state();
      if (this.kind === 'timeline' && !state.line) throw new Error(state.problem);
      const whole: any = this.kind === 'globe' ? await state.globe(on) : state.line!.page, { pins, layers, ...rest } = whole, text = JSON.stringify(rest);
      const names: string[] = this.kind === 'globe' ? whole.pictures : [];
      const paths = this.kind === 'globe' ? layers.filter((l: any) => l.w != null) : [], others = this.kind === 'globe' ? JSON.stringify(layers.filter((l: any) => l.w == null)) : '', key = text + others + names.map(p => this.world.stamp(p)).join();
      if (mine !== this.turn) return;
      if (this.el && key === this.drawn && this.start == null) {
        if (this.kind !== 'globe') return;
        // Pins and paths can change without making the rest again.
        this.page.pins(JSON.parse(JSON.stringify(pins)));
        if (this.page.pathed(JSON.parse(JSON.stringify(paths)))) return;
      }
      const urls = await Promise.all(names.map(p => this.world.picture(p)));
      const lost = names.filter((_, i) => !urls[i]);
      if (this.kind === 'globe' && lost.length) { if (this.world.maker.busy) { if (!this.el || this.shows !== on) this.say(on ? 'Getting its map ready. This takes a little while.' : 'Making the world’s pictures for the first time. This takes a little while.'); return; } throw new Error(`These pictures of it are missing: ${lost.join(', ')}.`); }
      if (mine !== this.turn) return;
      const was = this.el, left = was ? JSON.parse(JSON.stringify(this.page.back)) : undefined, turned = this.shows !== on, back = turned ? this.backs.get(on) : left ?? this.keep?.back, el = createDiv({ cls: `worldkeep-live is-${this.kind}` });
      const open = (p: string, e?: MouseEvent) => { if (this.fill && this.kind === 'globe' && state.on.places && state.index.isPlace(p)) this.world.ways.page(p); else void this.world.app.workspace.openLinkText(p, '', e ? Keymap.isModEvent(e) : false); };
      const env = { app: this.fill, ...(this.fill && this.kind === 'globe' && state.line ? { day: (d: number) => this.world.ways.timeline('', '', d) } : {}), ...(this.fill && on && this.up && !(state.index.isWorld(on) && !goesRound(on, state.index)) ? { up: () => this.up!() } : {}), ...(this.fill && this.into ? { into: (p: string, from?: [number, number]) => this.into!(p, from) } : {}), came: turned && !!was, tools: this.fill ? this.tools.map(t => ({ ...t, icon: getIcon(t.icon)?.outerHTML ?? '' })) : [], quiet: !!was, start: this.start, href: (p: string) => p, open, picture: (p: number | string) => typeof p === 'number' ? urls[p] : urls[names.indexOf(p)] ?? '', ...(this.kind === 'globe' ? this.editing : {}) };
      if (!was) this.holder.empty(); else { el.addClass('is-coming'); el.inert = true; }
      this.holder.append(el);
      (this.kind === 'globe' ? window.WorldkeepGlobe : window.WorldkeepTimeline)(el, JSON.parse(JSON.stringify(whole)), env);
      // Where one looked at a globe says nothing about a flat map, nor about one of another shape.
      const lie = whole.flat ? `flat ${whole.cap}` : ''; if (back && this.start == null && (!was || turned || this.lie === lie)) (el as any)[this.kind].back = back; this.lie = lie;
      if (turned && left?.day != null) {
        // A map whose own story is over sooner stands at its last day. Turning back from it, the day one came with counts.
        const p = (el as any)[this.kind], day = this.came && Math.abs(this.came.got - left.day) < 1e-6 ? this.came.day : left.day; p.back = { ...JSON.parse(JSON.stringify(p.back)), day }; this.came = { day, got: p.back.day };
      } const come = turned ? this.coming : undefined; if (turned) { this.coming = undefined; come?.then?.((el as any)[this.kind]); } this.shows = on;
      // The old one stays in sight until the new one has the pictures it had. Closer maps are only fetched once they are looked at.
      const ready: boolean[] = was && !turned && this.kind === 'globe' ? (was as any).globe.state.ok : [];
      if (was && this.kind === 'globe') for (let i = 0; i < 80 && mine === this.turn && (el as any).globe.state.ok.some((x: boolean, k: number) => !x && ready[k] && (k === 0 || k <= whole.maps.length && i < 24)); i++) await sleep(50);
      // Another map fades in over the old one, once it has its picture.
      if (was && turned && this.kind === 'globe') for (let i = 0; i < 40 && mine === this.turn && !(el as any).globe.painted; i++) await sleep(50);
      if (mine !== this.turn) { drop(el); return; }
      const off = this.off; if (was && come && off) { await sleep(Math.max(0, AWAY - (performance.now() - off.at))); if (mine !== this.turn) { drop(el); return; } }
      if (was && come && this.holder.isShown()) { this.off = undefined; arrive(was, el, come.way); } else drop(was); el.removeClass('is-coming'); el.inert = false; if (come && this.kind === 'globe') (el as any).globe.arrived(); this.el = el; this.drawn = key; this.start = undefined;
    } catch (e) {
      console.error('Worldkeep', e);
      if (mine === this.turn && this.fill && (!this.el || this.shows !== on)) this.say(`The ${this.kind === 'globe' ? 'world' : this.kind} can’t be drawn. ${e instanceof Error ? e.message : ''}`);
    }
  }
}
