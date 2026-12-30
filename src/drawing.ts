// The map drawer: a few squiggly brushes for land, a round eraser, and a small globe to try the map on.
import { App, ButtonComponent, setIcon } from 'obsidian';
import SAND from './textures/desert.webp';
import GRASS from './textures/grass.webp';
import PEAKS from './textures/mountains.webp';
import PINES from './textures/snowtrees.webp';
import SNOW from './textures/snow.webp';
import TREES from './textures/trees.webp';
import { Card } from './forms';
import { Drawing, LANDS, Land, SIZES, SPACE, STAMPS, Spots, Stamp, Stroke, along, blank, kept, continents, fine, any, isStamp, squiggle, step, tidy, under, within } from './world/drawing';

/** `seed` is what a land's look grows from. */
const LOOKS: Record<Land, { name: string; colour: string; seed: number }> = { grass: { name: 'Grass', colour: '#67a67f', seed: 3 }, desert: { name: 'Desert', colour: '#f1c789', seed: 13 }, hills: { name: 'Hills', colour: '#87a578', seed: 43 }, swamp: { name: 'Swamp', colour: '#58796a', seed: 53 }, snow: { name: 'Snow', colour: '#eceff7', seed: 63 }, waste: { name: 'Wasteland', colour: '#75665e', seed: 73 } };
/** The order they are offered in. Swamp, hills and wasteland no longer are, but a map that has some still opens. */
const OFFERED: Land[] = ['grass', 'desert', 'snow'];
const SEA = '#3f7fb8', TILE = 768;
const canvas = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return [c, c.getContext('2d')!]; };

/** Bumps that repeat at the edges of a tile, from 0 to 1. */
function bumps(n: number, seed: number): Float32Array {
  const g = new Float32Array(n * n); let s = seed * 7919 + 1; for (let i = 0; i < g.length; i++) { s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0; g[i] = ((s ^ (s >>> 13)) >>> 0) / 4294967296; }
  const out = new Float32Array(TILE * TILE), f = Array.from({ length: TILE }, (_, i) => { const x = i / TILE * n, a = Math.floor(x), t = x - a; return [a, (a + 1) % n, t * t * (3 - 2 * t)] as const; });
  for (let y = 0; y < TILE; y++) { const [a, b, t] = f[y]!; for (let x = 0; x < TILE; x++) { const [c, d, u] = f[x]!, p = g[a * n + c]!, q = g[a * n + d]!, r = g[b * n + c]!, z = g[b * n + d]!; out[y * TILE + x] = (p + (q - p) * u) * (1 - t) + (r + (z - r) * u) * t; } } return out;
}
const tiles = new Map<Land, HTMLCanvasElement>(); 
/** The lands that are painted with a picture that repeats, and how big one of it is against the height of the map. `many` is how often it stands side by side before all of it repeats. */
const PAINT: Partial<Record<Land, { url: string; size: number; many: number; image?: HTMLImageElement; made: Map<number, HTMLCanvasElement> }>> = { grass: { url: GRASS, size: 0.008, many: 16, made: new Map() }, desert: { url: SAND, size: 0.08, many: 4, made: new Map() }, snow: { url: SNOW, size: 0.08, many: 4, made: new Map() } };
/** Many of such a picture side by side, each `n` pixels wide. In patches it is moved along, and it is a little lighter and darker here and there, so that one doesn't see it repeat. */
function spread(k: Land, n: number): HTMLCanvasElement | undefined {
  const p = PAINT[k]!, had = p.made.get(n); if (had || !p.image) return had; let [one, g] = canvas(p.image.width, p.image.height); g.drawImage(p.image, 0, 0);
  // Made smaller by halves, or it would glitter.
  while (one.width > n) { const w = Math.max(n, one.width / 2), [c, h] = canvas(w, w); h.imageSmoothingQuality = 'high'; h.drawImage(one, 0, 0, w, w); one = c; } if (one.width < n) { const [c, h] = canvas(n, n); h.imageSmoothingQuality = 'high'; h.drawImage(one, 0, 0, n, n); one = c; }
  const all = n * p.many, [out, o] = canvas(all, all), lay = (g: CanvasRenderingContext2D, x: number, y: number) => { const f = g.createPattern(one, 'repeat')!; f.setTransform(new DOMMatrix().translate(Math.round(x * n), Math.round(y * n))); g.fillStyle = f; g.fillRect(0, 0, all, all); }; lay(o, 0, 0);
  const small = TILE / 4, from = (seed: number, many: number, dot: (v: number) => [number, number]) => { const b = bumps(many, seed), [c, g] = canvas(small, small), d = g.createImageData(small, small); for (let y = 0; y < small; y++) for (let x = 0; x < small; x++) { const [t, a] = dot(b[y * 4 * TILE + x * 4]!), i = (y * small + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = t; d.data[i + 3] = a; } g.putImageData(d, 0, 0); return c; };
  for (const [i, [x, y]] of ([[0.37, 0.61], [0.71, 0.23]] as const).entries()) { const [c, g] = canvas(all, all); g.drawImage(from(LOOKS[k].seed + i, 7 * p.many / 4, v => [0, Math.max(0, Math.min(255, (v - 0.54) * 1600))]), 0, 0, all, all); g.globalCompositeOperation = 'source-in'; lay(g, x, y); o.drawImage(c, 0, 0); }
  o.drawImage(from(LOOKS[k].seed + 5, 3, v => [v > 0.5 ? 255 : 0, Math.abs(v - 0.5) * (k === 'grass' ? 24 : 34)]), 0, 0, all, all); p.made.set(n, out); return out;
}
/** What a land without such a picture looks like from above, as a tile. */
function tile(k: Land): HTMLCanvasElement {
  const had = tiles.get(k); if (had) return had; const [c, g] = canvas(TILE, TILE), i = g.createImageData(TILE, TILE), base = [1, 3, 5].map(n => parseInt(LOOKS[k].colour.slice(n, n + 2), 16)), { seed } = LOOKS[k];
  const layers = (k === 'hills' ? [9, 19, 90] : k === 'swamp' ? [5, 34, 110] : k === 'waste' ? [6, 22, 48] : [4, 13, 80]).map((n, j) => bumps(n, seed + j)), high = new Float32Array(TILE * TILE), at = (x: number, y: number) => high[(y + TILE) % TILE * TILE + (x + TILE) % TILE]!;
  for (let p = 0; p < high.length; p++) {
    const v = layers.map(l => l[p]!); if (k === 'hills') high[p] = v[0]! * 0.55 + v[1]! * v[1]! * 0.45 + v[2]! * 0.05;
    else if (k === 'waste') { const crack = (x: number) => Math.min(1, Math.abs(2 * x - 1) * 5); high[p] = v[0]! * 0.35 + crack(v[1]!) * 0.22 + crack(v[2]!) * 0.1; }
    else high[p] = v[0]! * 0.4 + v[1]! * 0.2 + v[2]! * 0.07;
  }
  const steep = k === 'hills' ? 5 : k === 'waste' ? 1.7 : 1, pools = k === 'swamp' ? layers[1]! : undefined;
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    const p = y * TILE + x, light = (at(x + 1, y) - at(x - 1, y) + at(x, y + 1) - at(x, y - 1)) * steep, tone = 1 + Math.max(-0.42, Math.min(0.34, light)) + (high[p]! - 0.45) * 0.24;
    for (let n = 0; n < 3; n++) i.data[p * 4 + n] = base[n]! * tone;
    // Still water between the reeds
    if (pools) { const wet = Math.max(0, Math.min(0.8, (0.36 - pools[p]!) * 9)); for (let n = 0; n < 3; n++) i.data[p * 4 + n] = i.data[p * 4 + n]! * (1 - wet) + [62, 84, 80][n]! * wet; }
    i.data[p * 4 + 3] = 255;
  }
  g.putImageData(i, 0, 0); tiles.set(k, c); return c;
}

