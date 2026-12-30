// A map that was drawn here: the shapes of its brushes, where each was put down, and how that is kept inside the picture itself, so that it can be drawn on again.

/** Each is drawn over those before it where they meet. */
export const LANDS = ['grass', 'desert', 'hills', 'swamp', 'snow', 'waste'] as const;
export type Land = typeof LANDS[number];
/** What can be stamped on the land there is, one at a time. It never makes land by itself. */
export const STAMPS = ['trees', 'snowtrees', 'mountains'] as const;
export type Stamp = typeof STAMPS[number];
export const isStamp = (k: string): k is Stamp => (STAMPS as readonly string[]).includes(k);
/** One go of the brush: what it paints, how big, its shape, and where it was put down, as x and y one after another. Everything is in parts of the map's height. For stamps, `at` is where each one stands, and `n` a number each that says which picture it is and how big. */
export interface Stroke { k: Land | Stamp | 'erase'; r: number; b?: number; at: number[]; n?: number[] }
/** How wide a stamp is, and how far apart two may stand up and down, against side by side. */
export const SPACE: Record<Stamp, { wide: number; rows: number }> = { trees: { wide: 0.0115, rows: 0.65 }, snowtrees: { wide: 0.014, rows: 0.7 }, mountains: { wide: 0.07, rows: 0.4 } };
/** Which picture a new stamp is. */
export const any = (random: () => number = Math.random): number => Math.floor(random() * 1e4);
/** Where stamps of one sort stand, so that no two stand in the same place. */
export class Spots {
  private all = new Map<string, [number, number][]>(); private w: number; private h: number;
  constructor(k: Stamp, private wide: boolean) { this.w = SPACE[k].wide * 0.5; this.h = this.w * SPACE[k].rows; }
  private cell(x: number, y: number): [number, number] { return [Math.floor(x / this.w), Math.floor(y / this.h)]; }
  free(x: number, y: number): boolean { return (this.wide ? [x - 2, x, x + 2] : [x]).every(u => { const [i, j] = this.cell(u, y); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (this.all.get(`${i + a},${j + b}`)?.some(p => Math.hypot((p[0] - u) / this.w, (p[1] - y) / this.h) < 1)) return false; return true; }); }
  add(x: number, y: number): void { const k = this.cell(x, y).join(), l = this.all.get(k); if (l) l.push([x, y]); else this.all.set(k, [[x, y]]); }
}
/** How far a brush of this size is dragged before it stamps again: a bigger one does so more often, as it has more room to fill. */
export const step = (k: Stamp, r: number): number => { const { wide, rows } = SPACE[k]; return Math.min(wide * 0.9, wide * wide * rows / (2 * r * 0.4)); };
/** A place for one more stamp somewhere in the circle, if there is one that is free and that `on` allows. */
export function within(x: number, y: number, r: number, spots: Spots, on: (x: number, y: number) => boolean, random: () => number = Math.random): [number, number] | undefined {
  for (let i = 0; i < 5; i++) { const t = random() * 2 * Math.PI, o = Math.sqrt(random()) * r, u = fine(x + Math.cos(t) * o), v = fine(y + Math.sin(t) * o); if (v > 0 && v < 1 && spots.free(u, v) && on(u, v)) { spots.add(u, v); return [u, v]; } } return undefined;
}
/** Whether a place, seen from the middle of a brush and in parts of its size, is under it. */
export function under(brush: number[] | undefined, x: number, y: number): boolean {
  if (!brush) return x * x + y * y < 1; let is = false; for (let i = 0, j = brush.length - 2; i < brush.length; j = i, i += 2) { const a = brush[i + 1]!, b = brush[j + 1]!; if (a > y !== b > y && x < (brush[j]! - brush[i]!) * (y - a) / (b - a) + brush[i]!) is = !is; } return is;
}
/** Turns circles that were painted full into single stamps, scattered in them. */
function stamped(k: Stamp, circles: { x: number; y: number; r: number }[], wide: boolean, random: () => number): Stroke | undefined {
  const spots = new Spots(k, wide), at: number[] = [], n: number[] = [], { wide: w, rows } = SPACE[k];
  for (const c of circles) for (let i = Math.max(1, Math.round(Math.PI * c.r * c.r * 0.45 / (w * w * rows))); i > 0; i--) { const p = within(c.x, c.y, c.r, spots, () => true, random); if (p) { at.push(...p); n.push(any(random)); } }
  return at.length ? { k, r: fine(Math.max(...circles.map(c => c.r))), at, n } : undefined;
}
/** `wide` is a map twice as wide as it is high, which fits round a globe. A brush is the points of its edge. */
export interface Drawing { v: 1; wide: boolean; brushes: number[][]; strokes: Stroke[] }
export const blank = (wide: boolean): Drawing => ({ v: 1, wide, brushes: [], strokes: [] });
export const SIZES = [['Large', 0.17], ['Medium', 0.085], ['Small', 0.035]] as const;
const round = (x: number): number => Math.round(x * 1e4) / 1e4;
/** Where a brush goes down has to be closer, as one can be right up to a coast. */
export const fine = (x: number): number => Math.round(x * 1e5) / 1e5;

