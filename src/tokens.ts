// A beast's tokens: the row of them, the card for choosing more, and the card for making one from any picture.
import { App, ButtonComponent, TFile, setIcon } from 'obsidian';
import { Card } from './forms';
import large from './shared/ring-large.png';
import medium from './shared/ring-medium.png';
import small from './shared/ring-small.png';
import { TOKENS } from './world/assets';
import { freeToken, suggested, tokenFiles, tokenTitle } from './world/beasts';
import { folder } from './world/edits';
import { Problem } from './world/index';
import { deeper, pair } from './world/palette';

const listed = (app: App): string[] => tokenFiles(app.vault.getFolderByPath(TOKENS)?.children.flatMap(f => f instanceof TFile ? [f.path] : []) ?? []);
const KINDS: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };
async function add(app: App, name: string, ending: string, data: ArrayBuffer): Promise<string> { const file = freeToken(name, ending, listed(app)); await folder(app, TOKENS); await app.vault.createBinary(`${TOKENS}/${file}`, data); return file; }
export function choosePictures(many: boolean, take: (f: File[]) => void): void { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.multiple = many; i.onchange = () => take([...i.files ?? []]); i.click(); }

/** One token's picture with its name below. */
function tile(app: App, at: HTMLElement, file: string): HTMLElement {
  const f = app.vault.getFileByPath(`${TOKENS}/${file}`), t = at.createDiv({ cls: 'wb-token', attr: { title: f ? tokenTitle(file) : `There is no picture called “${file}” in the Tokens folder` } }), box = t.createDiv({ cls: 'wb-token-picture' });
  if (f) box.createEl('img', { attr: { src: app.vault.getResourcePath(f), loading: 'lazy', alt: '' } }); else setIcon(box, 'image-off'); t.createDiv({ cls: 'wb-token-name' + (f ? '' : ' wb-bad'), text: tokenTitle(file) }); return t;
}
/** A primary colour and what it blends into. */
export type Hues = [string, string];
/** Whose token it is. A character has colours, which its ring and its dot on the map are drawn in. A thing has them only for the dot, and a gold ring. */
export interface About { beast: string; meta: string; hues?: [string?, string?]; gold?: boolean }
/** The best two colours for a picture, going by what is inside a circle in its middle. `part` leaves out a rim it may have. */
export async function huesOf(picture: Blob | string, part = 1): Promise<Hues> {
  const p = await createImageBitmap(typeof picture === 'string' ? await (await fetch(picture)).blob() : picture), n = 64, c = new OffscreenCanvas(n, n), g = c.getContext('2d')!, k = n / Math.min(p.width, p.height) / part; g.imageSmoothingQuality = 'high'; g.drawImage(p, (n - p.width * k) / 2, (n - p.height * k) / 2, p.width * k, p.height * k); return pair(g.getImageData(0, 0, n, n).data, n);
}
/** The two pickers, and a button that has them chosen from a picture. Gives a way to show other colours in them. */
export function huePickers(at: HTMLElement, now: Hues, change: (h: Hues) => void, pick?: () => void): (h: Hues) => void {
  const box = at.createDiv({ cls: 'wb-hues' }), one = (name: string, i: 0 | 1) => { const l = box.createEl('label', { cls: 'wb-tick', text: name }), c = l.createEl('input', { type: 'color', value: now[i], attr: { 'aria-label': `${name} colour` } }); c.oninput = () => { now[i] = c.value; blend(); change([now[0], now[1]]); }; return c; };
  const a = one('Primary', 0), bar = box.createDiv({ cls: 'wb-blend' }), b = one('Secondary', 1), blend = () => { bar.style.background = `linear-gradient(90deg, ${now[0]}, ${now[1]})`; }; blend();
  if (pick) new ButtonComponent(box).setButtonText('Pick for me').setTooltip('Choose the best two from the picture').onClick(pick); return h => { now = [h[0], h[1]]; a.value = h[0]; b.value = h[1]; blend(); };
}
/** The colours of someone or something on its card. `now` gives those it has, `set` changes them, and `pick` finds the best two in its picture. Gives a way to show them again. */
export function hueLine(at: HTMLElement, help: string, now: () => [string?, string?], set: (h: Hues) => void, pick: () => void): () => void {
  const line = at.createDiv({ cls: 'wb-across wb-colours', attr: { title: help } });
  const both = (): Hues => { const [a = '#8888cc', b] = now(); return [a, b ?? deeper(a)]; };
  // Whoever has none yet and gets a primary one, also gets a deeper shade of it as the secondary one, until that is chosen too.
  const show = huePickers(line, both(), h => { const none = !now()[0], was = both(); set(none && h[1] === was[1] ? [h[0], deeper(h[0])] : h); again(); }, pick);
  const again = () => { show(both()); line.toggleClass('is-unset', !now()[0]); }; again(); return again;
}
/** A beast's tokens, with tiles to add more. `about` is its name and its size line, such as "Large Beast, Unaligned", for the ring. */
export function tokenRow(app: App, at: HTMLElement, tokens: string[], about: () => About, change: (t: string[], hues?: Hues) => void): void {
  const g = at.createDiv({ cls: 'wb-tokens' });
  for (const t of tokens) { const x = tile(app, g, t).createEl('button', { cls: 'wb-token-off', attr: { 'aria-label': `Remove ${tokenTitle(t)}`, title: 'Take it off here. The picture stays in the Tokens folder.' } }); setIcon(x, 'x'); x.onclick = () => change(tokens.filter(o => o !== t)); }
  const more = (name: string, icon: string, help: string, open: () => void) => { const b = g.createEl('button', { cls: 'wb-token wb-token-new', attr: { title: help } }); setIcon(b.createDiv({ cls: 'wb-token-picture' }), icon); b.createDiv({ cls: 'wb-token-name', text: name }); b.onclick = open; };
  more('Add token', 'plus', 'Use tokens you already have', () => new TokenPicker(app, about().beast, tokens, t => change([...tokens, ...t])).open()); more('New token', 'circle-dashed', 'Make one from any picture', () => new TokenMaker(app, about(), (t, hues) => change([...tokens, t], hues)).open());
}