/** What can be stamped on the land. `url` is a row of `kinds` pictures, all standing on its lower edge. */
interface Look { name: string; colour: string; url: string; kinds: number; image?: HTMLImageElement; made?: { size: number; all: HTMLCanvasElement[]; shades: HTMLCanvasElement[] } }
const STANDS: Record<Stamp, Look> = {
  trees: { name: 'Trees', colour: '#3a8a58', url: TREES, kinds: 6 }, snowtrees: { name: 'Snow trees', colour: '#b9cfc4', url: PINES, kinds: 1 }, mountains: { name: 'Mountains', colour: '#7d8492', url: PEAKS, kinds: 6 },
};
/** How far a shadow lies over to the side, and how long it is, against the height of what throws it. */
const LEAN = 0.55, FLAT = 0.42;
/** The pictures have to be read before they can be drawn. */
async function planted(): Promise<void> { const read = async (url: string) => { const i = new Image(); i.src = url; await i.decode(); return i; }; await Promise.all([...STAMPS.map(async k => { const s = STANDS[k]; s.image ??= await read(s.url); }), ...Object.values(PAINT).map(async p => { p.image ??= await read(p.url); })]); }
/** All of them this many pixels wide, each also the other way round, and a little lighter and darker. */
function several(s: Look, size: number): HTMLCanvasElement[] {
  if (s.made?.size === size) return s.made.all; const image = s.image!, one = image.width / s.kinds, high = Math.max(1, Math.round(size * image.height / one));
  const all = Array.from({ length: s.kinds }, (_, i) => {
    let [from, g] = canvas(one, image.height); g.drawImage(image, -i * one, 0);
    // Made smaller by halves, or small ones would glitter.
    while (from.width > size * 2) { const [c, h] = canvas(Math.ceil(from.width / 2), Math.max(1, from.height / 2)); h.imageSmoothingQuality = 'high'; h.drawImage(from, 0, 0, c.width, c.height); from = c; } return from;
  }).flatMap((from, i) => [0, 1, 2, 3].map(j => { const [c, g] = canvas(size, high); g.imageSmoothingQuality = 'high'; g.filter = `brightness(${0.9 + (i * 3 + j * 5) % 7 * 0.03})`; if (j & 1) { g.translate(size, 0); g.scale(-1, 1); } g.drawImage(from, 0, 0, size, high); return c; }));
  // The shadow of each: its own shape, lying down behind it to the right.
  const shades = s === STANDS.mountains ? [] : all.map(from => { const w = Math.ceil(size + high * LEAN), h = Math.ceil(high * FLAT) + 2, [c, g] = canvas(w, h); g.setTransform(1, 0, -LEAN, FLAT, high * LEAN, h - high * FLAT); g.filter = `blur(${size * 0.02}px)`; g.drawImage(from, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0); g.filter = 'none'; g.globalCompositeOperation = 'source-in'; g.fillStyle = '#10241f'; g.fillRect(0, 0, w, h); return c; });
  s.made = { size, all, shades }; return all;
}
/** The map while it is drawn, or as much of it as is looked at. Every land has a sheet of its own, so that the same land always runs together. */
class Sheet {
  private lands = new Map<Land, CanvasRenderingContext2D>(); /** What was stamped and still stands. */ stamps: { k: Stamp; x: number; y: number; n: number }[] = []; private all: CanvasRenderingContext2D; readonly w: number; private part: CanvasRenderingContext2D; private out: CanvasRenderingContext2D; private broad?: CanvasRenderingContext2D;
  /** How close it is looked at, and what is at its top left. */
  z = 1; x = 0; y = 0;
  constructor(readonly wide: boolean, readonly h: number) { const w = this.w = Math.round(h * (wide ? 2 : 1)); this.all = canvas(w, h)[1]; this.part = canvas(w, h)[1]; this.out = canvas(w, h)[1]; }
  clear(): void { this.stamps = []; for (const g of [this.all, ...this.lands.values()]) g.clearRect(0, 0, this.w, this.h); }
  see(z: number, x: number, y: number): void { this.z = z; this.x = x; this.y = y; }
  /** Puts a brush down at the places of a stroke, from the one that is given on. A map that goes round comes in again at the other side. */
  put(s: Stroke, brush: number[] | undefined, from = 0): void {
    const h = this.h * this.z, { k: kind } = s; if (isStamp(kind)) { for (let i = from; i < s.at.length; i += 2) this.stamps.push({ k: kind, x: s.at[i]!, y: s.at[i + 1]!, n: s.n?.[i / 2] ?? 0 }); return; }
    if (kind !== 'erase' && !this.lands.has(kind)) this.lands.set(kind, canvas(this.w, this.h)[1]);
    // New land clears what stood there, and so does the eraser.
    if (this.stamps.length) for (let i = from; i < s.at.length; i += 2) { const x = s.at[i]!, y = s.at[i + 1]!, shape = kind === 'erase' ? undefined : brush; this.stamps = this.stamps.filter(p => { let a = p.x - x; if (this.wide) a -= Math.round(a / 2) * 2; const u = a / s.r, v = (p.y - y) / s.r; return Math.abs(u) > 4 || Math.abs(v) > 4 || !under(shape, u, v); }); }
    for (let i = from; i < s.at.length; i += 2) for (const over of this.wide ? [-2, 0, 2] : [0]) {
      const x = (s.at[i]! + over - this.x) * h, y = (s.at[i + 1]! - this.y) * h, r = s.r * h; if (x < -4 * r || x > this.w + 4 * r || y < -4 * r || y > this.h + 4 * r) continue; const p = new Path2D();
      if (s.k === 'erase' || !brush) p.arc(x, y, r, 0, 7); else { for (let j = 0; j < brush.length; j += 2) p.lineTo(x + brush[j]! * r, y + brush[j + 1]! * r); p.closePath(); }
      for (const [k, g] of this.lands) { g.globalCompositeOperation = k === s.k ? 'source-over' : 'destination-out'; g.fill(p); } this.all.globalCompositeOperation = s.k === 'erase' ? 'destination-out' : 'source-over'; this.all.fill(p);
    }
  }
  replay(d: Drawing): void { this.clear(); for (const s of d.strokes) this.put(s, s.b == null ? undefined : d.brushes[s.b]); }
  /** Where there is land, as a small picture of it to look places up in. */
  private dry(): (x: number, y: number) => boolean {
    const { w, h } = this, a = Math.min(1, 512 / h), mw = Math.round(w * a), mh = Math.round(h * a), round = this.wide && this.z === 1, c = document.createElement('canvas'); c.width = mw; c.height = mh; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(this.all.canvas, 0, 0, mw, mh); const m = g.getImageData(0, 0, mw, mh).data;
    return (x, y) => { let i = Math.floor(x * mh); const j = Math.max(0, Math.min(mh - 1, Math.floor(y * mh))); i = round ? (i + mw) % mw : Math.max(0, Math.min(mw - 1, i)); return m[(j * mw + i) * 4 + 3]! > 110; };
  }
  /** Whether a stamp can stand somewhere: on land with all of it, as the coast would cut it in two. Places are in parts of what is seen. */
  stands(): (k: Stamp, x: number, y: number) => boolean {
    const on = this.dry(); return (k, x, y) => { const { image, kinds } = STANDS[k]; const s = SPACE[k].wide * this.z, t = image ? s * image.height / (image.width / kinds) : s; return on(x, y) && on(x - s * 0.4, y - t * 0.3) && on(x + s * 0.4, y - t * 0.3) && on(x, y - t * 0.8); };
  }
  /** Draws what was stamped, with what is nearer in front. All shadows lie on the ground, under every tree, and don't add up where they meet. */
  private plant(full: number): void {
    const { out, w, h } = this; if (!this.stamps.length) return; const stands = this.stands(), all: { x: number; y: number; w: number; h: number; c: HTMLCanvasElement; shade?: HTMLCanvasElement }[] = [];
    for (const p of this.stamps) {
      const what = STANDS[p.k]; if (!what.image) continue; const size = SPACE[p.k].wide * full, y = (p.y - this.y) * full; if (y < -size || y > h + size * 2) continue; const s = size * (0.8 + p.n % 101 / 101 * 0.4), kinds = several(what, Math.max(4, Math.round(size))), c = kinds[p.n % kinds.length]!, shade = what.made!.shades[p.n % kinds.length];
      for (const over of this.wide ? [-2, 0, 2] : [0]) { const x = (p.x + over - this.x) * full; if (x > -size && x < w + size && stands(p.k, x / h, y / h)) all.push({ x: x - s / 2, y, w: s, h: s * c.height / c.width, c, shade }); }
    }
    const { part } = this; if (all.some(s => s.shade)) {
      part.globalCompositeOperation = 'source-over'; part.clearRect(0, 0, w, h); for (const s of all) if (s.shade) { const k = s.w / s.c.width; part.drawImage(s.shade, s.x, s.y - (s.shade.height - 1) * k, s.shade.width * k, s.shade.height * k); }
      part.globalCompositeOperation = 'destination-in'; part.drawImage(this.all.canvas, 0, 0); part.globalCompositeOperation = 'source-over'; out.globalAlpha = 0.42; out.drawImage(part.canvas, 0, 0); out.globalAlpha = 1;
    }
    all.sort((p, q) => p.y - q.y); for (const s of all) out.drawImage(s.c, s.x, s.y - s.h, s.w, s.h);
  }
  /** A land with its edges drawn on past those of the map, or it would fade out there when it is made soft. */
  private wider(c: HTMLCanvasElement, m: number): HTMLCanvasElement {
    const { w, h } = this, all = this.broad ??= canvas(w + 2 * m, h + 2 * m)[1]; if (all.canvas.width !== w + 2 * m) { all.canvas.width = w + 2 * m; all.canvas.height = h + 2 * m; } all.clearRect(0, 0, w + 2 * m, h + 2 * m); all.imageSmoothingEnabled = false;
    all.drawImage(c, 0, 0, w, 1, m, 0, w, m); all.drawImage(c, 0, h - 1, w, 1, m, h + m, w, m); all.drawImage(c, m, m); all.drawImage(all.canvas, m, 0, 1, h + 2 * m, 0, 0, m, h + 2 * m); all.drawImage(all.canvas, w + m - 1, 0, 1, h + 2 * m, w + m, 0, m, h + 2 * m); return all.canvas;
  }
  /** The map as it looks, with the sea left see-through. */
  picture(): HTMLCanvasElement {
    const { out, part, w, h } = this, full = h * this.z, scale = full / 2 / TILE, soft = Math.max(0.5, full / 420), m = Math.ceil(soft * 3); out.globalCompositeOperation = 'source-over'; out.clearRect(0, 0, w, h);
    const fill = (g: CanvasRenderingContext2D, k: Land) => {
      const paint = PAINT[k]; let c: HTMLCanvasElement | undefined, by = scale; if (paint) { const want = paint.size * full; let n = 8; while (n < want && n * paint.many < 2048) n *= 2; c = spread(k, n); by = want / n; if (!c) { g.fillStyle = LOOKS[k].colour; g.fillRect(0, 0, w, h); return; } }
      const p = g.createPattern(c ?? tile(k), 'repeat')!; p.setTransform(new DOMMatrix().translate(-this.x * full, -this.y * full).scale(by)); g.fillStyle = p; g.fillRect(0, 0, w, h); };
    LANDS.forEach((k, i) => {
      if (!i) { fill(out, k); return; } if (!this.lands.has(k)) return; part.globalCompositeOperation = 'source-over'; part.clearRect(0, 0, w, h); part.filter = `blur(${soft}px)`; part.drawImage(this.wider(this.lands.get(k)!.canvas, m), -m, -m); part.filter = 'none'; part.globalCompositeOperation = 'source-in'; fill(part, k); out.drawImage(part.canvas, 0, 0);
    });
    // The coast is a little darker, so that the land stands out.
    part.globalCompositeOperation = 'source-over'; part.clearRect(0, 0, w, h); part.fillStyle = '#1d352c'; part.fillRect(0, 0, w, h); part.globalCompositeOperation = 'destination-out'; part.drawImage(this.all.canvas, 0, 0);
    out.save(); out.globalAlpha = 0.55; out.filter = `blur(${full / 260}px)`; out.drawImage(part.canvas, 0, 0); out.restore(); out.globalCompositeOperation = 'destination-in'; out.drawImage(this.all.canvas, 0, 0); out.globalCompositeOperation = 'source-over'; this.plant(full); return out.canvas;
  }
}

