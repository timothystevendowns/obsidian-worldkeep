// Makes the globe's pictures from the vault's maps, away from Obsidian's own page so that nothing stutters.
// Colours here are as canvases give them: not yet multiplied by how solid a spot is.

/** The shadow round the land is as wide on any globe as on one of this size, in km, whose map leaves this many degrees out round each pole. */
const CAP = 11, RADIUS = 48_840 / 2 / (Math.PI * (1 - 2 * CAP / 180));

/** On one place's own map, the shadow is as wide as if the map were this much of the way round. */
const INNER = 0.13;
/** What is asked: the map, the one with the regions' colours if there is one, and which of the two pictures are wanted. A `flat` map is not wrapped round a ball. */
export interface Job { flat: boolean; inner: boolean; world: { map: Blob; want: boolean; /** Whether a picture of where the land is is wanted too. */ land?: boolean }; regions?: { map: Blob; want: boolean } }
export type Answer = { done: 'world' | 'regions' | 'land'; picture: Blob } | { finished: true } | { wrong: string };
interface Picture { w: number; h: number; px: Uint8ClampedArray<ArrayBuffer> }

const canvas = (w: number, h: number) => { const g = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })!; g.imageSmoothingQuality = 'high'; return g; };
function read(s: CanvasImageSource, w: number, h: number): Picture {
  const g = canvas(w, h); g.drawImage(s, 0, 0, w, h);
  return { w, h, px: g.getImageData(0, 0, w, h).data };
}
function draw(p: Picture): OffscreenCanvas { const g = canvas(p.w, p.h); g.putImageData(new ImageData(p.px, p.w, p.h), 0, 0); return g.canvas; }
const save = (p: Picture, type: string, quality?: number): Promise<Blob> => draw(p).convertToBlob({ type, quality });
/** A picture is made smaller when it is wider than `w`, never bigger. Without `h` it keeps its shape. */
async function open(b: Blob, w: number, h?: number): Promise<Picture> {
  const i = await createImageBitmap(b); h ??= w * i.height / i.width; const k = Math.min(1, i.width / w), p = read(i, Math.max(1, Math.trunc(w * k)), Math.max(1, Math.trunc(h * k + 1e-6))); i.close(); return p;
}

const smooth = (a: number, b: number, v: number): number => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Whether the sea was left out: at least a hundredth of the picture is see-through. */
function hasHoles({ px }: Picture): boolean { let n = 0; for (let i = 3; i < px.length; i += 4 * 37) if (px[i]! < 128) n++; return n > px.length / (4 * 37) / 100; }
/** Clears the faint edges of forests and mountains that were painted out over the sea, and leaves the land with a clean coast. */
function tidy({ px }: Picture): void { for (let i = 3; i < px.length; i += 4) { const a = px[i]!; if (a > 0 && a < 255) px[i] = Math.max(0, Math.min(255, (a - 110) * 255 / 110)); } }
/** Fills what is see-through with another picture of the same size. */
function fill({ px }: Picture, under: Picture): void {
  const u = under.px;
  for (let i = 0; i < px.length; i += 4) { const a = px[i + 3]! / 255; if (a === 1) continue; for (let c = 0; c < 3; c++) px[i + c] = px[i + c]! * a + u[i + c]! * (1 - a); px[i + 3] = 255; }
}
/** Takes off the line drawn round the map, and eases the colours at the left and right edges into each other where they meet at the back of the globe. */
function eased({ w, h, px: b }: Picture): void {
  const rim = Math.min(5, Math.trunc(w / 40)), reach = Math.trunc(w / 12), near = 60;
  for (let y = 0; y < h; y++) for (let x = 0; x < rim; x++) for (let c = 0; c < 3; c++) {
    b[(y * w + x) * 4 + c] = b[(y * w + 2 * rim - x) * 4 + c]!;
    b[(y * w + w - 1 - x) * 4 + c] = b[(y * w + w - 1 - 2 * rim + x) * 4 + c]!;
  }
  for (let y = 0; y < rim; y++) { b.copyWithin(y * w * 4, (2 * rim - y) * w * 4, (2 * rim - y + 1) * w * 4); b.copyWithin((h - 1 - y) * w * 4, (h - 1 - 2 * rim + y) * w * 4, (h - 2 * rim + y) * w * 4); }
  for (let c = 0; c < 3; c++) {
    const sum = new Float32Array(h + 1);
    for (let y = 0; y < h; y++) {
      let d = 0; for (let x = 0; x < 24; x++) d += b[(y * w + w - 1 - x) * 4 + c]! - b[(y * w + x) * 4 + c]!;
      sum[y + 1] = sum[y]! + Math.max(-40, Math.min(40, d / 24));
    }
    for (let y = 0; y < h; y++) {
      const a = Math.max(0, y - near), z = Math.min(h, y + near), d = (sum[z]! - sum[a]!) / (z - a) / 2;
      for (let x = 0; x < reach; x++) { const k = d * (1 - x / reach), i = (y * w + x) * 4 + c, j = (y * w + w - 1 - x) * 4 + c; b[i] = b[i]! + k; b[j] = b[j]! - k; }
    }
  }
}

