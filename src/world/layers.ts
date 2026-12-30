// What can be laid over the whole world: a package of one HTML file, in the folder for layers, which holds lines, an effect over the ground, or both.
// The Mac app's Layers/README.md says how to write one. Nothing else in the file is used, so a layer can only draw.

import { LAYERS } from './assets';
import { last } from './index';
import type { Phases } from './moons';

const plainly = (s: string): string => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'), safely = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** The place whose own map a layer is for, as its file names it. One for the world names none. */
export const layerOf = (html: string): string | undefined => { const m = html.match(/<meta name="map" content="([^"]*)">/)?.[1]; return m ? plainly(m) : undefined; };
/** The same file, but for the map of a place. */
export function layerFor(place: string, html: string): string {
  const line = `<meta name="map" content="${safely(place)}">`; if (layerOf(html) != null) return html.replace(/<meta name="map" content="[^"]*">/, () => line);
  const at = html.match(/^\s*(<!doctype[^>]*>\s*)?(<html[^>]*>\s*)?(<head[^>]*>\s*)?/i)?.[0].length ?? 0; return html.slice(0, at) + line + '\n' + html.slice(at);
}
/** The folder for the layers of a place's map. */
export const layersIn = (place?: string): string => place == null ? LAYERS : `${LAYERS}${last(place)}/`;
/** `n` is its name, `p` the note about it, `c` its colour, `f` if it flows, `m` how much it sways, `d` 1 for an ink line and 2 for dots, `z` 1 for a smaller size, `e` 1 if it fades in, and `u` its points. */
export interface Line { n?: string; p?: string; c: string; f?: boolean; m?: number; d?: number; z?: number; e?: number; u: number[] }
export interface Sky { s: number[]; c: string[]; l: Line[]; i: { b: number[]; s: string }[]; n: { n: string; p?: string; u: number[] }[] }
/** `k` is its sky, `p` the picture its effect uses, `l` its lines, `s` its effect and `a` its lamps, `o` if it starts out chosen, `w` which kind of path it holds, and `e` what is wrong with it. */
export interface Layer { n: string; l: Line[]; s?: string; a?: string; k?: Sky; p?: string; o?: boolean; w?: string; e?: string; /** If it is a moon: its month, and when it is there. */ m?: Phases }

const numbers = (s: string | undefined): number[] => (s ?? '').split(/[ ,\n\t\r]+/).filter(Boolean).map(Number).filter(n => !Number.isNaN(n));
const colour = (c: string | undefined): string | undefined => c && /^#[0-9a-fA-F]{6}$/.test(c) ? c : undefined;

/** Something drawn: what it has from itself and the groups round it, and its numbers. */
export type Mark = [Record<string, string>, number[]];
/** What an SVG drawing holds, or nothing if it can't be read. `paths` is the kind of path that can be drawn in it. */
export function drawing(svg: string): { box: number[]; sky: boolean; paths?: string; lines: Mark[]; stars: Mark[]; images: Mark[] } | undefined {
  const root = new DOMParser().parseFromString(svg.includes('xlink:') && !svg.includes('xmlns:xlink') ? svg.replace('<svg', '<svg xmlns:xlink="http://www.w3.org/1999/xlink"') : svg, 'text/xml').documentElement;
  const box = numbers(root.getAttribute('viewBox') ?? ''), sky = root.getAttribute('data-on') === 'sky', lines: Mark[] = [], stars: Mark[] = [], images: Mark[] = [];
  if (root.querySelector('parsererror') || root.nodeName !== 'svg' || box.length !== 4 || !(box[2]! > 0 && box[3]! > 0)) return undefined;
  // A line has what the groups round it have, unless it says otherwise.
  const read = (e: Element, over: Record<string, string>) => {
    const all = { ...over }; for (const a of Array.from(e.attributes)) all[a.name] = a.value;
    const n = (k: string) => { const v = e.getAttribute(k); return v == null || v.trim() === '' ? NaN : Number(v); };
    if (e.nodeName === 'circle' && !isNaN(n('cx')) && !isNaN(n('cy'))) stars.push([all, [n('cx'), n('cy'), isNaN(n('r')) ? 1 : n('r')]]);
    if (e.nodeName === 'image' && !isNaN(n('x')) && !isNaN(n('y')) && n('width') > 0 && n('height') > 0) images.push([all, [n('x'), n('y'), n('width'), n('height')]]);
    if (e.nodeName === 'polyline') { const v = numbers(e.getAttribute('points') ?? ''); if (v.length >= 4 && v.length % 2 === 0) lines.push([all, v]); }
    for (const c of Array.from(e.children)) read(c, all);
  };
  read(root, {});
  return { box, sky, paths: sky ? undefined : root.getAttribute('data-paths') ?? undefined, lines, stars, images };
}

