// Draws the sand and the snow of the map drawer, from nothing but sums, so they are Worldkeep's own. Each fits on to itself on every side.
// node scripts/textures.mjs <folder>, which gets a .ppm of each
import { writeFileSync } from 'node:fs';
const chance = s => () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2 ** 32; };
/** Smooth noise from -1 to 1, that repeats after 1 both ways. `a` and `b` are how many bumps fit across and down. */
function noise(a, b, seed) {
  const r = chance(seed), g = Array.from({ length: a * b }, () => { const t = r() * 2 * Math.PI; return [Math.cos(t), Math.sin(t)]; }), f = t => t * t * t * (t * (t * 6 - 15) + 10), mix = (x, y, t) => x + (y - x) * t;
  return (x, y) => { x = (x % 1 + 1) % 1 * a; y = (y % 1 + 1) % 1 * b; const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, d = (p, q) => { const [gx, gy] = g[(j + q) % b * a + (i + p) % a]; return gx * (u - p) + gy * (v - q); }; return 1.5 * mix(mix(d(0, 0), d(1, 0), f(u)), mix(d(0, 1), d(1, 1), f(u)), f(v)); };
}
const layers = (a, b, n, seed) => { const l = Array.from({ length: n }, (_, i) => noise(a << i, b << i, seed + i)); return (x, y) => l.reduce((s, f, i) => s + f(x, y) / 2 ** i, 0); };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), blend = (p, q, t) => p.map((c, i) => c + (q[i] - c) * clamp(t));
/** The land's height as a picture, lit from the top left. */
function drawn(n, height, colour) { const out = Buffer.alloc(n * n * 3), e = 1 / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, h = height(u, v), light = (h - height(u - e, v - e)) * n; colour(h, light, u, v).forEach((c, i) => { out[(y * n + x) * 3 + i] = clamp(Math.round(c), 0, 255); }); } return Buffer.concat([Buffer.from(`P6 ${n} ${n} 255\n`), out]); }
// Sand: long dunes, each with a soft side and a sharp crest, that lean and run into each other.
{ const bend = layers(2, 2, 3, 11), fine = layers(3, 9, 3, 41), grain = noise(184, 184, 71), size = noise(3, 3, 5);
  const wave = t => { t -= Math.floor(t); return t < .74 ? (t / .74) ** 1.5 : ((1 - t) / .26) ** 1.2; };
  const height = (x, y) => (.35 + .65 * clamp(.55 + size(x, y))) * wave(5 * y + x + .85 * bend(x, y)) * .05 + fine(x, y) * .008;
  writeFileSync(process.argv[2] + '/desert.ppm', drawn(368, height, (h, l, x, y) => blend(blend([236, 190, 122], [250, 214, 152], h * 13 + .1), l > 0 ? [255, 230, 178] : [204, 150, 88], Math.min(.42, Math.abs(l) * .6)).map(c => c + grain(x, y) * 4))); }
// Snow: wide soft drifts, with blue in their shade.
{ const bend = layers(2, 2, 2, 23), wide = layers(2, 4, 3, 57), fine = layers(6, 14, 2, 93), size = noise(3, 4, 8);
  const height = (x, y) => (Math.sin(2 * Math.PI * (4 * y - x + .7 * bend(x, y))) * .5 + .5) ** 1.6 * .04 * clamp(.5 + size(x, y)) + wide(x, y) * .025 + fine(x, y) * .003;
  writeFileSync(process.argv[2] + '/snow.ppm', drawn(500, height, (h, l) => blend([243, 245, 249], l > 0 ? [255, 254, 250] : [196, 208, 236], Math.min(.85, Math.abs(l) * 1.6)))); }