/** The edge of a new brush, round the middle and about one part across from there: a squiggle, never twice the same. */
export function squiggle(random: () => number = Math.random, points = 120): number[] {
  const waves = Array.from({ length: 22 }, (_, i) => ({ n: i + 2, a: (i < 5 ? 0.3 : 0.42) * (0.35 + random()) / Math.pow(i + 2, i < 5 ? 0.85 : 1.15), p: random() * 2 * Math.PI })), long = 1 + random() * 0.55, turn = random() * Math.PI, c = Math.cos(turn), s = Math.sin(turn);
  const edge = Array.from({ length: points }, (_, i) => { const t = i / points * 2 * Math.PI, r = Math.max(0.35, 1 + waves.reduce((x, w) => x + w.a * Math.sin(w.n * t + w.p), 0)), x = Math.cos(t) * r * long, y = Math.sin(t) * r / long; return [x * c - y * s, x * s + y * c] as const; });
  // However it came out, all brushes of one size cover about as much.
  const area = Math.abs(edge.reduce((a, [x, y], i) => { const [u, v] = edge[(i + 1) % points]!; return a + x * v - u * y; }, 0) / 2), k = Math.sqrt(Math.PI / area); return edge.flatMap(([x, y]) => [round(x * k), round(y * k)]);
}
/** The places along the way of a brush that is dragged, close enough together to run into each other. */
export function along([x, y]: [number, number], [u, v]: [number, number], r: number): [number, number][] { const far = Math.hypot(u - x, v - y), n = Math.floor(far / (r * 0.4)); return Array.from({ length: n }, (_, i) => { const f = (i + 1) * r * 0.4 / far; return [fine(x + (u - x) * f), fine(y + (v - y) * f)]; }); }
/** Leaves out the brushes that nothing was painted with. */
export function tidy(d: Drawing): Drawing { const used = [...new Set(d.strokes.flatMap(s => s.b ?? []))]; return { ...d, brushes: used.map(b => d.brushes[b]!), strokes: d.strokes.map(s => s.b == null ? s : { ...s, b: used.indexOf(s.b) }) }; }