/** A small globe with the map wrapped round it. It turns by itself until it is dragged. */
class Ball {
  private g: CanvasRenderingContext2D; private lon = 0; private lat = 0.35; private held = false; private data?: ImageData; private id = 0; private was = 0;
  constructor(at: HTMLElement, private size = 230) {
    const [c, g] = canvas(size * 1.5, size * 1.5); this.g = g; c.style.width = c.style.height = `${size}px`; c.addClass('wb-ball'); c.setAttr('aria-label', 'The map on a globe. Drag to turn it.'); at.append(c); let last: PointerEvent | undefined;
    c.onpointerdown = e => { c.setPointerCapture(e.pointerId); last = e; this.held = true; }; c.onpointermove = e => { if (!last) return; this.lon -= (e.clientX - last.clientX) / size * 2.4; this.lat = Math.max(-1.5, Math.min(1.5, this.lat + (e.clientY - last.clientY) / size * 2.4)); last = e; }; c.onpointerup = c.onpointercancel = () => { last = undefined; };
    const turn = (t: number) => { if (!this.held) this.lon += Math.min(60, t - (this.was || t)) * 0.00035; this.was = t; this.draw(); this.id = window.requestAnimationFrame(turn); }; this.id = window.requestAnimationFrame(turn);
  }
  show(map: HTMLCanvasElement): void { const [, g] = canvas(1024, 512); g.fillStyle = SEA; g.fillRect(0, 0, 1024, 512); g.drawImage(map, 0, 0, 1024, 512); this.data = g.getImageData(0, 0, 1024, 512); }
  stop(): void { window.cancelAnimationFrame(this.id); }
  private draw(): void {
    const { g, data } = this, n = g.canvas.width, r = n / 2 - 1, out = g.createImageData(n, n); if (!data) return; const src = new Uint32Array(data.data.buffer), to = new Uint32Array(out.data.buffer), sy = Math.sin(this.lat), cy = Math.cos(this.lat);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i + 0.5 - n / 2) / r, y = -(j + 0.5 - n / 2) / r, d = x * x + y * y; if (d > 1) continue; const z = Math.sqrt(1 - d), up = y * cy + z * sy, near = z * cy - y * sy, u = (Math.atan2(x, near) + this.lon) / (2 * Math.PI) + 0.5, v = 0.5 - Math.asin(Math.max(-1, Math.min(1, up))) / Math.PI;
      const c = src[Math.min(511, Math.floor(v * 512)) * 1024 + Math.floor((u - Math.floor(u)) * 1024) % 1024]!, l = Math.min(1, 0.45 + 0.65 * Math.max(0, z * 0.8 + (y - x) * 0.35)); to[j * n + i] = (Math.min(255, (1 - d) * r * 200) << 24 | ((c >> 16 & 255) * l) << 16 | ((c >> 8 & 255) * l) << 8 | (c & 255) * l) >>> 0;
    }
    g.putImageData(out, 0, 0);
  }
}

