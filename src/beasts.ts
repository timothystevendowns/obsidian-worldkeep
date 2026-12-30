// The Beasts and Goals tab: every stat block and goal, with its XP, tokens and the sessions it was in.
import { Details, adder } from './details';
import { App, ButtonComponent, WorkspaceLeaf, sanitizeHTMLToDom, setIcon } from 'obsidian';
import { Card } from './forms';
import { Panes, Tool, copy, said } from './panes';
import { tokenRow } from './tokens';
import type { State, World } from './world';
import { ABILITIES, Block, PARTS, STATS, blank, blocks, html, modifier, rating, read, tokensOf, withBlock, withTokens, withXP, xpOf } from './world/beasts';
import { Change, apply } from './world/edits';
import { Index, Problem } from './world/index';
import { fileName } from './world/note';
import { Kind, Lore, Record_, challenge, newRecord, noteName, noteOf, place, records, kindOf } from './world/records';
import { Noted, afterwards, played } from './world/sessions';

export const BEASTS_VIEW = 'worldkeep-beasts';
/** A beast or goal not saved yet. It is kept when its card is closed. */
export interface Fresh { kind: Kind; name: string; xp: number; has: boolean; block: Block; tokens: string[] }
export const fresh = (kind: Kind = 'monster'): Fresh => ({ kind, name: '', xp: 0, has: true, block: blank('', 0), tokens: [] });
type Shown = Record_ & { blocks: string[]; tokens: string[] };

/** Creature types, as in "Large Dragon, Chaotic Evil". */
const SORTS = ['Aberration', 'Beast', 'Celestial', 'Construct', 'Dragon', 'Elemental', 'Fey', 'Fiend', 'Giant', 'Humanoid', 'Monstrosity', 'Ooze', 'Plant', 'Undead'];
const sortOf = (r: Shown): string[] => { const m = (r.blocks[0] && read(r.blocks[0])?.meta || '').toLowerCase(); return SORTS.filter(s => new RegExp(`\\b${s.toLowerCase()}`).test(m)); };

export class BeastsView extends Panes {
  private kind: Kind = 'monster'; private at?: string; private print = ''; private all: Shown[] = []; private index!: Index; private sessions: Noted[] = []; private tabs!: HTMLElement;
  constructor(leaf: WorkspaceLeaf, world: World, private draft: { now: Fresh }, private session: (path: string) => void) { super(leaf, world); }
  protected readonly of = 'beasts';
  getViewType(): string { return BEASTS_VIEW; }
  getDisplayText(): string { return 'Beasts and goals'; }
  getIcon(): string { return 'dragon-eye'; }
  protected adds(): Tool[] { return [{ icon: 'dragon-eye', name: 'New beast or goal', run: () => this.add() }]; }
  protected get mine(): string | undefined { return this.now?.path; }
  protected turnToRow(at: string): void { this.choose(at); }
  protected tools(): Tool[] {
    const r = this.now; if (!r) return []; const b = r.blocks[0] ? read(r.blocks[0]) : blank(r.name, r.xp);
    // A goal is only worth something, which is changed on its page.
    return [...this.usual(r.path, r.kind === 'goal' ? () => { const x = this.page.querySelector<HTMLInputElement>('input[type=number]'); x?.focus(); x?.select(); } : b ? () => this.alter(r, b, r.blocks.length ? 0 : undefined) : undefined), ...(r.kind === 'goal' || !b ? [this.deletion()] : [])];
  }
  protected above(at: HTMLElement): void {
    this.tabs = at.createDiv({ cls: 'wb-side-top' }).createDiv({ cls: 'wb-switch' });
    for (const [k, n] of [['monster', 'Beasts'], ['goal', 'Goals']] as const) { const b = this.tabs.createEl('button', { text: n, attr: { 'data-kind': k } }); b.onclick = () => { this.kind = k; this.choose(undefined); }; }
  }
  private on!: State['on'];
  protected take({ index, on }: State): boolean {
    this.on = on;
    const was = this.print; this.index = index; this.all = records(index).map(r => ({ ...r, blocks: blocks(index.text(r.path)), tokens: tokensOf(index.text(r.path)) })); this.sessions = played(index).sessions; if (this.at && !this.now) this.at = undefined; this.print = JSON.stringify([this.all, this.sessions, this.all.map(r => this.campaigns(r.path))]); return was !== this.print;
  }
  private get now(): Shown | undefined { return this.all.find(r => r.path === this.at); }
  choose(at?: string): void { this.at = at; if (this.now) this.kind = this.now.kind; this.message = undefined; this.page.scrollTop = 0; this.sides(); this.show(); this.list.querySelector('.is-on')?.scrollIntoView({ block: 'nearest' }); }