/** `picture` gives a picture's address by its name in the file, and `note` the note about something by its name. */
export async function readLayer(name: string, html: string, picture: (name: string) => Promise<string | undefined>, note: (name: string) => string | undefined): Promise<Layer> {
  const layer: Layer = { n: name, l: [] };
  if (/<meta[^>]*name="starts"[^>]*content="on"/.test(html)) layer.o = true;
  for (const m of html.matchAll(/<script[^>]*x-shader\/x-(fragment|places)[^>]*>([\s\S]*?)<\/script>/g)) {
    const code = m[2]!.trim(), places = m[1] === 'places';
    if (!(places ? /\bLight\s+light\s*\(/ : /\b(vec4\s+layer|vec3\s+shade|vec4\s+sky)\s*\(/).test(code)) return { n: name, l: [], o: layer.o, e: `Its effect has no “${places ? 'light' : 'layer'}” function` };
    layer[places ? 'a' : 's'] = code;
  }
  const image = layer.s != null ? html.match(/<img[^>]*src="([^"]*)"/)?.[1] : undefined;
  if (image != null) {
    layer.p = await picture(image);
    if (!layer.p) return { n: name, l: [], o: layer.o, e: `Its picture, ${image.slice(0, 60)}, isn’t in the layers folder` };
  }
  const svg = html.match(/<svg[\s\S]*?<\/svg>/)?.[0];
  if (!svg) { if (layer.s == null && layer.a == null) layer.e = 'It has neither lines nor an effect'; return layer; }

  const d = drawing(svg);
  if (d && !d.sky) layer.w = d.paths;
  if (!d || !(d.lines.length || layer.w != null || d.sky && (d.stars.length || d.images.length))) { delete layer.s; delete layer.a; layer.e = 'Its lines can’t be read'; return layer; }
  const { box, lines, stars, images } = d;
  const five = (x: number) => Math.round(x * 1e5) / 1e5, place = (q: number[]) => q.map((v, i) => five((v - box[i % 2]!) / box[2 + i % 2]!));
  const made = lines.map(([a, q]): Line => {
    const n = a.id || undefined, sway = Number(a['data-shimmer'] ?? 0), dash = a['stroke-dasharray'];
    return {
      n, p: n && note(n), c: colour(a.stroke) ?? '#ffffff', f: a['marker-end'] == null && a['data-flows'] == null ? undefined : true, m: sway > 0 ? Math.min(1, sway) : undefined,
      d: dash != null && dash !== 'none' ? 2 : a['data-drawn'] == null ? undefined : 1, z: a['data-size'] === 'small' ? 1 : undefined, e: a['data-fade'] === 'start' ? 1 : undefined, u: place(q),
    };
  });
  if (!d.sky) { layer.l = made; return layer; }
  const sky: Sky = { s: [], c: [], l: made, i: [], n: [] }, found = new Map<string, number[][]>();
  const named = (a: Record<string, string>, q: number[]) => { if (!a.id) return; const l = found.get(a.id) ?? []; found.set(a.id, l); for (let i = 0; i + 1 < q.length; i += 2) l.push([q[i]!, q[i + 1]!]); };
  for (const [a, q] of lines) named(a, place(q));
  for (const [a, q] of stars) { const u = place(q.slice(0, 2)); sky.s.push(...u, q[2]!); sky.c.push(colour(a.fill) ?? '#ffffff'); named(a, u); }
  for (const [a, q] of images) {
    const f = a.href ?? a['xlink:href'], s = f && await picture(f); if (!s) { layer.e = 'One of its pictures isn’t in the layers folder'; continue; }
    const u = place([q[0]!, q[1]!, q[0]! + q[2]!, q[1]! + q[3]!]); sky.i.push({ b: [u[0]!, u[1]!, five(u[2]! - u[0]!), five(u[3]! - u[1]!)], s }); named(a, u);
  }
  sky.n = [...found].map(([n, q]) => { const x = q.map(p => p[0]!); return { n, p: note(n), u: [(Math.min(...x) + Math.max(...x)) / 2, Math.min(0.99, Math.max(...q.map(p => p[1]!)) + 0.012)] }; });
  layer.k = sky; return layer;
}