/** Continents to start from, never twice the same: land in a few pieces, with islands, mountains and forests. */
export function continents(wide: boolean, random: () => number = Math.random): Drawing {
  const across = wide ? 2 : 1, between = (a: number, b: number) => a + (b - a) * random(), d = blank(wide); d.brushes = Array.from({ length: 16 }, () => squiggle(random));
  const far = ([x, y]: number[], [u, v]: number[]) => { let a = Math.abs(x! - u!); if (wide) a = Math.min(a, 2 - a); return Math.hypot(a, y! - v!); }, into = (x: number) => wide ? (x + 2) % 2 : x;
  const over: Record<Stamp, { x: number; y: number; r: number }[]> = { trees: [], snowtrees: [], mountains: [] }, put = (k: Land | Stamp, r: number, ...at: number[][]) => { for (const [x, y] of at) if (isStamp(k)) over[k].push({ x: fine(into(x!)), y: fine(y!), r }); else d.strokes.push({ k, r: fine(r), b: Math.floor(random() * d.brushes.length), at: [fine(into(x!)), fine(y!)] }); };
  // The middles of the continents, well away from each other. A map that isn't a whole world has one or two.
  const mids: number[][] = [], n = wide ? 4 + Math.floor(random() * 3) : 1 + Math.floor(random() * 2);
  for (let i = 0; i < n; i++) { let best: number[] = [], most = -1; for (let j = 0; j < 14; j++) { const p = wide ? [between(0, 2), between(0.24, 0.76)] : [between(0.34, 0.66), between(0.34, 0.66)], near = mids.length ? Math.min(...mids.map(m => far(m, p))) : random(); if (near > most) { most = near; best = p; } } mids.push(best); }
  const spots: { p: number[]; r: number; of: number }[] = [];
  mids.forEach((m, of) => {
    const big = between(0.75, 1.3) * (wide ? 1 : 1.25 / Math.sqrt(n)), lean = between(0, 2 * Math.PI); let p = m;
    for (let i = 0, k = 6 + Math.floor(random() * 5); i < k; i++) { spots.push({ p, r: between(0.05, 0.105) * big, of }); const from = spots.filter(s => s.of === of), next = from[Math.floor(random() * from.length)]!, t = lean + (random() < 0.5 ? Math.PI : 0) + between(-0.9, 0.9), o = next.r * between(0.8, 1.35); p = [next.p[0]! + Math.cos(t) * o, Math.max(0.12, Math.min(0.88, next.p[1]! + Math.sin(t) * o * 0.85))]; if (!wide) p = p.map(x => Math.max(0.14, Math.min(0.86, x))); }
  });
  for (const s of spots) put('grass', s.r, s.p);
  // Headlands and small islands along the coasts, and a few chains further out
  for (const s of spots) for (let i = 0; i < 3; i++) { const t = between(0, 2 * Math.PI), o = s.r * between(1, 1.7); put('grass', between(0.007, 0.024), [s.p[0]! + Math.cos(t) * o, s.p[1]! + Math.sin(t) * o]); }
  for (let i = 0; i < (wide ? 5 : 2); i++) { let x = between(0.1, across - 0.1), y = between(0.15, 0.85), t = between(0, 2 * Math.PI); for (let j = 0; j < 7; j++) { put('grass', between(0.005, 0.02), [x, y]); t += between(-0.5, 0.5); x += Math.cos(t) * 0.035; y = Math.max(0.05, Math.min(0.95, y + Math.sin(t) * 0.035)); } }
  // Woods here and there. Sand and snow are left for whoever draws on.
  for (const { p, r } of spots) { const at = (o: number) => { const t = between(0, 2 * Math.PI); return [p[0]! + Math.cos(t) * r * o, p[1]! + Math.sin(t) * r * o]; }; if (random() < 0.7) put('trees', r * between(0.3, 0.48), at(0.3), at(0.45), at(0.5)); }
  // A range runs from one part of a continent to another
  for (let of = 0; of < n; of++) {
    const l = spots.filter(s => s.of === of); let a = l[0]!, b = l[1] ?? a, most = 0; for (const s of l) for (const t of l) { const o = far(s.p, t.p); if (o > most && o < 0.42) { most = o; a = s; b = t; } }
    const wave = between(-0.05, 0.05), steps = Math.max(3, Math.ceil(most / 0.022)), line = Array.from({ length: steps }, (_, i) => { const f = i / (steps - 1), q = Math.sin(f * Math.PI) * wave; return [a.p[0]! + (b.p[0]! - a.p[0]!) * f + q + between(-0.008, 0.008), a.p[1]! + (b.p[1]! - a.p[1]!) * f - q + between(-0.008, 0.008)]; });
    // Not out at sea, where two parts of a continent have water between them.
    const dry = line.filter(p => l.some(s => far(s.p, p) < s.r * 0.75)); for (const p of dry) put('mountains', between(0.016, 0.03), p);
  }
  // What stands on the land goes down last, as new land clears what stood there.
  d.strokes.push(...STAMPS.flatMap(k => stamped(k, over[k], wide, random) ?? [])); return d;
}