  protected sides(): void {
    this.tabs.querySelectorAll('button').forEach(b => { const on = b.dataset.kind === this.kind; b.toggleClass('is-on', on); b.setAttr('aria-pressed', String(on)); }); const top = this.list.scrollTop, mine = this.all.filter(r => r.kind === this.kind); this.list.empty();
    this.sieve.fill([...this.byCampaign<Shown>(), ...(this.kind === 'monster' ? [{ key: 'type', name: 'Type', of: (r: Shown) => sortOf(r) }, { key: 'challenge', name: 'Challenge', of: (r: Shown) => r.xp != null && challenge(r.xp) ? [challenge(r.xp)!] : [] }] : [])], mine);
    for (const r of mine) { if (!this.sieve.fits(r, [r.name])) continue; const b = this.list.createEl('button', { cls: 'wb-side-row' + (r.path === this.at ? ' is-on' : ''), attr: { 'aria-current': String(r.path === this.at), 'data-note': r.path } }); b.createSpan({ text: r.name }); if (r.xp != null) b.createSpan({ cls: 'wb-soft wb-small wb-end', text: `${said(r.xp)} XP` }); b.onclick = () => this.choose(r.path); }
    if (!this.list.childElementCount) this.list.createDiv({ cls: 'wb-soft wb-none', text: mine.length ? 'Nothing matches that.' : 'None yet.' }); this.list.scrollTop = top;
  }
  protected draw(): void {
    const g = this.page, r = this.now; if (!r) { g.createDiv({ cls: 'worldkeep-message', text: 'Choose one from the list, or add one with the plus at the top right. Saving a session also adds a note here for anything new in it.' }); return; }
    const beast = r.kind === 'monster', first = r.blocks[0] ? read(r.blocks[0]) : undefined, head = g.createDiv({ cls: 'wb-across' }); head.createEl('h2', { text: r.name });
    const line = g.createDiv({ cls: 'wb-across' }), xp = line.createEl('label', { cls: 'wb-pick', text: 'XP' }).createEl('input', { type: 'number', value: String(r.xp ?? 0), attr: { min: 0 } }); xp.onchange = () => { const n = Math.max(0, Math.trunc(+xp.value) || 0); if (n !== (r.xp ?? 0)) this.change(r, t => withXP(t, n, r.kind), `${r.name} is worth ${said(n)} XP, in every session too.`, true); };
    if (beast && r.xp != null && challenge(r.xp)) line.createSpan({ cls: 'wb-soft', text: `Challenge ${challenge(r.xp)}` });
    if (r.links.length) { const l = line.createSpan({ cls: 'wb-soft', text: 'See also ' }); r.links.forEach((n, i) => { if (i) l.appendText(', '); const p = this.index.find(n); if (p) l.createEl('a', { text: n, attr: { 'data-href': p } }); else l.appendText(n); }); }
    this.partOf(g, r.path);
    if (beast) {
      g.createEl('h3', { text: 'Tokens' }); tokenRow(this.app, g, r.tokens, () => ({ beast: r.name, meta: first?.meta ?? '' }), t => this.change(r, x => withTokens(x, t), `${r.name}’s tokens are saved.`, false));
      const bar = g.createDiv({ cls: 'wb-across' }); bar.createEl('h3', { text: r.blocks.length > 1 ? 'Stat blocks' : 'Stat block' }); if (!r.blocks.length) this.editButton(bar, 'Add stat block', r, blank(r.name, r.xp));
      r.blocks.forEach((h, i) => { g.append(sanitizeHTMLToDom(h)); const b = read(h); if (b) { if (i) this.editButton(g, 'Edit stat block', r, b, i); } else g.createDiv({ cls: 'wb-soft wb-small', text: 'This one was changed by hand in a way that can’t be edited here. Edit it in its note.' }); });
      const picture = !r.blocks.length && r.picture ? this.app.metadataCache.getFirstLinkpathDest(r.picture, r.path) : null; if (picture) g.createEl('img', { attr: { src: this.app.vault.getResourcePath(picture), alt: r.name } });
    }
    const rows = !this.on.sessions ? [] : this.sessions.flatMap(n => n.session.awards.filter(a => kindOf(a) === r.kind && noteName(r.kind, a.name).toLowerCase() === noteName(r.kind, r.name).toLowerCase()).map(a => ({ n, a }))); if (!rows.length) return;
    g.createEl('h3', { text: 'Sessions' }); const t = g.createDiv({ cls: 'wb-panel' }).createEl('table', { cls: 'wb-awards' }).createEl('tbody');
    for (const { n, a } of rows) { const tr = t.createEl('tr'), l = tr.createEl('td').createEl('a', { text: n.session.title }); l.onclick = () => this.session(n.path); tr.createEl('td', { cls: 'wb-soft', text: n.session.campaign }); tr.createEl('td', { text: n.session.date }); tr.createEl('td', { text: beast ? `${a.number} × ${said(a.xp)} XP` : `${said(a.number * a.xp)} XP` }); }
  }
  private editButton(at: HTMLElement, name: string, r: Shown, b: Block, i?: number): void { new ButtonComponent(at).setButtonText(name).onClick(() => this.alter(r, b, i)); }
  private alter(r: Shown, b: Block, i?: number): void { const card = new BlockCard(this.app, b, async now => { await this.write(r, t => withBlock(t, now, i), `${r.name}’s stat block is saved.`, true); }); if (!i) card.away = () => void this.remove(); card.open(); }

