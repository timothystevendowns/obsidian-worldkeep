// Where Worldkeep keeps its own files: all in one folder at the top of the vault.
// Older versions kept them in Admin/Images. Those that are still there are used from there, until they are moved.
export let MAPS = '', /** What can be laid over a map, a package of one HTML file each. */ LAYERS = '', /** What is made for the globe and the website. */ WEB = '', TOKENS = '';
interface Kept { now: string; old: string; not?: string[]; set(at: string): void }
const ALL: Kept[] = [
  { now: 'Worldkeep/Map Layers/', old: 'Admin/Images/Maps/Globe Layers/', set: at => { LAYERS = at; } },
  { now: 'Worldkeep/Website/', old: 'Admin/Images/Maps/Globe Web/', set: at => { WEB = at; } },
  { now: 'Worldkeep/Tokens/', old: 'Admin/Images/Tokens/', set: at => { TOKENS = at.slice(0, -1); } },
  { now: 'Worldkeep/Maps/', old: 'Admin/Images/Maps/', not: ['Admin/Images/Maps/Globe Layers/', 'Admin/Images/Maps/Globe Web/'], set: at => { MAPS = at; } },
];
const behind = (k: Kept, files: string[]): boolean => files.some(f => f.startsWith(k.old) && !k.not?.some(n => f.startsWith(n))) && !files.some(f => f.startsWith(k.now));
/** Uses the folders that these files are in. */
export function settle(files: string[]): void { for (const k of ALL) k.set(behind(k, files) ? k.old : k.now); }
settle([]);
/** The folders that can still move into Worldkeep's own, from and to, in order. */
export const moves = (files: string[]): [string, string][] => ALL.filter(k => behind(k, files)).map(k => [k.old.slice(0, -1), k.now.slice(0, -1)]);