const HEAD = [137, 80, 78, 71, 13, 10, 26, 10], OWN = 'wbDr';
const TABLE = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const sum = (b: Uint8Array): number => { let c = 0xffffffff; for (const x of b) c = TABLE[(c ^ x) & 255]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
/** The parts of a PNG: what each is called, where it starts and how long what it holds is. */
function parts(png: Uint8Array): { name: string; at: number; size: number }[] {
  if (HEAD.some((x, i) => png[i] !== x)) return []; const out: { name: string; at: number; size: number }[] = [], view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  for (let at = 8; at + 12 <= png.length;) { const size = view.getUint32(at), name = String.fromCharCode(...png.subarray(at + 4, at + 8)); if (at + 12 + size > png.length) break; out.push({ name, at, size }); at += 12 + size; } return out;
}
/** The same picture, with the drawing it was made from inside it. */
export function kept(png: Uint8Array, d: Drawing): Uint8Array {
  const end = parts(png).find(p => p.name === 'IEND'); if (!end) return png; const data = new TextEncoder().encode(JSON.stringify(tidy(d))), part = new Uint8Array(12 + data.length), view = new DataView(part.buffer);
  view.setUint32(0, data.length); for (let i = 0; i < 4; i++) part[4 + i] = OWN.charCodeAt(i); part.set(data, 8); view.setUint32(8 + data.length, sum(part.subarray(4, 8 + data.length)));
  const out = new Uint8Array(png.length + part.length); out.set(png.subarray(0, end.at)); out.set(part, end.at); out.set(png.subarray(end.at), end.at + part.length); return out;
}
/** Forests and mountains were lands of their own once. Now they are grass with something standing on it. */
const OLD: Record<string, Stamp> = { forest: 'trees', mountain: 'mountains' };
function renewed(s: Stroke, wide: boolean): Stroke[] {
  const was = OLD[s.k], k = was ?? s.k; if (!isStamp(k) || s.n) return [s]; let seed = 1 + Math.round((s.at[0]! + s.at[1]! * 3) * 1e5); const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const now = stamped(k, Array.from({ length: s.at.length / 2 }, (_, i) => ({ x: s.at[i * 2]!, y: s.at[i * 2 + 1]!, r: s.r })), wide, random); return [...(was ? [{ ...s, k: 'grass' as const }] : []), ...(now ? [now] : [])];
}
/** The drawing that is inside a picture, if there is one. */
export function drawn(png: Uint8Array): Drawing | undefined {
  const p = parts(png).find(p => p.name === OWN); if (!p) return undefined;
  try {
    const d = JSON.parse(new TextDecoder().decode(png.subarray(p.at + 8, p.at + 8 + p.size))) as Drawing, known = (k: string) => k in OLD || isStamp(k) || (LANDS as readonly string[]).includes(k), num = (l: unknown): l is number[] => Array.isArray(l) && l.length % 2 === 0 && l.every(x => typeof x === 'number' && isFinite(x));
    return d.v === 1 && Array.isArray(d.brushes) && d.brushes.every(num) && Array.isArray(d.strokes) && d.strokes.every(s => num(s.at) && s.r > 0 && (s.k === 'erase' || known(s.k) && (isStamp(s.k) && s.n ? Array.isArray(s.n) && s.n.length * 2 === s.at.length && s.n.every(x => Number.isInteger(x) && x >= 0) : s.b != null && !!d.brushes[s.b]))) ? { ...d, strokes: d.strokes.flatMap(s => renewed(s, d.wide)) } : undefined;
  } catch { return undefined; }
}
