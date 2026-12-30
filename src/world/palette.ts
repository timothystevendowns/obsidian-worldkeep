// The two colours that suit a picture best: a primary one, and a secondary one it can blend into.
type Lab = [number, number, number];
const up = (v: number): number => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4, down = (v: number): number => v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;
/** Colours as the eye tells them apart: how light, and two ways of being coloured. */
export function lab(r: number, g: number, b: number): Lab {
  const [x, y, z] = [up(r / 255), up(g / 255), up(b / 255)], l = Math.cbrt(0.4122214708 * x + 0.5363325363 * y + 0.0514459929 * z), m = Math.cbrt(0.2119034982 * x + 0.6806995451 * y + 0.1073969566 * z), s = Math.cbrt(0.0883024619 * x + 0.2817188376 * y + 0.6299787005 * z);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function rgb([L, a, b]: Lab): [number, number, number] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}
/** The nearest colour a screen can show, less strong if it must be. */
export function hex(c: Lab): string {
  let k = 1, v = rgb(c); while (k > 0 && v.some(x => x < -0.001 || x > 1.001)) { k -= 0.04; v = rgb([c[0], c[1] * k, c[2] * k]); } return '#' + v.map(x => Math.round(255 * Math.min(1, Math.max(0, down(Math.min(1, Math.max(0, x)))))).toString(16).padStart(2, '0')).join('');
}
const strong = (c: Lab): number => Math.hypot(c[1], c[2]), apart = (a: Lab, b: Lab): number => Math.hypot((a[0] - b[0]) * 0.7, (a[1] - b[1]) * 2, (a[2] - b[2]) * 2);
/** `pixels` are red, green, blue and how solid, for a small square picture. Only what is inside the circle counts, and most of all what is near its middle. */
export function pair(pixels: ArrayLike<number>, side: number): [string, string] {
  const all: { c: Lab; w: number }[] = []; for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const i = (y * side + x) * 4, d = Math.hypot(x + 0.5 - side / 2, y + 0.5 - side / 2) / (side / 2); if (d > 1 || pixels[i + 3]! < 128) continue; all.push({ c: lab(pixels[i]!, pixels[i + 1]!, pixels[i + 2]!), w: 1.3 - 0.7 * d });
  }
  if (!all.length) return ['#8a8f98', '#4a4e57'];
  // Groups of like colours. Each new one begins at what is furthest from those there are, so it always comes out the same.
  const mids: Lab[] = [[...all].sort((a, b) => strong(b.c) - strong(a.c))[Math.floor(all.length / 50)]!.c]; while (mids.length < 9) { let best = all[0]!.c, far = -1; for (const { c, w } of all) { const f = Math.min(...mids.map(m => apart(m, c))) * w; if (f > far) { far = f; best = c; } } if (far < 0.03) break; mids.push(best); }
  let size: number[] = []; for (let n = 0; n < 12; n++) {
    const sum = mids.map(() => [0, 0, 0, 0]); for (const { c, w } of all) { let k = 0, near = Infinity; mids.forEach((m, i) => { const f = apart(m, c); if (f < near) { near = f; k = i; } }); const s = sum[k]!; s[0]! += c[0] * w; s[1]! += c[1] * w; s[2]! += c[2] * w; s[3]! += w; }
    sum.forEach((s, i) => { if (s[3]) mids[i] = [s[0]! / s[3]!, s[1]! / s[3]!, s[2]! / s[3]!]; }); size = sum.map(s => s[3]!);
  }
  const whole = size.reduce((a, b) => a + b, 0), found = mids.map((c, i) => ({ c, part: size[i]! / whole })).filter(f => f.part > 0.012);
  // Strong colours stand for a picture better than its greys and browns, and very dark or pale ones say little.
  const worth = (f: { c: Lab; part: number }): number => (strong(f.c) + 0.012) * f.part ** 0.38 * Math.max(0.12, 1 - Math.abs(f.c[0] - 0.62) * 1.5), first = found.reduce((a, b) => worth(b) > worth(a) ? b : a);
  const other = found.filter(f => apart(f.c, first.c) > 0.13 && strong(f.c) > 0.035), second = other.length ? other.reduce((a, b) => worth(b) * Math.min(0.4, apart(b.c, first.c)) > worth(a) * Math.min(0.4, apart(a.c, first.c)) ? b : a) : undefined;
  // On a ring or a dot they must be seen, so they are made a little stronger, and neither too dark nor too pale.
  const clear = (c: Lab, low: number, high: number): Lab => { const s = strong(c), k = s < 0.02 ? 1 : Math.min(1.7, Math.max(1, 0.12 / s)); return [Math.min(high, Math.max(low, c[0])), c[1] * k, c[2] * k]; }, a = clear(first.c, 0.55, 0.82);
  // A picture of one colour blends into a deeper shade of it.
  let b: Lab = second ? clear(second.c, 0.42, 0.8) : [a[0] - 0.24, a[1] * 1.05, a[2] * 1.05]; if (apart(a, b) < 0.12) b = [a[0] > 0.65 ? a[0] - 0.24 : a[0] + 0.2, b[1], b[2]]; return [hex(a), hex(b)];
}
/** A deeper shade, for something with only one colour. */
export function deeper(colour: string): string { const c = lab(parseInt(colour.slice(1, 3), 16), parseInt(colour.slice(3, 5), 16), parseInt(colour.slice(5, 7), 16)); return hex([Math.max(0.2, c[0] - 0.2), c[1], c[2]]); }