/** The sea with a soft shadow round the land that will lie on it, which is what shows where the coast is. `part` is how much of the way round the world the map is wide.
 *  The shadow is as wide in km on every map and at every latitude. */
function shaded(sea: Picture, land: Picture, part: number, flat: boolean): void {
  const { w, h } = land, round = !flat, open = Math.PI - 2 * CAP * Math.PI / 180, across = w / (2 * Math.PI * RADIUS * part), down = flat ? across : h / (RADIUS * open);
  // How many pixels wide a km is on each row: a flat map stretches towards the poles.
  const wide = Array.from({ length: h }, (_, y) => flat ? across : across / Math.max(0.12, Math.cos((0.5 - (y + 0.5) / h) * open)));
  const b = new Float32Array(w * h);
  const soft = (km: number): Float32Array => {
    const a = new Float32Array(w * h); for (let i = 0; i < a.length; i++) a[i] = land.px[i * 4 + 3]! / 255;
    // Averaging three times over is as good as a true blur.
    for (let n = 0; n < 3; n++) {
      for (let y = 0; y < h; y++) {
        const r = Math.min(Math.trunc(w / 3), Math.max(1, Math.round(wide[y]! * km))), o = y * w, k = 1 / (2 * r + 1);
        const at = (x: number) => a[o + (round ? (x + w) % w : x < 0 ? 0 : x >= w ? w - 1 : x)]!;
        let s = 0; for (let x = -r; x <= r; x++) s += at(x);
        for (let x = 0; x < w; x++) { b[o + x] = s * k; s += at(x + r + 1) - at(x - r); }
      }
      const r = Math.max(1, Math.round(down * km)), k = 1 / (2 * r + 1), s = new Float64Array(w), row = (y: number) => (y < 0 ? 0 : y >= h ? h - 1 : y) * w;
      for (let y = -r; y <= r; y++) { const o = row(y); for (let x = 0; x < w; x++) s[x] = s[x]! + b[o + x]!; }
      for (let y = 0; y < h; y++) { const o = y * w, p = row(y + r + 1), q = row(y - r); for (let x = 0; x < w; x++) { a[o + x] = s[x]! * k; s[x] = s[x]! + b[p + x]! - b[q + x]!; } }
    }
    return a;
  };
  const far = soft(75), near = soft(14), dark = [8, 24, 70];
  for (let i = 0; i < w * h; i++) { const k = Math.max(0, Math.min(0.6, far[i]! * 0.5 + near[i]! * 0.4)); if (k) for (let c = 0; c < 3; c++) { const v = sea.px[i * 4 + c]!; sea.px[i * 4 + c] = v + (dark[c]! - v) * k; } }
}

