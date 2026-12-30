// Town maps in notes: a picture with pins on it, kept as a wb-map block in the note itself.
import { App, FuzzySuggestModal, Keymap, MarkdownPostProcessorContext, MarkdownRenderChild, Menu, Notice, Plugin, TAbstractFile, TFile, setIcon } from 'obsidian';
import './plan/plan.js';
import { Card } from './forms';
import type { World } from './world';
import { apply } from './world/edits';
import { Index, Problem, last } from './world/index';
import { simple } from './world/entry';

interface PlanPin { u: number; v: number; p: string | null; n: string }
interface PlanData { map: string; pins: PlanPin[] }
interface Kept { k: number; u: number; v: number }
declare global { interface Window { WorldkeepPlan: { parse(t: string): PlanData; write(d: PlanData): string; mount(el: HTMLElement, d: PlanData, env: Record<string, unknown>): void } } }
const FENCE = 'wb-map', views = new Map<string, Kept>();

/** A line at the top of the window about what was done, with a way to undo it. */
export function told(text: string, undo?: () => Promise<string>): void {
  const note = new Notice(createFragment(f => { f.createDiv({ text }); if (undo) f.createDiv({ cls: 'wb-notice-row' }).createEl('button', { text: 'Undo' }).onclick = () => { note.hide(); undo().then(t => new Notice(t), e => new Notice(e.message)); }; }), undo ? 12_000 : 6_000);
}

class Plan extends MarkdownRenderChild {
  private data: PlanData;
  constructor(private world: World, private el: HTMLElement, private source: string, private path: string) { super(el); this.data = window.WorldkeepPlan.parse(source); }
  onload(): void { void this.draw(); }
  private async draw(): Promise<void> {
    const { app } = this.world, { map } = this.data, file = app.metadataCache.getFirstLinkpathDest(map, this.path), key = `${this.path} ${map}`, box = this.el.createDiv({ cls: 'worldkeep-plan' });
    const picture = file ? await this.world.picture(file.path) : undefined; if (!picture) { box.addClass('worldkeep-message'); box.setText(map ? `The picture ${map} isn’t in the vault.` : 'The first line of this block should name a picture.'); return; }
    window.WorldkeepPlan.mount(box, this.data, {
      picture, href: (p: string) => p, there: (p: string) => !!app.vault.getFileByPath(p + '.md'), open: (p: string, e: MouseEvent) => void app.workspace.openLinkText(p, this.path, Keymap.isModEvent(e)),
      hover: (p: string, event: MouseEvent, targetEl: HTMLElement) => app.workspace.trigger('hover-link', { event, source: 'preview', hoverParent: this, targetEl, linktext: p, sourcePath: this.path }),
      back: views.get(key), kept: (v: Kept) => views.set(key, v), menu: (at: { pin: PlanPin | null; u: number; v: number }, e: MouseEvent) => this.menu(box, at, e),
    });
  }
  private menu(box: any, { pin, u, v }: { pin: PlanPin | null; u: number; v: number }, e: MouseEvent): void {
    const m = new Menu(), { pins } = this.data;
    if (!pin) m.addItem(i => i.setTitle('New pin here').setIcon('map-pin').onClick(() => new PlanPinCard(this.world.app, this.world.latest, this.notes(), (p, n) => this.save([...pins, { u, v, p, n }], `${n} is pinned.`, 'The pin is gone again.')).open()));
    else {
      m.addItem(i => i.setTitle('Move').setIcon('move').onClick(() => box.plan.ask(`Click where ${pin.n} goes. Esc leaves it where it was.`, pin, (u: number, v: number) => void this.save(pins.map(q => q === pin ? { ...q, u, v } : q), `${pin.n} is moved.`, 'The pin is back where it was.').catch(e => told(e.message)))));
      m.addItem(i => i.setTitle('Delete').setIcon('trash-2').setWarning(true).onClick(() => void this.save(pins.filter(q => q !== pin), `The pin of ${pin.n} is deleted.${pin.p ? ' Its note is still in the vault.' : ''}`, 'The pin is back.').catch(e => told(e.message))));
    }
    m.showAtMouseEvent(e);
  }
  /** The notes to choose from: those kept with the town first. */
  private notes(): TFile[] {
    const near = this.path.slice(0, this.path.lastIndexOf('/') + 1), has = new Set(this.data.pins.map(p => p.p)), rank = (f: TFile) => has.has(f.path.slice(0, -3)) ? 2 : f.path.startsWith(near) ? 0 : 1;
    return this.world.app.vault.getMarkdownFiles().filter(f => [f.path.slice(0, -3).normalize('NFC')].some(p => this.world.latest?.isPlace(p) || this.world.latest?.isCharacter(p) || this.world.latest?.isLore(p)) && f.path !== this.path).sort((a, b) => rank(a) - rank(b) || a.basename.localeCompare(b.basename));
  }
  private async save(pins: PlanPin[], said: string, undone: string): Promise<void> {
    const { app } = this.world, f = app.vault.getFileByPath(this.path), before = f ? await app.vault.read(f) : '', at = before.indexOf(this.source); if (!f || at < 0) throw new Problem('This map changed just now. Try again.');
    told(said, await apply(app, [{ path: this.path, before, after: before.slice(0, at) + window.WorldkeepPlan.write({ map: this.data.map, pins }) + before.slice(at + this.source.length) }], undone));
  }
}

