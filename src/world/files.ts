// Finding the vault's maps by their names.
import { MAPS, WEB } from './assets';
import { last, order } from './index';

/** A map by its name, in the vault's Maps folder or a folder inside it. "Image - Map - Nimria Globe.png" may also be called "nimriaglobe.png",
 *  and one for the globe may say "Globe Map", or leave both words out in a folder for the globe. A PNG goes first, as only that can leave its sea see-through. */
export function mapFile(name: string, files: string[]): string | undefined {
  const bare = (s: string) => s.normalize('NFC').toLowerCase().replace(/image - map - /g, '').replace(/[^\p{L}\p{N}]/gu, ''), place = (s: string) => s.replace(/globe|map/g, ''), kinds = ['png', 'webp', 'jpg', 'jpeg'], wanted = bare(name);
  const found: [number, string][] = [];
  for (const f of files) {
    if (!f.startsWith(MAPS)) continue;
    const q = f.split('/'), home = q[q.length - 2]!, dot = f.lastIndexOf('.'), rank = kinds.indexOf(f.slice(dot + 1).toLowerCase()), own = bare(last(f.slice(0, dot)));
    if (rank < 0 || f.startsWith(WEB)) continue;
    const forGlobe = !MAPS.endsWith(`/${home}/`) && home.toLowerCase().includes('globe');
    if (wanted.endsWith('globe') ? (forGlobe || own.includes('globe')) && place(own) === place(wanted) : own === wanted && !forGlobe) found.push([rank, f]);
  }
  return found.sort((a, b) => a[0] - b[0] || order(a[1], b[1]))[0]?.[1];
}
