// The Statistics tab: the sums and graphs of every session.
import { App, WorkspaceLeaf, sanitizeHTMLToDom } from 'obsidian';
import { Message, Panes, Tool, said } from './panes';
import type { State, World } from './world';
import { CHARTS, Chart, chartNote, drawn, html, thereIn, whoPlayed } from './world/charts';
import { apply } from './world/edits';
import { Played, played, refreshed, totals } from './world/sessions';

export const STATISTICS_VIEW = 'worldkeep-statistics';

/** Brings every note that follows from the sessions up to date, and puts in any chart the Statistics note is missing. */
export async function renewed(app: App, world: World): Promise<Message> {
  const { index } = await world.state(), changes = refreshed(index), then = index.with(changes), d = drawn(index, totals(played(index)), thereIn(then), true)!, path = d.path + '.md';
  const all = [...changes.filter(c => c.path !== path), { path, before: index.has(d.path) ? index.text(d.path) : undefined, after: d.text }].filter(c => c.before !== c.after); if (!all.length) return { text: 'Everything is already up to date.' };
  return { text: `${all.length} ${all.length === 1 ? 'note is' : 'notes are'} brought up to date.`, undo: await apply(app, all, 'The notes are as they were.') };
}

export class StatisticsView extends Panes {
  private p!: Played; private there!: ReturnType<typeof thereIn>; private year?: number;
  constructor(leaf: WorkspaceLeaf, world: World) { super(leaf, world); }
  protected readonly of = 'statistics';
  protected get mine(): undefined { return undefined; }
  getViewType(): string { return STATISTICS_VIEW; }
  getDisplayText(): string { return 'Statistics'; }
  getIcon(): string { return 'bar-chart-3'; }
  async onOpen(): Promise<void> {
    this.contentEl.addClass('is-single'); await super.onOpen();
  }
  protected adds(): Tool[] { return [{ icon: 'calendar-plus', name: 'New session', run: () => this.world.ways.session() }]; }
  protected tools(): Tool[] { return [...this.usual(this.at), { icon: 'refresh-cw', name: 'Update everything', run: () => void this.run(() => renewed(this.app, this.world)) }]; }
  /** The note its charts are in too, if there is one. */
  private at?: string;
  protected take({ index }: State): boolean { this.at = chartNote(index); const was = JSON.stringify(this.p); this.p = played(index); this.there = thereIn(index); return was !== JSON.stringify(this.p); }
  protected sides(): void {}

  protected draw(): void {
    const s = totals(this.p), g = this.page; if (!s.sessions.length) { g.createDiv({ cls: 'worldkeep-message', text: 'No sessions yet. Add one in the Campaigns tab.' }); return; }
    const tiles = g.createDiv({ cls: 'wb-tiles' }); for (const [n, v] of [['Sessions', s.sessions.length], ['XP earned', s.xp], ['Monsters defeated', s.defeated.reduce((n, i) => n + i.value, 0)]] as const) { const t = tiles.createDiv(); t.createDiv({ cls: 'wb-big', text: said(v) }); t.createDiv({ cls: 'wb-soft', text: n }); }
    for (const c of Object.keys(CHARTS) as Chart[]) { g.createEl('h3', { text: CHARTS[c] }); g.append(sanitizeHTMLToDom(html(c, s, this.there))); }
    const years = s.years.filter(y => s.attendance(y).players.length), year = years.includes(this.year!) ? this.year! : years[years.length - 1]; if (year == null) return;
    const h = g.createDiv({ cls: 'wb-across' }); h.createEl('h3', { text: 'Who Played' }); const pick = h.createEl('select', { cls: 'dropdown', attr: { 'aria-label': 'Year' } }); for (const y of [...years].reverse()) pick.createEl('option', { text: String(y) }); pick.value = String(year); pick.onchange = () => { this.year = +pick.value; this.show(); };
    g.append(sanitizeHTMLToDom(whoPlayed(year, s, this.there)));
  }
}
