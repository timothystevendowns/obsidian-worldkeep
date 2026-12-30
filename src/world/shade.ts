// Gives each region's name the colour it is drawn in on the vault's coloured maps, made light enough to read.
import type { App } from 'obsidian';
import type { Pin } from './globe';
import type { Setup } from './setup';

interface Picture { w: number; h: number; px: Uint8ClampedArray }

async function open(app: App, path: string, w: number): Promise<Picture | undefined> {
  const f = app.vault.getFileByPath(path); if (!f) return undefined;
  const image = await createImageBitmap(new Blob([await app.vault.readBinary(f)])), h = Math.max(1, Math.round(w * image.height / image.width)), g = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingQuality = 'high'; g.drawImage(image, 0, 0, w, h); image.close();
  return { w, h, px: g.getImageData(0, 0, w, h).data };
}
/** The commonest solid colour round a spot, looking a little further each time, as a name can lie just off its land. */
function nearest(p: Picture, x: number, y: number): number[] | undefined {
  for (const reach of [4, 10, 20, 32]) {
    const seen = new Map<number, number>();
    for (let b = Math.max(0, y - reach); b <= Math.min(p.h - 1, y + reach); b++) for (let a = Math.max(0, x - reach); a <= Math.min(p.w - 1, x + reach); a++) {
      const i = (b * p.w + a) * 4, [r, g, v] = [p.px[i]!, p.px[i + 1]!, p.px[i + 2]!];
      if (p.px[i + 3] === 255 && Math.min(r, g, v) < 250) { const k = r << 16 | g << 8 | v; seen.set(k, (seen.get(k) ?? 0) + 1); }   // white is an island nobody coloured
    }
    const best = [...seen].sort((a, b) => b[1] - a[1] || (a[0] >> 16) - (b[0] >> 16))[0];
    if (best && best[1] >= 12) return [best[0] >> 16, best[0] >> 8 & 255, best[0] & 255];
  }
  return undefined;
}
/** The same hue, with its darkest part lifted to about two thirds. */
export function light(c: number[]): string {
  const hi = Math.max(...c), lo = Math.min(...c), spread = Math.min(90, (hi - lo) * 1.1), base = hi > lo ? 255 - spread : 214;
  return '#' + c.map(v => Math.round(base + (hi > lo ? (v - lo) / (hi - lo) * spread : 0)).toString(16).padStart(2, '0')).join('');
}

/** The coloured maps are only opened again when one of them changes. */
export function shader(app: App): (setup: Setup) => Promise<(pins: Pin[]) => void> {
  const known = new Map<string, { stamp: number; picture: Promise<Picture | undefined> }>();
  return async ({ regions: path }) => {
    if (!path) return () => {};
    const stamp = app.vault.getFileByPath(path)?.stat.mtime ?? 0; let one = known.get(path);
    if (one?.stamp !== stamp) { one = { stamp, picture: open(app, path, 4000) }; known.set(path, one); }
    const p = await one!.picture; if (!p) return () => {};
    return pins => {
      for (const q of pins) {
        if (q.t || q.c || q.k !== 2 && q.k !== 5) continue;
        const c = nearest(p, Math.trunc(q.u * p.w), Math.trunc(q.v * p.h)); if (c) q.t = light(c);
      }
    };
  };
}
