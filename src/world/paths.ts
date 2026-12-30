// Roads, rivers and shipping routes that are drawn on the globe. Each kind is a layer in the vault, and a path is one of its lines.
import type { Change } from './edits';
import { Problem, last } from './index';
import { Layer, Line, drawing, layerFor, layersIn, readLayer } from './layers';

const NAMES: Record<string, string> = { road: 'Roads', river: 'Rivers', sea: 'Sea Routes' };
/** A path as the globe shows it: its kind, which line of the layer it is, and its points, to be sure that it is still the same one. */
interface Way { w: string; i: number; u: number[] }
/** What the globe asks for: `w` is the kind, `z` is 1 for the smaller size, `n` the name, `e` is 1 if it fades in at its start, `u` its points, `of` the path it takes the place of, and `all` if the other parts of the same name take the new name too. */
export interface Ask { do: string; w?: string; z?: number; n?: string; e?: number; all?: boolean; u?: number[]; of?: Way | null }

const SPOT = /<polyline\b[^>]*?(\/>|>\s*<\/polyline>)/g;
const safe = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const LOOKS: Record<string, string> = { road: 'stroke="#0b0b0b" stroke-dasharray="0.1 5"', river: 'stroke="#2f6fc4" data-drawn="1" data-flows="1"', sea: 'stroke="#1c4a9f" stroke-dasharray="0.1 5"' };
/** Whose map paths are drawn on, if it isn't the world's, and how high that map is for its width. */
export interface Sheet { place: string; tall: number }
const empty = (w: string, tall = 0.5): string => `<!doctype html>\n<meta charset="utf-8">\n<title>${NAMES[w]}</title>\n<meta name="starts" content="on">\n<style>body{margin:0;background:#7fa88c}svg{display:block;width:100%}</style>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4000 ${Math.round(4000 * tall)}" data-paths="${w}">\n<g fill="none" ${LOOKS[w]} stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">\n</g>\n</svg>\n`;