  private change(r: Shown, f: (t: string) => string, text: string, more: boolean): void { void this.run(() => this.made(r, f, text, more)); }
  /** As above, but a card stays open and says so if it can't be saved. */
  private async write(r: Shown, f: (t: string) => string, text: string, more: boolean): Promise<void> { const m = await this.made(r, f, text, more); this.message = m; await this.read(); this.message = m; this.sides(); this.show(); }
  /** Changes a note and, if it can matter to them, the sessions and charts. */
  private async made(r: Shown, f: (t: string) => string, text: string, more: boolean) {
    const { index } = await this.world.state(); if (!index.has(r.path)) throw new Problem(`${r.name}’s note is gone.`); const before = index.text(r.path), one: Change = { path: r.path + '.md', before, after: f(before) }; return { text, undo: await apply(this.app, more ? afterwards(index, [one]) : [one], `${r.name} is as it was.`) };
  }
  /** Goes to one by its note, wherever the list was. */
  async seek(path: string): Promise<void> { await this.read(); const r = this.all.find(r => r.path === path); if (r) { this.kind = r.kind; this.choose(path); this.list.querySelector('.is-on')?.scrollIntoView({ block: 'nearest' }); } }
  add(): void {
    if (!this.draft.now.name && !this.draft.now.xp) this.draft.now.kind = this.kind;
    new NewCard(this.app, this.draft, async d => {
      const { index } = await this.world.state(), name = d.name.trim(), path = place(d.kind, name, index); if (noteOf(index, d.kind, name) || index.notes.has(path.toLowerCase())) throw new Problem(`There is already a note called “${noteName(d.kind, name)}”.`);
      const c = newRecord(d.kind, name, d.xp, index); if (d.kind === 'monster') { if (d.has) c.after = withBlock(c.after!, { ...d.block, name }); c.after = withTokens(c.after!, d.tokens); }
      const m = { text: `Added ${name}.`, undo: await apply(this.app, afterwards(index, [c]), `${name} is gone again.`) }; await this.read(); this.kind = d.kind; this.choose(path); this.message = m; this.footer();
    }).open();
  }
}