class PlanPinCard extends Card {
  private q = ''; private picked?: TFile; private only = false; private list!: HTMLElement;
  constructor(app: App, private index: Index | undefined, private notes: TFile[], private keep: (path: string | null, name: string) => Promise<void>) { super(app, 'New Pin', 'Pin It'); }
  protected fill(): void { const i = this.body.createEl('input', { type: 'text', cls: 'wb-wide', placeholder: 'Search the vault’s places, or type a name' }); i.oninput = () => { this.q = i.value.trim(); this.picked = undefined; this.show(); this.changed(); }; this.list = this.body.createDiv({ cls: 'wb-list' }); this.show(); i.focus(); }
  protected check() { const bad = this.only && /[[\]|]/.test(this.q); return { can: !bad && (!!this.picked || this.only && !!this.q), why: bad ? 'A name can’t have any of these in it: [ ] |' : undefined }; }
  protected save(): Promise<void> { return this.keep(this.picked ? this.picked.path.slice(0, -3).normalize('NFC') : null, this.picked?.basename ?? this.q); }
  /** What a place lies in, and for anything else its folder. */
  private where(p: string): string { const i = this.index; return i?.isPlace(p) ? [...i.around(p)].reverse().slice(0, 2).map(x => x.slice(x.lastIndexOf('/') + 1)).join(', ') : p.split('/').slice(1, -1).reverse().slice(0, 2).join(', '); }
  private show(): void {
    this.list.empty(); const q = simple(this.q), g = this.list.createDiv({ cls: 'wb-group' });
    const row = (on: boolean, name: string, where: string, click: () => void) => { const b = g.createEl('button', { cls: 'wb-row' + (on ? ' is-on' : ''), attr: { 'aria-pressed': String(on) } }); setIcon(b.createSpan(), on ? 'check-circle-2' : 'circle'); b.createSpan({ text: name }); b.createSpan({ cls: 'wb-soft wb-end', text: where }); b.onclick = () => { click(); const at = this.list.scrollTop; this.show(); this.list.scrollTop = at; this.changed(); }; };
    if (this.q) row(this.only, `“${this.q}”, just the name`, 'without a note', () => { this.only = true; this.picked = undefined; }); else this.only = false;
    for (const f of this.notes.filter(f => !q || simple(f.basename).includes(q)).slice(0, 80)) row(this.picked === f, f.basename, this.where(f.path.slice(0, -3).normalize('NFC')), () => { this.picked = f; this.only = false; });
  }
}

class PictureChooser extends FuzzySuggestModal<TFile> {
  constructor(app: App, private chosen: (f: TFile) => void) { super(app); this.setPlaceholder('Which picture is the map?'); }
  getItems(): TFile[] { const map = (f: TFile) => /map/i.test(f.path) ? 0 : 1; return this.app.vault.getFiles().filter(f => /^(png|jpe?g|webp)$/i.test(f.extension)).sort((a, b) => map(a) - map(b) || a.path.localeCompare(b.path)); }
  getItemText(f: TFile): string { return f.path; }
  onChooseItem(f: TFile): void { this.chosen(f); }
}

export function plans(plugin: Plugin, world: World): void {
  const { app } = plugin;
  plugin.registerMarkdownCodeBlockProcessor(FENCE, (source: string, el: HTMLElement, ctx: MarkdownPostProcessorContext) => { ctx.addChild(new Plan(world, el, source, ctx.sourcePath)); });
  plugin.addCommand({ id: 'new-map', name: 'Put a town map in this note', editorCallback: editor => new PictureChooser(app, f => editor.replaceSelection(`\`\`\`${FENCE}\n${f.path}\n\`\`\`\n`)).open() });
  // The maps keep to their notes and pictures as these get new names. A folder's files all come at once, so they are taken together.
  let moves: [string, string][] = [], timer = 0; const bare = (p: string) => p.replace(/\.md$/, '').normalize('NFC');
  const go = async () => {
    const now = moves; moves = [];
    try {
      const { index } = await world.state(), fence = new RegExp(`^\`\`\`${FENCE}\\n[\\s\\S]*?^\`\`\``, 'gm');
      for (const p of index.all) {
        if (!index.text(p).includes('```' + FENCE)) continue; const f = app.vault.getFileByPath(p + '.md') ?? app.vault.getMarkdownFiles().find(f => bare(f.path) === p); if (!f) continue;
        const moved = (text: string) => text.replace(fence, block => now.reduce((b, [from, to]) => b.split('\n').map((l, i) => {
          if (i === 1) return l.normalize('NFC') === from ? to : l;
          return l.replace(/\[\[([^\]|]+)(\|[^\]]+)?\]\]/, (m, at: string, as?: string) => at.normalize('NFC') === from ? `[[${to}${as && as.slice(1) !== last(to) ? as : ''}]]` : m);
        }).join('\n'), block));
        if (moved(index.text(p)) !== index.text(p)) await app.vault.process(f, moved);
      }
    } catch (e) { console.error('Worldkeep', e); new Notice(`Worldkeep couldn’t bring the town maps up to date. ${e instanceof Error ? e.message : ''}`); }
  };
  plugin.registerEvent(app.vault.on('rename', (f: TAbstractFile, from: string) => { if (!(f instanceof TFile)) return; moves.push([bare(from), bare(f.path)]); window.clearTimeout(timer); timer = window.setTimeout(() => void go(), 400); }));
  plugin.register(() => window.clearTimeout(timer));
}