/** One layer's file. Only the text of the lines that change is touched, and what comes out must read as it should. */
class PathFile {
  layer!: Layer; box: number[] = []; has: Record<string, string>[] = [];
  private constructor(readonly path: string, readonly before: string | undefined, public text: string) {}
  static async open(w: string, files: Map<string, string>, on?: Sheet): Promise<PathFile> {
    const own = [...files].sort((a, b) => a[0] < b[0] ? -1 : 1).find(([, t]) => t.includes(`data-paths="${w}"`)), f = new PathFile(own?.[0] ?? `${layersIn(on?.place)}${NAMES[w]}.html`, own?.[1], own?.[1] ?? (on ? layerFor(on.place, empty(w, on.tall)) : empty(w)));
    if (!own && files.has(f.path)) throw new Problem(`${NAMES[w]}.html is there already, but no paths can be drawn in it.`);
    await f.read(f.text); return f;
  }
  private async read(text: string): Promise<void> {
    const layer = await readLayer(last(this.path).replace(/\.html$/, ''), text, async () => undefined, () => undefined), svg = text.match(/<svg[\s\S]*?<\/svg>/)?.[0], d = svg ? drawing(svg) : undefined;
    if (layer.e || layer.w == null || !d || d.lines.length !== layer.l.length || [...text.matchAll(SPOT)].length !== layer.l.length) throw new Problem(`${last(this.path)} can’t be read, so nothing was saved.`);
    this.text = text; this.layer = layer; this.box = d.box; this.has = d.lines.map(l => l[0]);
  }
  /** The line the globe means, if it is still as it was. */
  line(w: Way): Line {
    const l = this.layer.l[w.i];
    if (!l || l.u.length !== w.u.length || l.u.some((x, i) => Math.abs(x - w.u[i]!) >= 2e-5)) throw new Problem(`${last(this.path)} has changed since the map was drawn. Try again.`);
    return l;
  }
  private async change(text: string, lines: number, right: (l: Line[]) => boolean): Promise<void> {
    const odd = new Problem(`${last(this.path)} isn’t written as expected, so nothing was saved.`);
    await this.read(text); if (this.layer.l.length !== lines || !right(this.layer.l)) throw odd;
  }
  private spot(i: number): { at: number; text: string } { const m = [...this.text.matchAll(SPOT)][i]!; return { at: m.index, text: m[0] }; }
  /** `round` is what the line has from the groups round it, or from itself. */
  private element(a: Ask, name: string, round: Record<string, string>, own = false): string {
    const id = (round.id ?? '') === name && !own ? '' : ` id="${safe(name)}"`, size = a.z === 1 ? ' data-size="small"' : round['data-size'] == null ? '' : ' data-size="large"', fade = a.e === 1 ? ' data-fade="start"' : round['data-fade'] == null ? '' : ' data-fade="none"';
    const b = this.box, points: string[] = []; for (let i = 0; i < a.u!.length; i += 2) points.push(`${(b[0]! + a.u![i]! * b[2]!).toFixed(2)},${(b[1]! + a.u![i + 1]! * b[3]!).toFixed(2)}`);
    return `<polyline${id}${size}${fade} points="${points.join(' ')}"/>`;
  }
  private fits(l: Line | undefined, a: Ask, name: string): boolean { return !!l && l.d != null && (l.n ?? '') === name && (l.z === 1) === (a.z === 1) && (l.e === 1) === (a.e === 1) && l.u.length === a.u!.length && l.u.every((x, i) => Math.abs(x - a.u![i]!) < 3e-5); }
  async add(a: Ask, name: string): Promise<void> {
    // At the end of the outermost group, which says how the lines look.
    const end = this.text.lastIndexOf('</svg>'), g = end < 0 ? -1 : this.text.lastIndexOf('</g>', end); if (g < 0) throw new Problem(`${last(this.path)} isn’t written as expected, so nothing was saved.`);
    await this.change(this.text.slice(0, g) + this.element(a, name, {}) + '\n' + this.text.slice(g), this.layer.l.length + 1, l => this.fits(l[l.length - 1], a, name));
  }
  async replace(i: number, a: Ask, name: string): Promise<void> {
    const s = this.spot(i); await this.change(this.text.slice(0, s.at) + this.element(a, name, this.has[i]!, /\sid="/.test(s.text)) + this.text.slice(s.at + s.text.length), this.layer.l.length, l => this.fits(l[i], a, name));
  }
  async remove(i: number): Promise<void> {
    const s = this.spot(i), end = s.at + s.text.length, rest = JSON.stringify(this.layer.l.filter((_, k) => k !== i));
    await this.change(this.text.slice(0, s.at) + this.text.slice(this.text[end] === '\n' ? end + 1 : end), this.layer.l.length - 1, l => JSON.stringify(l) === rest);
  }
  async rename(i: number, name: string): Promise<void> {
    const s = this.spot(i), now = `<polyline id="${safe(name)}"` + s.text.replace(/\sid="[^"]*"/, '').slice('<polyline'.length);
    await this.change(this.text.slice(0, s.at) + now + this.text.slice(s.at + s.text.length), this.layer.l.length, l => (l[i]?.n ?? '') === name);
  }
}

/** The changes to the layers' files that the globe asks for. `layers` are those of the map it is on, by their paths. */
export async function ask(a: Ask, layers: Map<string, string>, on?: Sheet): Promise<{ changes: Change[]; said: string }> {
  const w = a.w || a.of?.w || '', of = a.of ?? undefined; a = { ...a, z: a.z ?? 0, e: a.e ?? 0 };
  if (!NAMES[w] || of && !NAMES[of.w]) throw new Problem('That isn’t a kind of path.');
  const name = (a.n ?? '').replace(/[\p{Cc}]/gu, ' ').trim(), open = new Map<string, PathFile>(); let said: string;
  const file = async (w: string) => { const f = open.get(w) ?? await PathFile.open(w, layers, on); open.set(w, f); return f; };
  if (a.do === 'delete') {
    if (!of) throw new Problem('There is no path to delete.');
    const f = await file(of.w), old = f.line(of); await f.remove(of.i); said = `${old.n ?? 'The path'} is deleted from the ${NAMES[of.w]} layer.`;
  } else {
    if (a.do !== 'save' || !a.u || a.u.length < 4 || a.u.length % 2 || a.u.some(x => !(x >= -0.5 && x <= 1.5))) throw new Problem('The path has no line.');
    const to = await file(w);
    if (of) {
      const from = await file(of.w), old = from.line(of), others = from.layer.l.flatMap((l, i) => i !== of.i && old.n != null && l.n === old.n ? [i] : []);
      if (a.all && (old.n ?? '') !== name) for (const i of others) await from.rename(i, name);
      if (of.w === w) await to.replace(of.i, a, name); else { await from.remove(of.i); await to.add(a, name); }
    } else await to.add(a, name);
    said = `${name || 'The path'} is ${of ? 'changed in' : 'added to'} the ${NAMES[w]} layer.`;
  }
  return { changes: [...open.values()].map(f => ({ path: f.path, before: f.before, after: f.text })), said };
}
