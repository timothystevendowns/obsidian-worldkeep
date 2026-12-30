// The settings of the places: which sorts there are, and how each looks on the map.
import { App, ButtonComponent, Menu, sanitizeHTMLToDom, setIcon } from 'obsidian';
import { Card, sortable } from './forms';
import { chosenHome, folderBox, usualHome } from './homes';
import type { State } from './world';
import { homes } from './world/homes';
import { ICONS, pinSvg } from './world/icons';
import { property } from './world/index';
import { DEFAULTS, PlaceType, isDot, placeTypes, usualHue, usualInk, usualSize, wrongTypes, writeTypes } from './world/kinds';

/** Those that Worldkeep makes itself, or treats in a way of their own. */
const FIXED = ['world', 'event location', 'shop', 'tavern', 'farm', 'temple'];
/** `was` is what a type is called in the notes now. */
export interface Renamed extends PlaceType { was?: string }
export class KindsCard extends Card {
  private list: Renamed[] = placeTypes().map(t => ({ ...t, was: t.type })); private home = homes().places ?? ''; private used = new Map<string, number>(); private rows!: HTMLElement;
  private first = writeTypes(placeTypes());
  constructor(app: App, private state: State, private keep: (l: Renamed[], home: string) => Promise<void>) { super(app, 'Place settings', 'Save'); for (const p of state.index.places) { const t = (property('type', state.index.text(p)) ?? '').replace(/["']/g, '').toLowerCase(); this.used.set(t, (this.used.get(t) ?? 0) + 1); } }
  protected fill(): void {
    this.body.createEl('h4', { text: 'Types of places' }); this.body.createDiv({ cls: 'wb-soft wb-small wb-note', text: 'Each has a pin on the map, with a colour and an icon, or only its name, in a colour and one of four sizes. Renaming a type renames it in its notes too. Drag the types into the order that matters to you: those at the top are seen from furthest away, and win where names are in each other’s way.' });
    this.rows = this.body.createDiv({ cls: 'wb-types' }); this.show();
    const foot = this.body.createDiv({ cls: 'wb-across' }); new ButtonComponent(foot).setButtonText('Add a type').onClick(() => { this.list.push({ type: '', icon: 'town' }); this.show(); this.changed(); this.rows.querySelector<HTMLInputElement>('.wb-type:last-child input[type=text]')?.focus(); });
    const left = DEFAULTS.filter(d => !this.list.some(t => t.type.toLowerCase() === d.type)); if (left.length) new ButtonComponent(foot).setButtonText('Bring back the usual ones').onClick(() => { this.list.push(...left.map(t => ({ ...t }))); this.show(); this.changed(); });
    this.body.createEl('h4', { text: 'New places go in' }); folderBox(this.app, this.body, 'New places go in', this.home || usualHome('places', this.state.index), 'The folder of the place they are part of', v => { this.home = chosenHome('places', v, this.state.index); this.changed(); });
    this.body.createDiv({ cls: 'wb-soft wb-small', text: 'Only for places that aren’t part of another.' });
  }
  private show(): void {
    const g = this.rows; g.empty();
    this.list.forEach((t, i) => {
      const r = g.createDiv({ cls: 'wb-type' }), top = t.was?.toLowerCase() === 'world'; if (top) r.createSpan(); else sortable(r, t.type || 'the new type', 1, (from, to) => { this.list.splice(to, 0, ...this.list.splice(from, 1)); this.show(); this.changed(); }); const now = () => t.colour ?? (t.icon ? usualHue(t) : usualInk(t.type)), size = () => t.size ?? usualSize(t.type), sized = (at: HTMLElement, n: number) => { at.addClass('wb-heading'); at.dataset.size = String(n); at.setText(`H${n}`); };
      // The colour that a type has anyway isn't kept as one of its own.
      { const hue = r.createEl('input', { type: 'color', value: now(), attr: { 'aria-label': `Colour of ${t.type || 'the new type'}` } }); hue.oninput = () => { t.colour = t.icon && hue.value === usualHue(t) ? undefined : hue.value; paint(); this.changed(); }; }
      const b = r.createEl('button', { cls: 'wb-type-icon', attr: { 'aria-label': `${t.icon ? 'Pin' : 'Size of the name'} of ${t.type || 'the new type'}` } }), paint = () => { b.empty(); if (t.icon) b.append(sanitizeHTMLToDom(pinSvg(t.icon, isDot(t)))); else sized(b.createSpan(), size()); b.style.color = t.icon ? now() : ''; }; paint();
      // The system's own menus show no pictures.
      b.onclick = e => {
        const m = new Menu().setUseNativeMenu(false), look = (icon: string, name: string, n = 0) => createFragment(f => { const s = f.createSpan({ cls: 'wb-pin-choice' }), at = s.createSpan(); if (icon) { at.append(sanitizeHTMLToDom(pinSvg(icon, isDot({ ...t, icon })))); at.style.color = t.icon ? now() : usualHue({ type: t.type, icon }); } else sized(at, n); s.appendText(name); });
        const put = (k: string, name: string) => m.addItem(x => x.setTitle(look(k, name)).setChecked(t.icon === k).onClick(() => { const hue = now(); if (!t.icon) t.colour = undefined; else t.colour = hue; t.icon = k; if (t.colour === usualHue(t)) t.colour = undefined; delete t.size; this.show(); this.changed(); })); ['Only its name, the biggest', 'Only its name, big', 'Only its name, smaller', 'Only its name, the smallest'].forEach((name, j) => m.addItem(x => x.setTitle(look('', name, j + 1)).setChecked(!t.icon && size() === j + 1).onClick(() => { if (t.icon) { t.icon = ''; t.colour = undefined; } t.size = j + 1; this.show(); this.changed(); })));
        if (!t.icon && t.colour) m.addItem(x => x.setTitle(['region', 'world'].includes(t.type.toLowerCase()) ? 'Back to the colour of its land' : 'Back to its usual colour').setIcon('undo-2').onClick(() => { t.colour = undefined; this.show(); this.changed(); }));
        m.addSeparator(); for (const [k, { name }] of Object.entries(ICONS)) put(k, name); m.showAtMouseEvent(e);
      };
      const n = r.createEl('input', { type: 'text', cls: 'wb-wide', value: t.type, placeholder: 'What it is called', attr: { 'aria-label': 'Name of the type' } }); n.oninput = () => { t.type = n.value; this.changed(); }; const fixed = !!t.was && FIXED.includes(t.was.toLowerCase()); if (fixed) { n.disabled = true; n.setAttr('title', 'Worldkeep makes these itself, so they keep their name.'); }
      const uses = this.used.get(t.was?.toLowerCase() ?? '') ?? 0, x = r.createEl('button', { cls: 'clickable-icon wb-end', attr: { 'aria-label': uses ? `${uses} ${uses === 1 ? 'place is' : 'places are'} of this type` : `Take out ${t.type || 'this type'}` } }); setIcon(x, 'x'); x.disabled = !!uses || fixed; if (fixed) x.setAttr('aria-label', 'Worldkeep makes these itself'); x.onclick = () => { this.list.splice(i, 1); this.show(); this.changed(); };
    });
  }
  protected check() { const same = writeTypes(this.list) === this.first && this.home === (homes().places ?? ''), why = same ? undefined : wrongTypes(this.list); return { can: !same && !why, why }; }
  protected save(): Promise<void> { return this.keep(this.list, this.home); }
}