/** Every part of a stat block but its name. */
const STAT: Record<string, string> = { AC: 'shield', Initiative: 'zap', HP: 'heart', Speed: 'footprints', Skills: 'graduation-cap', Resistances: 'shield-half', Vulnerabilities: 'shield-alert', Immunities: 'shield-check', 'Condition Immunities': 'shield-ban', Gear: 'backpack', Senses: 'eye', Languages: 'languages', CR: 'gauge' }, SECTION: Record<string, string> = { Traits: 'star', Actions: 'swords', 'Bonus Actions': 'plus-circle', Reactions: 'undo-2', 'Legendary Actions': 'crown', 'Lair Actions': 'mountain', Spellcasting: 'sparkles' };
function blockFields(to: HTMLElement, b: Block, changed: () => void, name = 'Add details'): void {
  const at = to.createDiv(), draw = () => {
    at.empty(); const text = (to: HTMLElement, value: string, hint: string, set: (v: string) => void) => { const i = to.createEl('input', { type: 'text', cls: 'wb-wide', value, placeholder: hint, attr: { 'aria-label': hint } }); i.oninput = () => { set(i.value); changed(); }; };
    const again = () => { draw(); offer(); changed(); };
    text(at, b.meta, 'Size, type and alignment', v => { b.meta = v; });
    at.createEl('h4', { text: 'Stats' }); const g = at.createDiv({ cls: 'wb-stats is-open' }), off = (to: HTMLElement, name: string, gone: () => void) => { const x = to.createEl('button', { cls: 'clickable-icon', attr: { 'aria-label': `Take off ${name}` } }); setIcon(x, 'x'); x.onclick = () => { gone(); again(); }; }; for (const f of b.fields) { g.createSpan({ cls: 'wb-soft', text: f.label || 'Note' }); text(g, f.value, f.label || 'Note', v => { f.value = v; }); off(g, f.label || 'this note', () => b.fields.remove(f)); }
    if (b.abilities.length === 6) {
      at.createEl('h4', { text: 'Abilities' }); const t = at.createDiv({ cls: 'wb-abilities' }); for (const h of ['', 'Score', 'Modifier', 'Save']) t.createSpan({ cls: 'wb-soft wb-small', text: h });
      b.abilities.forEach((a, i) => { t.createEl('b', { text: ABILITIES[i] }); const boxes = a.map((v, k) => { const x = t.createEl('input', { type: 'number', value: String(v), attr: { 'aria-label': `${ABILITIES[i]} ${['score', 'modifier', 'save'][k]}` } }); x.oninput = () => {
        // Changing a score moves its modifier and save by the same step.
        const n = Math.trunc(+x.value) || 0; if (!k) { const step = modifier(n) - modifier(a[0]!); a[1]! += step; a[2]! += step; boxes[1]!.value = String(a[1]); boxes[2]!.value = String(a[2]); } a[k] = n; changed(); }; return x; }); });
    }
    for (const s of b.sections) {
      const top = at.createDiv({ cls: 'wb-across' }); top.createEl('h4', { text: s.name }); off(top, s.name, () => b.sections.remove(s));
      s.entries.forEach((e, i) => {
        const row = at.createDiv({ cls: 'wb-part-row' }), l = row.createDiv(); text(l, e.name, 'Name (optional)', v => { e.name = v; }); const w = l.createEl('textarea', { cls: 'wb-wide', text: e.text, placeholder: 'What it does', attr: { rows: Math.min(8, Math.max(2, Math.ceil(e.text.length / 95))) } }); w.value = e.text; w.oninput = () => { e.text = w.value; changed(); };
        new ButtonComponent(row).setIcon('x').setTooltip(`Remove ${e.name || 'this'}`).onClick(() => { s.entries.splice(i, 1); again(); });
      });
      new ButtonComponent(at).setButtonText(`Add to ${s.name}`).onClick(() => { s.entries.push({ name: '', text: '' }); again(); });
    }
  }; draw();
  // Pressing one adds it, and leaves the tiles where they are.
  const put = (f: () => void) => () => { f(); draw(); changed(); }, offer = adder(to, name, () => [
    { name: 'Stats', all: STATS.map(l => ({ name: l, icon: STAT[l] ?? 'plus', on: b.fields.some(f => f.label === l), add: put(() => { const n = STATS.indexOf(l), i = b.fields.findIndex(f => STATS.indexOf(f.label) > n); b.fields.splice(i < 0 ? b.fields.length : i, 0, { label: l, value: '' }); }) })) },
    { name: 'Sections', all: PARTS.map(p => ({ name: p, icon: SECTION[p] ?? 'plus', on: b.sections.some(s => s.name === p), add: put(() => { b.sections.push({ name: p, entries: [{ name: '', text: '' }] }); }) })) },
  ]);
}

