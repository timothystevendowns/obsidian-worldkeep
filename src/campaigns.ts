// The card that makes and changes a campaign, and the faces of those who are in it.
import { App, ButtonComponent, setIcon } from 'obsidian';
import { FRESH } from './characters';
import { Card, storyBox } from './forms';
import { copy } from './panes';
import { Details } from './details';
import { chipBox } from './shown';
import { choosePictures } from './tokens';
import type { State } from './world';
import { ALL, Campaign, List, nextName } from './world/campaigns';
import { person } from './world/characters';
import { Choice, choices, matches } from './world/entry';
import type { Index } from './world/index';
import { wrong as wrongName } from './world/pins';

export function faces(g: HTMLElement, all: { name: string; path?: string }[], index: Index, picture: (name: string, at: string) => string | undefined): void {
  const box = g.createDiv({ cls: 'wb-faces' }); for (const { name, path } of all) {
    const a = box.createEl('a', path ? { attr: { 'data-href': path } } : {}), face = path && person(path, index, new Map()).portrait, src = face && picture(face, path); if (src) a.createEl('img', { attr: { src, alt: '', loading: 'lazy' } }); else setIcon(a.createSpan({ cls: 'wb-no-face' }), 'user'); a.createSpan({ text: name });
  }
}

const NAMES: Record<List, { name: string; hint: string; first: string; icon: string }> = { characters: { icon: 'swords', name: 'Characters', hint: 'Who the players play', first: 'Character' }, npcs: { icon: 'users', name: 'Other characters', hint: 'Others who matter', first: 'Character' }, players: { icon: 'gamepad-2', name: 'Players', hint: 'Who plays', first: 'Player' } };
export class CampaignCard extends Card {
  private now: Campaign; private notes: Choice[]; private file?: File; private shown?: string; private begun: string;
  /** `name` is for one that sessions name already. */
  constructor(app: App, private state: State, private was: Campaign, private name: string, private all: Campaign[], private picture: (name?: string) => string | undefined, private keep: (now: Campaign, file?: File) => Promise<void>) {
    super(app, was.path ? was.one ? 'Edit One Shot' : 'Edit Campaign' : 'New Campaign', 'Save'); this.now = copy(was); this.notes = choices(state.index); this.begun = was.path || name ? '' : nextName(all, was.one); if (!was.path) this.now.name = name || this.begun;
  }
  protected fill(): void {
    const d = this.now, again = () => this.changed(), list = this.body.createDiv({ cls: 'wb-list wb-block' }), first = list.createDiv({ cls: 'wb-character' }), face = first.createDiv({ cls: 'wb-face is-splash' }), beside = first.createDiv(), n = beside.createEl('input', { type: 'text', cls: 'wb-wide wb-named', value: d.name, placeholder: 'Name', attr: { 'aria-label': 'Name' } }); n.oninput = () => { d.name = n.value; again(); }; n.disabled = !!this.name;
    const kind = beside.createDiv({ cls: 'wb-what' }).createEl('label', { cls: 'wb-pick', text: 'It is a' }).createEl('select', { cls: 'dropdown', attr: { 'aria-label': 'Kind' } }); kind.createEl('option', { value: '', text: 'Campaign' }); kind.createEl('option', { value: '1', text: 'One shot' }); kind.value = d.one ? '1' : '';
    kind.onchange = () => { d.one = !!kind.value; if (!this.was.path && !this.name && d.name.startsWith(this.begun)) { const rest = d.name.slice(this.begun.length); this.begun = nextName(this.all, d.one); n.value = d.name = this.begun + rest; } again(); };
    const paint = () => {
      face.empty(); const src = d.picture && (d.picture.startsWith(FRESH) ? this.shown : this.picture(d.picture)), b = face.createEl('button', { cls: 'wb-face-picture', attr: { 'aria-label': 'Choose a picture' } }); if (src) b.createEl('img', { attr: { src, alt: '' } }); else { setIcon(b.createSpan(), 'image-plus'); b.createSpan({ text: 'Picture' }); }
      b.onclick = () => choosePictures(false, f => { if (!f[0]) return; this.forget(); this.file = f[0]; this.shown = URL.createObjectURL(f[0]); d.picture = FRESH + Date.now(); paint(); again(); });
      if (d.picture) new ButtonComponent(face).setButtonText('Remove').onClick(() => { d.picture = undefined; paint(); again(); });
    }; paint(); storyBox(beside, d.text, 7, this.state.index, this.notes, 'What it is about. Type [[ to link anything in your vault.', v => { d.text = v; again(); });
    new Details(list, [{ name: 'Who is in it', all: ALL.map(k => { const { name, hint, first, icon } = NAMES[k], near = this.notes.filter(c => c.detail === first); return { name, icon, when: () => k === 'players' || this.state.on.characters, has: () => d[k].length > 0, clear: () => { d[k].length = 0; }, draw: at => chipBox(at, name, hint, d[k], again, q => matches(q, near), k === 'players' ? 'New player' : null) }; }) }], again);
    n.focus(); n.setSelectionRange(n.value.length, n.value.length);
  }
  protected check() {
    const bare = (c: Campaign) => JSON.stringify([c.name.trim(), c.one, c.text.trim(), c.picture, ...ALL.map(k => c[k])]), same = !!this.was.path && bare(this.now) === bare(this.was), name = this.now.name.trim().normalize('NFC'), none = !name || !!this.begun && name === this.begun.trim();
    const why = same || none || this.was.path && name === this.was.name ? undefined : wrongName(name, this.state.index, this.was.name); return { can: !same && !none && !why, why };
  }
  protected save(): Promise<void> { return this.keep(this.now, this.file); }
  private forget(): void { if (this.shown) URL.revokeObjectURL(this.shown); this.shown = undefined; }
  onClose(): void { this.forget(); super.onClose(); }
}