class TokenPicker extends Card {
  private q = ''; private picked: string[] = []; private grid!: HTMLElement; private box!: HTMLInputElement;
  constructor(app: App, private beast: string, private have: string[], private take: (t: string[]) => void) { super(app, 'Add Tokens', 'Add'); }
  protected extra(foot: HTMLElement): void { new ButtonComponent(foot).setButtonText('Add pictures from this computer').onClick(() => choosePictures(true, f => void this.bring(f))); }
  protected fill(): void { this.box = this.body.createEl('input', { type: 'text', cls: 'wb-wide', placeholder: 'Search tokens' }); this.box.oninput = () => { this.q = this.box.value.trim(); this.draw(); }; this.grid = this.body.createDiv({ cls: 'wb-list' }); this.draw(); this.box.focus(); }
  protected check() { return { can: this.picked.length > 0 }; }
  protected save(): void { this.take(this.picked); }
  private draw(): void {
    const free = listed(this.app).filter(t => !this.have.includes(t)), near = this.q ? [] : suggested(this.beast, free), found = this.q ? free.filter(t => tokenTitle(t).toLowerCase().includes(this.q.toLowerCase())) : free.filter(t => !near.includes(t)); this.grid.empty();
    const group = (name: string, l: string[]) => { if (!l.length) return; this.grid.createEl('h4', { text: name }); const g = this.grid.createDiv({ cls: 'wb-tokens' }); for (const t of l) { const b = tile(this.app, g, t), mark = () => { const on = this.picked.includes(t); b.toggleClass('is-on', on); b.setAttr('aria-pressed', String(on)); }; b.setAttrs({ role: 'button', tabindex: '0' }); b.onclick = () => { if (this.picked.includes(t)) this.picked.remove(t); else this.picked.push(t); mark(); this.changed(); }; b.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); b.click(); } }; mark(); } };
    group('Suggested', near); group(this.q ? 'Found' : 'All tokens', found); if (!near.length && !found.length) this.grid.createDiv({ cls: 'wb-soft', text: this.q ? `No tokens called “${this.q}”.` : 'No more tokens in the Tokens folder.' });
  }
  private async bring(files: File[]): Promise<void> {
    const fresh: string[] = [], bad: string[] = []; for (const f of files) { const k = KINDS[f.type]; if (k) fresh.push(await add(this.app, tokenTitle(f.name), k, await f.arrayBuffer())); else bad.push(f.name); }
    // What came in is shown, ticked, wherever the list was.
    this.picked.push(...fresh); this.q = this.box.value = fresh.length === 1 ? tokenTitle(fresh[0]!) : ''; this.draw(); this.changed(); if (bad.length) this.tellOf(`${bad.join(', ')} can’t be a token. Use a PNG, JPEG, WebP or GIF.`);
  }
}

