// The card that makes and changes a player.
import { App, ButtonComponent, setIcon } from 'obsidian';
import { FRESH } from './characters';
import { Card, storyBox } from './forms';
import { copy } from './panes';
import { chipField } from './shown';
import { choosePictures } from './tokens';
import type { State } from './world';
import { isWords, label, words } from './world/characters';
import { Choice, choices, matches } from './world/entry';
import { last } from './world/index';
import { wrong as wrongName } from './world/pins';
import { Player, same } from './world/players';

export class PlayerCard extends Card {
  private now: Player; private notes: Choice[]; private file?: File; private shown?: string; private rows!: HTMLElement;
  /** The name of a campaign, however it is written. */
  private called(v: string): string { const to = isWords(v) ? undefined : this.state.index.find(v); return to ? last(to) : label(v); }
  constructor(app: App, private state: State, private was: Player, private campaigns: string[], private picture: (name?: string) => string | undefined, private keep: (now: Player, file?: File) => Promise<void>) { super(app, was.path ? 'Edit Player' : 'New Player', 'Save'); this.now = copy(was); this.notes = choices(state.index); }
  protected fill(): void {
    const d = this.now, again = () => this.changed(), list = this.body.createDiv({ cls: 'wb-list wb-block' }), first = list.createDiv({ cls: 'wb-character' }), face = first.createDiv({ cls: 'wb-face' }), beside = first.createDiv(), n = beside.createEl('input', { type: 'text', cls: 'wb-wide wb-named', value: d.name, placeholder: 'Name', attr: { 'aria-label': 'Name' } }); n.oninput = () => { d.name = n.value; again(); };
    const paint = () => {
      face.empty(); const src = d.picture && (d.picture.startsWith(FRESH) ? this.shown : this.picture(d.picture)), b = face.createEl('button', { cls: 'wb-face-picture', attr: { 'aria-label': 'Choose a portrait' } }); if (src) b.createEl('img', { attr: { src, alt: '' } }); else { setIcon(b.createSpan(), 'image-plus'); b.createSpan({ text: 'Portrait' }); }
      b.onclick = () => choosePictures(false, f => { if (!f[0]) return; this.forget(); this.file = f[0]; this.shown = URL.createObjectURL(f[0]); d.picture = FRESH + Date.now(); paint(); again(); });
      if (d.picture) new ButtonComponent(face).setButtonText('Remove').onClick(() => { d.picture = undefined; paint(); again(); });
    }; paint(); storyBox(beside, d.text, 7, this.state.index, this.notes, 'Notes about them. Type [[ to link anything in your vault.', v => { d.text = v; again(); });
    // What sessions tell is on their page already, so this is only for what isn't in one.
    this.rows = list.createDiv({ cls: 'wb-played' }); this.show(); const b = list.createDiv({ cls: 'wb-adder' }).createEl('button', { cls: 'wb-add', attr: { title: 'One that isn’t in your sessions. Those are on their page already.' } }); setIcon(b.createSpan(), 'plus'); b.createSpan({ text: 'Add a campaign' });
    b.onclick = () => { d.played.push({ campaign: '', characters: [] }); this.show(); again(); this.rows.querySelector<HTMLSelectElement>('.wb-played-in:last-child select')?.focus(); }; if (!this.was.path) n.focus();
  }
  private show(): void {
    const d = this.now, { index } = this.state, cast = this.notes.filter(c => c.detail === 'Character'); this.rows.empty();
    d.played.forEach((p, i) => {
      const r = this.rows.createDiv({ cls: 'wb-played-in' }), top = r.createDiv({ cls: 'wb-across' }), s = top.createEl('select', { cls: 'dropdown wb-wide', attr: { 'aria-label': 'Campaign' } }), now = p.campaign && this.called(p.campaign), all = [...new Set([...(now ? [now] : []), ...this.campaigns])]; if (!now) s.createEl('option', { value: '', text: 'Choose a campaign' });
      for (const c of all) s.createEl('option', { value: c, text: c }); s.value = now; s.onchange = () => { p.campaign = !s.value || index.find(s.value) ? s.value : words(s.value); this.changed(); };
      const x = top.createEl('button', { cls: 'clickable-icon', attr: { 'aria-label': `Take out ${now || 'this campaign'}` } }); setIcon(x, 'x'); x.onclick = () => { d.played.splice(i, 1); this.show(); this.changed(); };
      chipField(r, 'Characters', 'Whom they played', p.characters, () => this.changed(), q => matches(q, cast));
    });
  }
  protected check() {
    const name = this.now.name.trim().normalize('NFC'), alike = !!this.was.path && same(this.now, this.was), l = this.now.played.map(p => p.campaign && this.called(p.campaign)), why = alike || !name ? undefined : l.includes('') ? 'Choose a campaign, or take that line out.' : new Set(l).size < l.length ? 'A campaign is there twice.' : name === this.was.name ? undefined : wrongName(name, this.state.index, this.was.name);
    return { can: !alike && !!name && !why, why };
  }
  protected save(): Promise<void> { return this.keep(this.now, this.file); }
  private forget(): void { if (this.shown) URL.revokeObjectURL(this.shown); this.shown = undefined; }
  onClose(): void { this.forget(); super.onClose(); }
}
