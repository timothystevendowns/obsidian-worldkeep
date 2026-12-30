// The settings of a page whose notes only need a folder to go in.
import { App, TFolder } from 'obsidian';
import { Card, offers } from './forms';
import { Choice, matches } from './world/entry';
import { FEATURES, Feature } from './world/features';
import { hall, ground } from './world/atlas';
import { campaignHome, newPlayer } from './world/campaigns';
import { home as characterHome } from './world/characters';
import { Home, Homes, homes, useHomes } from './world/homes';
import type { Index } from './world/index';
import { place } from './world/records';
import { home as thingHome } from './world/things';

/** What each page makes notes of. */
export const MAKES: Partial<Record<Feature, [Home, string][]>> = {
  characters: [['characters', 'New characters']], items: [['items', 'New items']], lore: [['lore', 'New lore']],
  sessions: [['campaigns', 'New campaigns and one shots'], ['players', 'New players']], beasts: [['monster', 'New beasts'], ['goal', 'New goals']],
};
/** Where new ones go when no folder was chosen: with most of the others. */
export function usualHome(k: Home, index: Index): string {
  const chosen = homes(), up = (p: string) => p.slice(0, Math.max(0, p.lastIndexOf('/'))); useHomes({});
  try { return up(k === 'characters' ? characterHome(index) : k === 'factions' ? hall(index) : k === 'items' || k === 'lore' ? thingHome(k, index) : k === 'campaigns' ? campaignHome(index) : k === 'players' ? newPlayer('', index).path : k === 'places' ? ground(index) : place(k, '', index)); } finally { useHomes(chosen); }
}
/** What to keep of what is in the box: nothing if that is where they would go anyway. */
export const chosenHome = (k: Home, v: string, index: Index): string => v === usualHome(k, index) ? '' : v;
const clean = (s: string): string => s.trim().replace(/^\/+|\/+$/g, '').normalize('NFC');
/** A box to choose a folder in, which can be a new one. */
export function folderBox(app: App, at: HTMLElement, name: string, value: string, hint: string, set: (v: string) => void): void {
  const hold = at.createDiv({ cls: 'wb-box' }), i = hold.createEl('input', { type: 'text', cls: 'wb-wide', value, placeholder: hint, attr: { 'aria-label': name } }), all = app.vault.getAllLoadedFiles().filter((f): f is TFolder => f instanceof TFolder && !f.isRoot()).map((f): Choice => ({ name: f.path, detail: '', link: f.path, key: f.path.toLowerCase() }));
  i.addEventListener('input', () => set(clean(i.value))); offers(i, () => { const q = i.value.trim(); return !q || all.some(f => f.key === q.toLowerCase()) ? [] : matches(q, all); }, c => { i.value = c.name; set(clean(c.name)); });
}
export class HomesCard extends Card {
  private now: Homes = { ...homes() };
  constructor(app: App, private f: Feature, private index: Index, private keep: (h: Homes) => Promise<void>) { super(app, FEATURES[f].settings, 'Save'); }
  protected fill(): void {
    for (const [k, name] of MAKES[this.f] ?? []) { this.body.createEl('h4', { text: `${name} go in` }); folderBox(this.app, this.body, `${name} go in`, this.now[k] || usualHome(k, this.index), 'The folder most of the others are in', v => { v = chosenHome(k, v, this.index); if (v) this.now[k] = v; else delete this.now[k]; this.changed(); }); }
    this.body.createDiv({ cls: 'wb-soft wb-small wb-note', text: 'This is only for new ones. Notes are known by what their properties say, so you can move them wherever you like.' });
  }
  protected check() { const same = (a: Homes, b: Homes) => (MAKES[this.f] ?? []).every(([k]) => (a[k] ?? '') === (b[k] ?? '')), bad = Object.values(this.now).some(v => /[\\:*?"<>|#^[\]]/.test(v)); return { can: !bad && !same(this.now, homes()), why: bad ? 'A folder’s name can’t have any of these in it: \\ : * ? " < > | # ^ [ ]' : undefined }; }
  protected save(): Promise<void> { return this.keep(this.now); }
}