const SIDE = 1000, VIEW = 440;
/** How wide a character's coloured ring is on each. */
const WIDE = { Small: 48, Medium: 48, Large: 34 };
/** The three rings. Every token is the same square, so it fills its squares on Roll20; a small one just has more room round it. `r` is where the picture is cut. */
const RINGS = { Small: { ring: small, r: 386 }, Medium: { ring: medium, r: 485 }, Large: { ring: large, r: 469 } }; type Size = keyof typeof RINGS;
const sizeOf = (meta: string): Size => { const w = meta.toLowerCase().match(/\p{L}+/u)?.[0] ?? ''; return ['tiny', 'small'].includes(w) ? 'Small' : ['large', 'huge', 'gargantuan'].includes(w) ? 'Large' : 'Medium'; };
const pictureIn = (d: DataTransfer | null): File | undefined => [...d?.files ?? []].find(f => f.type.startsWith('image/'));

/** A thing's gold ring: polished metal, lit from the top left, with a dark line at either edge. */
function gild(g: CanvasRenderingContext2D, m: number, r: number, w: number): void {
  const round = (r: number, w: number, s: string | CanvasGradient) => { g.strokeStyle = s; g.lineWidth = w; g.beginPath(); g.arc(m, m, r, 0, Math.PI * 2); g.stroke(); }, shine = g.createConicGradient(-Math.PI * 0.75, m, m);
  for (const [at, c] of [[0, '#fff3c2'], [0.07, '#f3cf6b'], [0.2, '#b67f1f'], [0.31, '#e9bd52'], [0.42, '#a06a14'], [0.5, '#f6da85'], [0.58, '#a06a14'], [0.7, '#e9bd52'], [0.82, '#b67f1f'], [0.93, '#f3cf6b'], [1, '#fff3c2']] as const) shine.addColorStop(at, c);
  round(r - w / 2, w, shine); const lit = g.createLinearGradient(m - r, m - r, m + r, m + r); lit.addColorStop(0.1, 'rgba(255,250,225,.85)'); lit.addColorStop(0.5, 'rgba(255,240,190,.15)'); lit.addColorStop(0.9, 'rgba(70,40,0,.5)');
  round(r - w * 0.26, w * 0.12, lit); const low = g.createLinearGradient(m - r, m - r, m + r, m + r); low.addColorStop(0.1, 'rgba(70,40,0,.5)'); low.addColorStop(0.9, 'rgba(255,250,225,.7)'); round(r - w * 0.78, w * 0.1, low); round(r - 2, 4, '#5b3a08'); round(r - w + 2, 4, '#5b3a08');
}