/** A painted sea for the whole globe. It is worked out on the ball itself, so it has no edge and nothing bunches up at the poles. `part` is how much of the way round it is wide, for a flat one. */
function painted(w: number, h: number, flat: boolean, part = 1): Picture {
  const hash = (x: number, y: number, z: number) => { let n = Math.imul(x, 374_761_393) + Math.imul(y, 668_265_263) + Math.imul(z, 2_147_483_647) + 1_013 | 0; n = Math.imul(n ^ n >>> 13, 1_274_126_177); n ^= n >>> 16; return (n & 0xffff) / 65535; };
  const s = (t: number) => t * t * (3 - 2 * t);
  const noise = (x: number, y: number, z: number) => {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), a = s(x - i), b = s(y - j), c = s(z - k);
    const row = (j: number, k: number) => { const p = hash(i, j, k); return p + (hash(i + 1, j, k) - p) * a; }, sheet = (k: number) => { const p = row(j, k); return p + (row(j + 1, k) - p) * b; }, p = sheet(k);
    return p + (sheet(k + 1) - p) * c;
  };
  const clouds = (x: number, y: number, z: number, f: number) => { let t = 0, k = 0.5; for (let n = 0; n < 5; n++) { t += noise(x * f + 11, y * f + 23, z * f + 37) * k; k *= 0.55; f *= 2.07; } return t / 1.055; };
  const deep = [68, 108, 190], shallow = [62, 146, 192], pale = [112, 152, 202], px = new Uint8ClampedArray(w * h * 4).fill(255);
  for (let y = 0; y < h; y++) {
    const la = (0.5 - (y + 0.5) / h) * (flat ? h / w * 2 * Math.PI * part : Math.PI), sy = flat ? la : Math.sin(la), cy = flat ? 0.7 : Math.cos(la);
    for (let x = 0; x < w; x++) {
      const lo = ((x + 0.5) / w - 0.5) * 2 * Math.PI * part, X = flat ? lo : cy * Math.sin(lo), Z = flat ? 0 : cy * Math.cos(lo), i = (y * w + x) * 4;
      const warm = smooth(0.30, 0.72, clouds(X, sy, Z, 2.2) * 0.75 + cy * 0.25), wisp = smooth(0.5, 0.78, clouds(X + 5, sy, Z, 5)) * 0.65;
      for (let c = 0; c < 3; c++) { const v = deep[c]! + (shallow[c]! - deep[c]!) * warm; px[i + c] = Math.trunc(v + (pale[c]! - v) * wisp); }
    }
  }
  return { w, h, px };
}
/** Where the land is, if the sea was left out: solid there and clear at sea. If it wasn't left out, nobody knows, so all is clear. */
function landOf(land: Picture): Picture { const px = new Uint8ClampedArray(land.px.length); if (hasHoles(land)) { tidy(land); for (let i = 3; i < px.length; i += 4) px[i] = land.px[i]!; } return { ...land, px }; }
async function make({ flat, inner, world, regions }: Job, say: (a: Answer) => void): Promise<void> {
  if (world.want) {
    const land = await open(world.map, 8000, flat ? undefined : 4000);
    if (hasHoles(land)) { tidy(land); const under = read(draw(painted(2000, flat ? Math.round(2000 * land.h / land.w) : 1000, flat, inner ? 0.3 : 1)), land.w, land.h); shaded(under, land, inner ? INNER : 1, flat); fill(land, under); }
    if (!flat) eased(land); say({ done: 'world', picture: await save(land, 'image/jpeg', 0.9) });
  }
  if (world.land) say({ done: 'land', picture: await save(landOf(await open(world.map, 4096, flat ? undefined : 2048)), 'image/png') });
  if (regions?.want) {
    // Cut to the coast of the map they lie on, so the colours need not be neat at the sea.
    const p = await open(regions.map, 4096, flat ? undefined : 2048), on = await createImageBitmap(world.map), land = read(on, p.w, p.h); on.close();
    if (hasHoles(land)) { tidy(land); for (let k = 3; k < p.px.length; k += 4) p.px[k] = p.px[k]! * land.px[k]! / 255; }
    say({ done: 'regions', picture: await save(p, 'image/png') });
  }
}

const here = self as unknown as { onmessage: ((e: MessageEvent<Job>) => void) | null; postMessage(a: Answer): void };
here.onmessage = e => { make(e.data, a => here.postMessage(a)).then(() => here.postMessage({ finished: true }), x => here.postMessage({ wrong: x instanceof Error ? x.message : String(x) })); };
