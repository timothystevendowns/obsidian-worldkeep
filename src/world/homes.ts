// The folders new notes go in, where someone has chosen them. Otherwise they go with most of the others.
export type Home = 'characters' | 'items' | 'lore' | 'factions' | 'campaigns' | 'players' | 'monster' | 'goal' | 'places';
export type Homes = Partial<Record<Home, string>>;
let chosen: Homes = {};
export const homes = (): Homes => chosen;
export const useHomes = (h: Homes = {}): void => { chosen = h; };
/** The folder chosen for something, or else `usual`, with a "/" at the end of either. */
export const homeOf = (k: Home, usual: () => string): string => chosen[k] ? chosen[k]!.replace(/^\/+|\/+$/g, '') + '/' : usual();
/** The folder most of these are in, or else `usual`. */
export function most(paths: string[], usual: string): string { const count = new Map<string, number>(); for (const p of paths) { const f = p.slice(0, p.lastIndexOf('/') + 1); count.set(f, (count.get(f) ?? 0) + 1); } return [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? usual; }
/** The folder that holds nearly all of these, itself or further down, or else `usual`. */
export function over(paths: string[], usual: string): string {
  let at = ''; for (;;) { const count = new Map<string, number>(); for (const p of paths) if (p.startsWith(at)) { const i = p.indexOf('/', at.length); if (i > 0) count.set(p.slice(0, i + 1), (count.get(p.slice(0, i + 1)) ?? 0) + 1); } const next = [...count].find(([, n]) => n >= paths.length * 0.8); if (!next) break; at = next[0]; }
  return at || !paths.length || paths.some(p => p.includes('/')) ? at || usual : '';
}