/** The card for making a token: a picture, dragged and zoomed inside one of the rings. */
class TokenMaker extends Card {
  private picture?: ImageBitmap; private rings = {} as Record<Size, ImageBitmap>; private size: Size; private zoom = 1; private x = 0; private y = 0; private name: string; private canvas!: HTMLCanvasElement; private slide!: HTMLInputElement; private hint!: HTMLElement;
  private gold: boolean; private hues?: Hues; private chosen = false; private paintHues?: (h: Hues) => void;
  constructor(app: App, about: About, private made: (file: string, hues?: Hues) => void) { super(app, 'New Token', 'Make Token'); this.gold = !!about.gold; const h = about.hues; if (h) { this.hues = [h[0] ?? '#8a8f98', h[1] ?? (h[0] ? deeper(h[0]) : '#4a4e57')]; this.chosen = !!h[0] && !!h[1]; } this.name = about.beast; this.size = sizeOf(about.meta); }
  protected check() { return { can: !!this.picture && !!this.name.trim() }; }
  protected fill(): void {
    const all = this.body.createDiv({ cls: 'wb-maker' }), box = all.createDiv({ cls: 'wb-maker-view' }), c = this.canvas = box.createEl('canvas', { attr: { 'aria-label': 'The token', width: VIEW * 2, height: VIEW * 2 } }); this.hint = box.createEl('button', { cls: 'wb-maker-hint', text: 'Paste a picture, drop one here, or click to choose' }); this.hint.onclick = () => this.choose();
    const side = all.createDiv(), field = (n: string) => { side.createDiv({ cls: 'wb-soft', text: n }); return side.createDiv({ cls: 'wb-across' }); };
    const name = field('Name').createEl('input', { type: 'text', cls: 'wb-wide', value: this.name }); name.oninput = () => { this.name = name.value; this.changed(); };
    const sizes = field('Size').createEl('select', { cls: 'dropdown', attr: { 'aria-label': 'Size' } }); for (const s of Object.keys(RINGS)) sizes.createEl('option', { text: s }); sizes.value = this.size; sizes.onchange = () => { this.size = sizes.value as Size; this.move(0, 0); };
    if (this.hues) this.paintHues = huePickers(field(this.gold ? 'Colours of its dot on the map' : 'Colours of the ring, and of the dot on the map'), [...this.hues], h => { this.hues = h; this.chosen = true; this.draw(); }, () => this.pick());
    // Even steps feel even when each one multiplies.
    const z = field('Zoom'); this.slide = z.createEl('input', { type: 'range', attr: { min: Math.log(0.4), max: Math.log(6), step: 'any', 'aria-label': 'Zoom' } }); this.slide.oninput = () => this.zoomTo(Math.exp(+this.slide.value)); new ButtonComponent(z).setButtonText('Fit').setTooltip('Fill the ring, centred').onClick(() => { this.zoom = 1; this.x = this.y = 0; this.draw(); });
    new ButtonComponent(side.createDiv({ cls: 'wb-across' })).setButtonText('Choose a picture').onClick(() => this.choose()); side.createDiv({ cls: 'wb-soft wb-small', text: 'Drag the picture to move it. Pinch or scroll to zoom.' });
    let last: PointerEvent | undefined; c.onpointerdown = e => { last = e; c.setPointerCapture(e.pointerId); }; c.onpointermove = e => { if (!last) return; const k = SIDE / c.clientWidth; this.move((e.clientX - last.clientX) * k, (e.clientY - last.clientY) * k); last = e; }; c.onpointerup = c.onpointercancel = () => { last = undefined; };
    c.addEventListener('wheel', e => { e.preventDefault(); this.zoomTo(this.zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.004))); }, { passive: false });
    // A copied picture goes in the ring even while the name is being typed, as browsers copy its address too.
    const paste = (e: ClipboardEvent) => { const f = pictureIn(e.clipboardData); if (f) { e.preventDefault(); e.stopImmediatePropagation(); void this.use(f); } else if (e.target !== name) this.tellOf('There is no picture to paste. Copy the picture itself, not its link.'); };
    window.addEventListener('paste', paste, true); this.off = () => window.removeEventListener('paste', paste, true);
    box.ondragover = e => { e.preventDefault(); box.addClass('is-on'); }; box.ondragleave = () => box.removeClass('is-on'); box.ondrop = e => { e.preventDefault(); box.removeClass('is-on'); const f = pictureIn(e.dataTransfer); if (f) void this.use(f); else this.tellOf('That is not a picture Worldkeep can open.'); };
    void (async () => { for (const s of Object.keys(RINGS) as Size[]) this.rings[s] = await createImageBitmap(await (await fetch(RINGS[s].ring)).blob()); this.draw(); })(); this.draw(); name.focus();
  }
  private off?: () => void;
  onClose(): void { this.off?.(); super.onClose(); }
  private choose(): void { choosePictures(false, f => { if (f[0]) void this.use(f[0]); }); }
  private async use(f: Blob): Promise<void> { try { this.picture = await createImageBitmap(f); this.zoom = 1; this.x = this.y = 0; if (!this.chosen) this.pick(); this.changed(); this.draw(); } catch { this.tellOf('That is not a picture Worldkeep can open.'); } }
  /** Chooses the two colours from what is inside the ring. */
  private pick(): void {
    if (!this.hues || !this.picture) return; const n = 64, c = new OffscreenCanvas(n, n), g = c.getContext('2d')!, r = RINGS[this.size].r - WIDE[this.size], k = n / 2 / r, [w, h] = this.drawn; g.imageSmoothingQuality = 'high';
    g.drawImage(this.picture, n / 2 + (this.x - w / 2) * k, n / 2 + (this.y - h / 2) * k, w * k, h * k); this.hues = pair(g.getImageData(0, 0, n, n).data, n); this.paintHues?.(this.hues); this.draw();
  }
  /** The whole picture's size on the token. At a zoom of 1 it just fills the circle. */
  private get drawn(): [number, number] { const p = this.picture!, k = 2 * RINGS[this.size].r / Math.min(p.width, p.height) * this.zoom; return [p.width * k, p.height * k]; }
  /** Stops short of the picture leaving the ring. */
  private move(x: number, y: number): void { if (this.picture) { const [w, h] = this.drawn, r = RINGS[this.size].r * 0.8, in_ = (v: number, m: number) => Math.min(m, Math.max(-m, v)); this.x = in_(this.x + x, w / 2 + r); this.y = in_(this.y + y, h / 2 + r); } this.draw(); }
  private zoomTo(z: number): void { const n = Math.min(6, Math.max(0.4, z)), k = n / this.zoom; this.x *= k; this.y *= k; this.zoom = n; this.draw(); }
  private paint(c: HTMLCanvasElement | OffscreenCanvas, faint: boolean): void {
    const g = c.getContext('2d') as CanvasRenderingContext2D, p = this.picture, ring = this.rings[this.size], m = SIDE / 2; g.setTransform(c.width / SIDE, 0, 0, c.height / SIDE, 0, 0); g.clearRect(0, 0, SIDE, SIDE); g.imageSmoothingQuality = 'high';
    if (p) { const [w, h] = this.drawn, put = () => g.drawImage(p, m + this.x - w / 2, m + this.y - h / 2, w, h); if (faint) { g.globalAlpha = 0.22; put(); g.globalAlpha = 1; } g.save(); g.beginPath(); g.arc(m, m, RINGS[this.size].r, 0, Math.PI * 2); g.clip(); put(); g.restore(); }
    // A character's ring blends from its primary colour at the top left into its secondary one.
    if (this.gold) gild(g, m, RINGS[this.size].r, WIDE[this.size]);
    else if (this.hues) { const w = WIDE[this.size], r = RINGS[this.size].r - w / 2, d = r * 0.6, l = g.createLinearGradient(m - d, m - d, m + d, m + d); l.addColorStop(0, this.hues[0]); l.addColorStop(1, this.hues[1]); g.strokeStyle = l; g.lineWidth = w; g.beginPath(); g.arc(m, m, r, 0, Math.PI * 2); g.stroke(); }
    else if (ring) g.drawImage(ring, 0, 0, SIDE, SIDE);
  }
  private draw(): void { this.hint.toggle(!this.picture); this.slide.value = String(Math.log(this.zoom)); this.slide.disabled = !this.picture; this.paint(this.canvas, true); }
  protected async save(): Promise<void> {
    if (!this.rings[this.size]) throw new Problem('The ring isn’t ready yet. Try again.'); const c = new OffscreenCanvas(SIDE, SIDE); this.paint(c, false);
    this.made(await add(this.app, this.name, 'png', await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()), this.hues);
  }
}