class BlockCard extends Card {
  private b: Block; constructor(app: App, b: Block, private keep: (b: Block) => Promise<void>) { super(app, 'Stat Block', 'Save'); this.b = copy(b); }
  protected check() { return { can: !!this.b.name.trim() }; }
  protected fill(): void { const i = this.body.createEl('input', { type: 'text', cls: 'wb-half', value: this.b.name, placeholder: 'Name' }); i.oninput = () => { this.b.name = i.value; this.changed(); }; blockFields(this.body.createDiv({ cls: 'wb-list wb-block' }), this.b, () => this.changed()); }
  protected save(): Promise<void> { return this.keep(this.b); }
}

class NewCard extends Card {
  private shown = false; constructor(app: App, private draft: { now: Fresh }, private keep: (d: Fresh) => Promise<void>) { super(app, 'New Beast or Goal', 'Save'); }
  protected check() { return { can: !!fileName(this.draft.now.name) }; }
  protected async save(): Promise<void> { await this.keep(this.draft.now); this.draft.now = fresh(this.draft.now.kind); }
  protected extra(foot: HTMLElement): void { new ButtonComponent(foot).setButtonText('Clear').onClick(() => { this.draft.now = fresh(this.draft.now.kind); this.fill(); this.changed(); }); }
  protected fill(): void {
    const at = this.body, d = this.draft.now, beast = d.kind === 'monster'; at.empty(); const top = at.createDiv({ cls: 'wb-across' }), kinds = top.createDiv({ cls: 'wb-switch' }); for (const [k, n] of [['monster', 'Beast'], ['goal', 'Goal']] as const) { const b = kinds.createEl('button', { text: n, cls: d.kind === k ? 'is-on' : '', attr: { 'aria-pressed': String(d.kind === k) } }); b.onclick = () => { d.kind = k; this.fill(); this.changed(); }; }
    const name = top.createEl('input', { type: 'text', cls: 'wb-wide', value: d.name, placeholder: 'Name' }), xp = top.createEl('label', { cls: 'wb-pick', text: 'XP' }).createEl('input', { type: 'number', value: d.xp ? String(d.xp) : '', placeholder: '0', attr: { min: 0 } }); name.oninput = () => { d.name = name.value; this.changed(); };
    // The challenge rating line and the XP say the same thing, so changing one changes the other.
    xp.oninput = () => { d.xp = Math.max(0, Math.trunc(+xp.value) || 0); const f = d.block.fields.find(f => f.label === 'CR'); if (f && xpOf(d.block) !== d.xp) { f.value = rating(d.xp); const box = at.querySelector<HTMLInputElement>('.wb-stats input[aria-label="CR"]'); if (box) box.value = f.value; } this.changed(); };
    if (beast) {
      const list = at.createDiv({ cls: 'wb-list wb-block' });
      new Details(list, [{ name: 'About it', all: [
        { name: 'Stat block', icon: 'scroll-text', wide: true, has: () => d.has, start: () => { d.has = true; }, clear: () => { d.has = false; }, draw: g => blockFields(g, d.block, () => { const n = xpOf(d.block); if (n != null && n !== d.xp) { d.xp = n; xp.value = String(n); } this.changed(); }, 'Add to the stat block') },
        { name: 'Tokens', icon: 'circle-user-round', has: () => d.tokens.length > 0, clear: () => { d.tokens = []; }, draw: g => { const tokens = () => { g.empty(); tokenRow(this.app, g, d.tokens, () => ({ beast: d.name, meta: d.block.meta }), t => { d.tokens = t; tokens(); }); }; tokens(); } }] }], () => this.changed());
    }
    if (!this.shown) { this.shown = true; name.focus(); }
  }
}