/** What was drawn, ready to be saved. */
export interface Drew { data: ArrayBuffer; wide: boolean }
export class DrawCard extends Card {
  private now: Drawing; private sheet!: Sheet; private view!: CanvasRenderingContext2D; private ring!: SVGElement; private hold!: HTMLElement; private tools!: HTMLElement; private globe!: HTMLElement; private ball?: Ball; private past: Stroke[][] = []; private undone: Stroke[][] = [];
  private land: Land | Stamp = 'grass'; private get hue(): string { return isStamp(this.land) ? STANDS[this.land].colour : LOOKS[this.land].colour; } private size = 0; private erasing = false; private edge = squiggle(); private brush?: number; private stroke?: Stroke; private due = 0; private sure = false; private touched = false; private spot?: [number, number];
  /** How close the map is looked at, and what is at its top left. `small` is all of it, for the globe, while only a part is in view. */
  private z = 1; private x = 0; private y = 0; private small?: Sheet; private held?: { id: number; from: [number, number]; x: number; y: number }; private hand = false; private late = 0; private far!: HTMLElement;
  /** `was` is a drawing to go on with. */
  constructor(app: App, name: string, was: Drawing | undefined, wide: boolean, private done: (d: Drew) => void) { super(app, name ? `Draw a map of ${name}` : 'Draw a map', 'Use this map'); this.now = was ? JSON.parse(JSON.stringify(was)) as Drawing : blank(wide); }
  protected fill(): void { void planted().then(() => this.paint(), () => {});
    this.modalEl.addClass('wb-drawer'); this.tools = this.body.createDiv({ cls: 'wb-draw-tools' }); const row = this.body.createDiv({ cls: 'wb-draw-row' }); this.hold = row.createDiv({ cls: 'wb-draw-map' }); this.globe = row.createDiv({ cls: 'wb-draw-globe' }); this.lay(); this.pick();
    this.scope.register(['Mod'], 'z', () => { this.undo(); return false; }); this.scope.register(['Mod', 'Shift'], 'z', () => { this.redo(); return false; });
  }
  private lay(): void {
    window.clearTimeout(this.late); this.late = 0; this.z = 1; this.x = this.y = 0; this.held = undefined; this.sheet = new Sheet(this.now.wide, 720); this.sheet.replay(this.now); this.small = this.now.wide ? new Sheet(true, 512) : undefined; this.small?.replay(this.now); const h = this.hold; h.empty(); h.toggleClass('is-wide', this.now.wide); this.view = canvas(this.sheet.w, this.sheet.h)[1]; const c = this.view.canvas; h.append(c); c.setAttr('aria-label', 'The map. Click or drag to paint on it, and scroll to come closer.');
    this.ring = h.createSvg('svg', { cls: 'wb-draw-ring', attr: { viewBox: `0 0 ${this.now.wide ? 2 : 1} 1` } }); const at = (e: MouseEvent): [number, number] => { const b = c.getBoundingClientRect(); return [(e.clientX - b.left) / b.height, (e.clientY - b.top) / b.height]; };
    this.zooms(h); c.oncontextmenu = e => e.preventDefault(); c.toggleClass('is-hand', this.hand);
    c.addEventListener('wheel', e => { e.preventDefault(); if (this.stroke || this.held) return; this.zoom(Math.exp(-Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 16 : 1))) * (e.ctrlKey ? 0.012 : 0.0022)), at(e)); }, { passive: false });
    c.onpointerdown = e => {
      if (this.stroke || this.held) return; c.setPointerCapture(e.pointerId); if (e.button || this.hand) { this.held = { id: e.pointerId, from: at(e), x: this.x, y: this.y }; c.addClass('is-held'); return; }
      this.settle(); const p = this.onMap(at(e)), r = fine(SIZES[this.size]![1] / this.z); this.keep(); this.touched = true; this.sure = false; const { land } = this;
      if (!this.erasing && isStamp(land)) { const all = new Sheet(this.now.wide, 512), spots = new Spots(land, this.now.wide); all.replay(this.now); for (const s of all.stamps) if (s.k === land) spots.add(s.x, s.y); const on = all.stands(); this.stroke = { k: land, r, at: [], n: [] }; this.way = { at: p, left: 0, spots, on: (x, y) => on(land, x, y) }; }
      else { if (!this.erasing) this.brush ??= this.now.brushes.push(this.edge) - 1; this.stroke = { k: this.erasing ? 'erase' : land, r, ...(this.erasing ? {} : { b: this.brush }), at: p.map(fine) }; }
      this.now.strokes.push(this.stroke); if (this.way) this.stamp(p); else this.put(0); this.pick(); this.changed(); };
    c.onpointermove = e => { const v = at(e), g = this.held; if (g) { this.look(this.z, g.x - (v[0] - g.from[0]) / this.z, g.y - (v[1] - g.from[1]) / this.z); return; } this.spot = this.hand ? undefined : v; this.ringed(); const s = this.stroke; if (!s) return; if (this.way) { this.stamp(this.onMap(v)); return; } const n = s.at.length, more = along([s.at[n - 2]!, s.at[n - 1]!], this.onMap(v), s.r); if (more.length) { s.at.push(...more.flat()); this.put(n); } };
    c.onpointerup = c.onpointercancel = () => { this.held = undefined; c.removeClass('is-held'); const s = this.stroke; if (s && this.small && this.z > 1) this.ball?.show(this.small.picture()); this.stroke = this.way = undefined; if (s && !s.at.length) { this.now.strokes = this.past.pop() ?? []; this.pick(); this.changed(); this.tellOf('Trees and mountains stand on land. Paint some there first.'); } }; c.onpointerleave = () => { this.spot = undefined; this.ringed(); };
    this.ball?.stop(); this.ball = undefined; this.globe.empty(); this.globe.toggle(this.now.wide); if (this.now.wide) { this.ball = new Ball(this.globe); this.globe.createDiv({ cls: 'wb-soft wb-small', text: 'How it looks on a globe. Drag to turn it.' }); } this.paint(); if (this.small) this.ball?.show(this.small.picture());
  }
  /** Where the round brush of stamps was last, and how far it still goes before the next one. */
  private way?: { at: [number, number]; left: number; spots: Spots; on: (x: number, y: number) => boolean };
  /** Drops stamps along the way to a place: any one of the pictures each time, somewhere in the circle. */
  private stamp([u, v]: [number, number]): void {
    const s = this.stroke!, w = this.way!, k = s.k as Stamp, n = s.at.length, every = step(k, s.r), [x, y] = w.at, far = Math.hypot(u - x, v - y); let at = w.left;
    for (; at <= far; at += every) { const f = far ? at / far : 0, p = within(x + (u - x) * f, y + (v - y) * f, s.r, w.spots, w.on); if (p) { s.at.push(...p); s.n!.push(any()); } }
    w.left = at - far; w.at = [u, v]; if (s.at.length > n) this.put(n);
  }
  private put(from: number): void { const s = this.stroke!, b = s.b == null ? undefined : this.now.brushes[s.b]; this.sheet.put(s, b, from); this.small?.put(s, b, from); this.paint(); }
  private onMap([x, y]: [number, number]): [number, number] { return [x / this.z + this.x, y / this.z + this.y]; }
  /** The buttons over the map for how close it is. */
  private zooms(at: HTMLElement): void {
    const g = at.createDiv({ cls: 'wb-draw-zoom' }), b = (icon: string, name: string, run: () => void) => { const x = g.createEl('button', { attr: { 'aria-label': name } }); setIcon(x, icon); x.onclick = run; return x; }, mid = (): [number, number] => [this.now.wide ? 1 : 0.5, 0.5];
    b('plus', 'Closer', () => this.zoom(1.6, mid())); b('minus', 'Further away', () => this.zoom(1 / 1.6, mid())); b('maximize', 'All of the map', () => this.look(1, 0, 0));
    const h = b('hand', 'Move the map. The right mouse button does so too.', () => { this.hand = !this.hand; h.toggleClass('is-on', this.hand); h.setAttr('aria-pressed', String(this.hand)); this.view.canvas.toggleClass('is-hand', this.hand); }); h.toggleClass('is-on', this.hand); h.setAttr('aria-pressed', String(this.hand)); this.far = g.createSpan(); this.far.setText('1×');
  }
  /** Comes closer or goes further away, with one place staying where it is. */
  private zoom(by: number, [u, v]: [number, number]): void { const z = Math.max(1, Math.min(16, this.z * by)); this.look(z, this.x + u / this.z - u / z, this.y + v / this.z - v / z); }
  /** Looks at another part. What was drawn is stretched at first, and drawn sharply once it comes to rest. */
  private look(z: number, x: number, y: number): void {
    const w = this.now.wide ? 2 : 1; if (z < 1.02) z = 1; this.z = z; this.x = Math.max(0, Math.min(w - w / z, x)); this.y = Math.max(0, Math.min(1 - 1 / z, y)); this.far.setText(`${z < 10 && z % 1 ? z.toFixed(1) : Math.round(z)}×`);
    window.clearTimeout(this.late); this.late = window.setTimeout(() => this.settle(), 140); this.paint();
  }
  private settle(): void { window.clearTimeout(this.late); this.late = 0; const s = this.sheet; if (s.z === this.z && s.x === this.x && s.y === this.y) return; s.see(this.z, this.x, this.y); s.replay(this.now); this.paint(); }
  private paint(): void { if (this.due) return; this.due = window.requestAnimationFrame(() => { this.due = 0; const { view: g, sheet: s } = this, moved = s.z !== this.z || s.x !== this.x || s.y !== this.y, p = moved && this.last ? this.last : s.picture(), k = this.z / s.z, full = s.h * this.z; this.last = p; g.clearRect(0, 0, g.canvas.width, g.canvas.height); g.drawImage(p, (s.x - this.x) * full, (s.y - this.y) * full, p.width * k, p.height * k); if (this.z === 1 && !moved) this.ball?.show(p); }); }
  private last?: HTMLCanvasElement;
  /** The outline of what a click would paint. */
  private ringed(): void {
    const r = this.ring; r.empty(); if (!this.spot) return; const [x, y] = this.spot, k = SIZES[this.size]![1]; if (this.erasing) r.createSvg('circle', { attr: { cx: x, cy: y, r: k } }); else if (isStamp(this.land)) r.createSvg('circle', { attr: { cx: x, cy: y, r: k, fill: this.hue, 'fill-opacity': 0.25 } }); else r.createSvg('path', { attr: { d: this.outline(x, y, k), fill: this.hue, 'fill-opacity': 0.45 } });
  }
  private outline(x: number, y: number, k: number): string { const e = this.edge, l: string[] = []; for (let i = 0; i < e.length; i += 2) l.push(`${(x + e[i]! * k).toFixed(4)} ${(y + e[i + 1]! * k).toFixed(4)}`); return `M${l.join('L')}Z`; }
  private pick(): void {
    const g = this.tools; g.empty(); const choose = (name: string, l: readonly (readonly [string, boolean, () => void, string?])[]) => { const at = g.createDiv({ cls: 'wb-switch', attr: { role: 'group', 'aria-label': name } }); for (const [t, on, run, hue] of l) { const b = at.createEl('button', { cls: on ? 'is-on' : '', attr: { 'aria-pressed': String(on) } }); if (hue) b.createSpan({ cls: 'wb-swatch' }).style.background = hue; b.appendText(t); b.onclick = () => { run(); this.pick(); }; } };
    choose('Shape of the map', [['Square', !this.now.wide, () => this.shape(false)], ['Twice as wide', this.now.wide, () => this.shape(true)]]);
    choose('Size', SIZES.map(([n], i) => [n, this.size === i, () => { this.size = i; }] as const)); choose('Land', OFFERED.map(k => [LOOKS[k].name, !this.erasing && this.land === k, () => { this.land = k; this.erasing = false; }, LOOKS[k].colour] as const)); choose('Stamps', STAMPS.map(k => [STANDS[k].name, !this.erasing && this.land === k, () => { this.land = k; this.erasing = false; }, STANDS[k].colour] as const));
    const stamp = isStamp(this.land), b = g.createEl('button', { cls: 'wb-brush' + (this.erasing ? '' : ' is-on'), attr: stamp ? { 'aria-label': 'Round brush for stamps', title: 'Stamps go down one at a time, somewhere in a circle' } : { 'aria-label': 'Make another brush', title: 'Every click makes another brush' } }), s = b.createSvg('svg', { attr: { viewBox: '-1.9 -1.9 3.8 3.8' } }); if (stamp) s.createSvg('circle', { attr: { r: 1.1, fill: this.hue } }); else s.createSvg('path', { attr: { d: this.outline(0, 0, 1), fill: this.hue } }); b.onclick = () => { if (this.erasing) this.erasing = false; else if (!stamp) { this.edge = squiggle(); this.brush = undefined; } this.pick(); };
    const e = g.createEl('button', { cls: 'wb-brush' + (this.erasing ? ' is-on' : ''), attr: { 'aria-label': 'Round eraser', title: 'Round eraser', 'aria-pressed': String(this.erasing) } }); setIcon(e, 'eraser'); e.onclick = () => { this.erasing = !this.erasing; this.pick(); };
    const dice = new ButtonComponent(g).setIcon('dices').setTooltip('Makes a new map with land to start from. Undo brings back what was there.').onClick(() => this.surprise()); dice.buttonEl.addClass('wb-dice'); dice.buttonEl.createSpan({ text: 'Random continents' });
    const small = (icon: string, name: string, can: boolean, run: () => void) => { const x = new ButtonComponent(g).setIcon(icon).setTooltip(name).setDisabled(!can).onClick(run); x.buttonEl.setAttr('aria-label', name); }; small('undo-2', 'Undo', !!this.now.strokes.length || !!this.past.length, () => this.undo()); small('redo-2', 'Redo', !!this.undone.length, () => this.redo());
  }
  /** Keeps how it was before something is done. */
  private keep(): void { this.past.push([...this.now.strokes]); this.undone = []; }
  private surprise(): void { if (this.stroke) return; this.keep(); const d = continents(this.now.wide), n = this.now.brushes.length; this.now.brushes.push(...d.brushes); this.now.strokes = d.strokes.map(s => s.b == null ? s : { ...s, b: s.b + n }); this.look(1, 0, 0); this.settle(); this.again(); }
  private again(): void { this.touched = true; this.sure = false; this.sheet.replay(this.now); this.small?.replay(this.now); if (this.small) this.ball?.show(this.small.picture()); this.paint(); this.pick(); this.changed(); }
  private undo(): void { if (this.stroke || !this.now.strokes.length && !this.past.length) return; this.undone.push(this.now.strokes); this.now.strokes = this.past.pop() ?? this.now.strokes.slice(0, -1); this.again(); }
  private redo(): void { const l = this.undone.pop(); if (l && !this.stroke) { this.past.push(this.now.strokes); this.now.strokes = l; this.again(); } }
  /** What is drawn stays in the middle when the map gets wider or narrower. */
  private shape(wide: boolean): void { if (wide === this.now.wide) return; const by = wide ? 0.5 : -0.5; for (const s of new Set([this.now.strokes, ...this.past, ...this.undone].flat())) s.at = s.at.map((x, i) => i % 2 ? x : fine(x + by)); this.now.wide = wide; this.touched = true; this.lay(); this.changed(); }
  protected check() { return { can: this.now.strokes.some(s => s.k !== 'erase') && this.touched }; }
  protected async save(): Promise<void> {
    await planted();
    const s = new Sheet(this.now.wide, this.now.wide ? 2048 : 2880); s.replay(this.now); const blob = await new Promise<Blob | null>(yes => s.picture().toBlob(yes, 'image/png')); if (!blob) throw new Error('The map couldn’t be made into a picture.');
    const png = kept(new Uint8Array(await blob.arrayBuffer()), tidy(this.now)); this.done({ data: png.slice().buffer as ArrayBuffer, wide: this.now.wide }); this.sure = true;
  }
  close(): void { if (this.touched && !this.sure && this.now.strokes.length) { this.sure = true; this.tellOf('The map isn’t saved. Close it once more to throw it away.'); return; } this.ball?.stop(); window.clearTimeout(this.late); window.cancelAnimationFrame(this.due); super.close(); }
}
