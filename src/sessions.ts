// The Campaigns tab: a page for each campaign and one shot, with its sessions, and each session's story, players and XP to change.
import { ButtonComponent, Component, Menu, WorkspaceLeaf, setIcon } from 'obsidian';
import { CampaignCard, faces } from './campaigns';
import { ended, FRESH } from './characters';
import { offers, storyBox } from './forms';
import { Panes, Tool, copy, said } from './panes';
import { PlayerCard } from './players';
import { relocate } from './placing';
import { story } from './shown';
import { renewed } from './statistics';
import type { Beyond } from './things';
import type { State, World } from './world';
import { Campaign, campaign, campaignHome, campaigns, newPlayer, nothing, rewritten, short } from './world/campaigns';
import { apply, folder } from './world/edits';
import { Choice, choices, matches, simple } from './world/entry';
import { imported } from './world/import';
import { Problem, body, last } from './world/index';
import { natural } from './world/note';
import { Player, nobodyYet, player, players, rewritten as replayed, rows as playedIn } from './world/players';
import { wrong as wrongName } from './world/pins';
import { recordOf, priced } from './world/records';
import { Award, Noted, OTHERS, Played, Session, afterwards, blank, earned, played, playerOf, refreshed, sessionFile, nextNumber, numbered, sessionHome, share, sharers, total, totals, withParty, wrong } from './world/sessions';
import { pictureHome, pictureName } from './world/things';

export const SESSIONS_VIEW = 'worldkeep-sessions';
/** What is being changed: a session by its note's path, or a new one as ''. `was` is how it stood when the change began. */
export interface Draft { was: string; now: Session }
const today = (): string => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
/** What is written in a session's own note, to tell whether it changed. What its monsters are worth is kept elsewhere. */
const print = (s: Session): string => JSON.stringify({ ...s, awards: s.awards.map(a => ({ ...a, xp: 0 })) });

export class SessionsView extends Panes {
  /** The session that is open, or else the campaign by its name. */
  private at?: string; private camp?: string; private p!: Played; private all: Campaign[] = []; private state!: State; private drawn = new Component();
  /** The campaign a new session was asked for in. */
  private within?: string;
  /** Whether a campaign's page is shown or a player's, and the player that is open. */
  private kind: 'campaigns' | 'players' = 'campaigns'; private whom?: string; private people: Player[] = [];
  /** `drafts` outlive the tab, so nothing unsaved is lost by closing it. */
  constructor(leaf: WorkspaceLeaf, world: World, private drafts: Map<string, Draft>, private go: Omit<Beyond, 'follow'>) { super(leaf, world); }
  protected readonly of = 'sessions';
  getViewType(): string { return SESSIONS_VIEW; }
  getDisplayText(): string { return 'Campaigns'; }
  getIcon(): string { return 'swords'; }
  async onOpen(): Promise<void> {
    this.addChild(this.drawn); await super.onOpen();
  }
  protected get mine(): string | undefined { return this.kind === 'players' ? this.whom : this.at != null ? this.at || undefined : this.all.find(c => c.name === this.camp)?.path; }
  protected turnToRow(at: string): void { if (this.state.index.players.includes(at)) this.meet(at); else if (this.p.campaigns.includes(at)) this.look(at); else this.choose(at); }
  protected forgot(path: string): void { this.drafts.delete(path); for (const [k, d] of this.drafts) if (d.now.campaign === last(path)) this.drafts.delete(k); }
  protected adds(): Tool[] { const one = { icon: 'user-plus', name: 'New player', run: () => void this.enlist() }, l = [{ icon: 'calendar-plus', name: 'New session', run: () => this.choose('', this.camp) }, { icon: 'swords', name: 'New campaign or one shot', run: () => void this.add() }]; return [...l, one]; }
  protected tools(): Tool[] {
    const at = this.at, name = this.camp, c = this.all.find(c => c.name === name), more: Tool[] = [{ icon: 'refresh-cw', name: 'Update everything', page: true, run: () => void this.renew() }];
    if (this.kind === 'players') return this.whom ? this.usual(this.whom, () => void this.enlist(this.whom)) : [];
    if (at != null) return [...this.usual(at || undefined, !at || this.drafts.has(at) ? undefined : { icon: this.writing ? 'check' : 'pencil', name: this.writing ? 'Stop editing' : 'Edit', on: this.writing, run: () => this.alter() }), ...(at && this.writing ? [this.deletion()] : []), ...more];
    if (name == null) return more; return [...(c ? this.usual(c.path, () => void this.change(c.path)) : this.usual(undefined, { icon: 'file-plus', name: 'Make its note', run: () => void this.add(name) })), { icon: 'calendar-plus', name: 'New session', run: () => this.choose('', name) }, ...more];
  }
  /** The session whose page is being changed. Otherwise it is shown as it reads. */
  private changing?: string;
  private get writing(): boolean { return this.at === '' || this.drafts.has(this.at!) || this.changing === this.at; }
  alter(): void { this.changing = this.changing === this.at ? undefined : this.at; this.show(); }
  onPaneMenu(menu: Menu, source: string): void {
    super.onPaneMenu(menu, source); menu.addItem(i => i.setSection('action').setTitle('Import sessions from the XP spreadsheet').setIcon('import').onClick(() => this.importCSV()));
  }
  protected take(state: State): boolean {
    const { index } = state, was = JSON.stringify([this.p, this.all, this.people]), days = this.state?.line?.page.days.length; this.state = state; this.p = played(index); this.all = campaigns(index); this.people = players(index); if (this.whom && !this.people.some(x => x.path === this.whom)) this.whom = undefined; if (this.at && !this.noted(this.at) && !this.drafts.has(this.at)) this.at = undefined;
    if (this.at == null && !this.p.campaigns.includes(this.camp!)) this.camp = this.p.sessions.at(-1)?.session.campaign ?? this.p.campaigns.at(-1); return was !== JSON.stringify([this.p, this.all, this.people]) || days !== state.line?.page.days.length;
  }

  private noted(path: string): Noted | undefined { return this.p.sessions.find(n => n.path === path); }
  private saved(path: string): Session { return path ? this.noted(path)?.session ?? this.drafts.get(path)!.now : blank(this.p, today(), this.within); }
  private get now(): Session { return priced(this.drafts.get(this.at!)?.now ?? this.saved(this.at!), this.p.records); }
  /** Opens a session, or with '' a new one. What was begun and isn't saved yet comes first. */
  choose(at: string, within?: string): void {
    if (!at && !this.p.campaigns.length) { void this.add(); return; } if (!at && !this.drafts.has('')) this.within = within;
    this.kind = 'campaigns'; this.at = at; this.changing = undefined; this.message = undefined; this.page.scrollTop = 0; this.sides(); this.show(); this.list.querySelector('.is-on')?.scrollIntoView({ block: 'nearest' });
  }
  /** Opens a campaign by its name. */
  look(name: string): void { this.kind = 'campaigns'; this.at = undefined; this.camp = name; this.message = undefined; this.page.scrollTop = 0; this.sides(); this.show(); this.list.querySelector('.is-on')?.scrollIntoView({ block: 'nearest' }); }
  /** Changes the session that is open. `redraw` is left out while typing, so the text box keeps its place. */
  private edit(change: (s: Session) => void, redraw = true): void {
    const at = this.at!, s = copy(this.now), saved = this.saved(at); change(s);
    if (JSON.stringify(s) === JSON.stringify(saved)) this.drafts.delete(at); else this.drafts.set(at, { was: this.drafts.get(at)?.was ?? print(saved), now: s });
    this.message = undefined; this.sides(); if (redraw) this.show(); else { this.sums(); this.footer(); }
  }

  protected sides(): void {
    const { p, list } = this, playing = this.kind === 'players', top = list.scrollTop, fresh = this.at === '' || this.drafts.has('') ? (this.drafts.get('')?.now ?? this.saved('')).campaign : undefined; if (this.at != null) this.camp = this.now.campaign; list.empty();
    const row = (text: string, on: boolean, cls: string, icon: string, does: () => void, end = '', draft = false, note = '') => { const b = list.createEl('button', { cls: `wb-side-row${cls}${on ? ' is-on' : ''}`, attr: { 'aria-current': String(on), ...(note ? { 'data-note': note } : {}) } }); if (icon) setIcon(b.createSpan(), icon); b.createSpan({ text }); if (draft) b.createSpan({ cls: 'wb-dot-on', attr: { 'aria-label': 'Not saved yet' } }); if (end) b.createSpan({ cls: 'wb-soft wb-end', text: end }); b.onclick = does; return b; };
    const by = new Map<string, Noted[]>(p.campaigns.map(c => [c, []])); for (const n of p.sessions) by.get(n.session.campaign)?.push(n);
    // A campaign that nothing was played of yet stands by itself.
    type Row = { c: string; n?: Noted; x?: Player }; const one = (r: Row) => p.ones.includes(r.c), rows: Row[] = p.campaigns.flatMap(c => by.get(c)!.length ? by.get(c)!.map(n => ({ c, n })) : [{ c }]);
    // The players come last, with what they played.
    const had = new Map(this.people.map(x => [x.path, playedIn(x, p, this.state.index)])), of = (x: Player) => had.get(x.path)!, years = (x: Player) => [...new Set(p.sessions.filter(n => Object.values(n.session.players).includes(x.name)).map(n => n.session.date.slice(0, 4)))];
    this.sieve.fill([{ key: 'campaign', name: 'Campaign', of: (r: Row) => r.x ? of(r.x).map(o => o.campaign) : [r.c], more: [['campaigns', 'Every campaign', (r: Row) => !r.x && !one(r)], ['ones', 'Every one shot', (r: Row) => !r.x && one(r)]] }, { key: 'player', name: 'Player', of: (r: Row) => r.x ? [r.x.name] : r.n ? Object.values(r.n.session.players) : [] }, { key: 'character', name: 'Character', of: (r: Row) => r.x ? of(r.x).flatMap(o => o.characters.map(c => c.name)) : r.n?.session.characters ?? [] }, { key: 'year', name: 'Year played', of: (r: Row) => r.x ? years(r.x) : r.n ? [r.n.session.date.slice(0, 4)] : [] }], [...rows, ...this.people.map(x => ({ c: '', x }))]);
    const fits = (r: Row) => this.sieve.fits(r, r.x ? [r.x.name, ...of(r.x).flatMap(o => o.characters.map(c => c.name))] : [r.c, ...(r.n ? [r.n.session.title, String(r.n.session.number), ...r.n.session.characters] : [])]), looking = this.sieve.on;
    for (const one of [false, true]) {
      // The lowest number comes first. Without numbers, those played first do, and those that haven't begun come last.
      const names = p.campaigns.filter(c => p.ones.includes(c) === one), counted = names.every(n => /^\D*\d/.test(n)), late = (c: string) => by.get(c)!.at(-1)?.session.date ?? '~'; names.sort((a, b) => counted ? natural(a, b) : late(a) === late(b) ? natural(a, b) : late(a) > late(b) ? 1 : -1); let headed = false;
      for (const c of names) {
        const all = by.get(c)!, hits = all.filter(n => fits({ c, n })); if (!hits.length && (all.length || !fits({ c }))) continue; const whole = hits.length === all.length;
        if (!headed) { list.createEl('h4', { text: one ? 'One shots' : 'Campaigns' }); headed = true; } const wide = looking && !whole || c === this.camp, b = row(short(c), !playing && this.at == null && c === this.camp, '', wide ? 'chevron-down' : 'chevron-right', () => this.look(c), all.length ? String(all.length) : '', false, c); b.setAttribute('aria-expanded', String(wide)); b.title = c;
        if (wide || c === this.camp) { for (const n of hits) row(numbered(n.session), !playing && this.at === n.path, ' wb-under', '', () => this.choose(n.path), '', this.drafts.has(n.path), n.path); if (fresh === c) row('New session', !playing && this.at === '', ' wb-under', 'plus', () => this.choose(''), '', this.drafts.has('')); }
      }
    }
    const people = this.people.filter(x => fits({ c: '', x })); if (people.length) list.createEl('h4', { text: 'Players' });
    for (const x of people) { const n = of(x).reduce((n, r) => n + r.sessions, 0), b = row(x.name, playing && x.path === this.whom, '', 'user', () => this.meet(x.path), n ? String(n) : '', false, x.path); if (n) b.title = n === 1 ? '1 session' : `${n} sessions`; }
    if (!list.childElementCount) list.createDiv({ cls: 'wb-soft wb-none', text: p.campaigns.length || this.people.length ? 'Nothing matches that.' : 'Nothing yet.' }); list.scrollTop = top;
  }

  private picture(name: string | undefined, path: string): string | undefined { const f = name ? this.app.metadataCache.getFirstLinkpathDest(name, path + '.md') : null; return f ? this.app.vault.getResourcePath(f) : undefined; }
  protected draw(): void {
    this.removeChild(this.drawn); this.drawn = this.addChild(new Component()); if (this.kind === 'players') { this.person(); return; } if (this.at != null) { if (this.writing) this.editor(); else this.reading(this.at); return; } if (this.camp != null) { this.campaign(this.camp); return; }
    const m = this.page.createDiv({ cls: 'worldkeep-message' }); m.createDiv({ text: 'There are no campaigns yet. Make one, and then add its sessions. A note counts as one once its properties say “type: campaign”, wherever you keep it.' });
    new ButtonComponent(m.createDiv({ cls: 'wb-across wb-middle' })).setButtonText('New campaign').setCta().onClick(() => void this.add());
  }

  // The players

  /** Opens a player. */
  meet(path: string): void { this.kind = 'players'; this.whom = path; this.message = undefined; this.page.scrollTop = 0; this.sides(); this.show(); this.list.querySelector('.is-on')?.scrollIntoView({ block: 'nearest' }); }
  private person(): void {
    const g = this.page, x = this.people.find(x => x.path === this.whom), { index } = this.state; if (!x) {
      const m = g.createDiv({ cls: 'worldkeep-message' }); if (this.people.length) { m.setText('Choose a player from the list, or add one with the plus at the top right.'); return; }
      m.createDiv({ text: 'There are no players yet. A note counts as one once its properties say “type: player”, wherever you keep it.' }); new ButtonComponent(m.createDiv({ cls: 'wb-across wb-middle' })).setButtonText('New player').setCta().onClick(() => void this.enlist()); return;
    }
    const rows = playedIn(x, this.p, index), sat = this.p.sessions.filter(n => n.session.characters.some(c => n.session.players[c] === x.name)), own = sat.map(n => n.session.date).sort(), first = own[0], until = own.at(-1); g.createDiv({ cls: 'wb-across' }).createEl('h2', { text: x.name });
    const src = this.picture(x.picture, x.path); if (src) g.createEl('img', { cls: 'wb-thing', attr: { src, alt: '' } });
    const facts = g.createDiv({ cls: 'wb-facts' }), fact = (name: string, text: string) => { const r = facts.createDiv({ cls: 'wb-fact' }); r.createSpan({ cls: 'wb-soft', text: name }); r.createSpan({ text }); }; if (first) { fact('Sessions', said(own.length)); fact('Played', first === until ? first : `${first} to ${until}`); }
    if (x.text) story(this.app, g, x.text, x.path, this.drawn); g.createEl('h3', { text: 'What they played' });
    if (!rows.length) g.createDiv({ cls: 'wb-soft', text: 'Nothing yet.' });
    for (const one of [false, true]) {
      const l = rows.filter(r => r.one === one); if (!l.length) continue; const t = g.createDiv({ cls: 'wb-panel' }).createEl('table', { cls: 'wb-awards' }), h = t.createEl('thead').createEl('tr'), at = t.createEl('tbody'); for (const n of [one ? 'One shot' : 'Campaign', 'Characters', 'Sessions']) h.createEl('th', { text: n });
      for (const r of l) {
        const tr = at.createEl('tr'), c = tr.createEl('td'), who = tr.createEl('td'); if (this.p.campaigns.includes(r.campaign)) { c.createEl('a', { text: short(r.campaign) }).onclick = () => this.look(r.campaign); } else c.setText(short(r.campaign));
        r.characters.forEach((v, i) => { if (i) who.appendText(', '); if (v.path) who.createEl('a', { text: v.name, attr: { 'data-href': v.path } }); else who.appendText(v.name); }); tr.createEl('td', { cls: 'wb-soft', text: r.sessions ? String(r.sessions) : '' });
      }
    }
    const cast = [...new Map(rows.flatMap(r => r.characters).map(c => [c.name, c])).values()].filter(c => c.path); if (cast.length) { g.createEl('h3', { text: 'Their characters' }); faces(g, cast, index, (n, at) => this.picture(n, at)); }
    if (sat.length) {
      g.createEl('h3', { text: 'Their sessions' }); const t = g.createDiv({ cls: 'wb-panel' }).createEl('table', { cls: 'wb-awards' }), h = t.createEl('thead').createEl('tr'), at = t.createEl('tbody'); for (const n of ['Session', 'Campaign', 'Date', 'Played']) h.createEl('th', { text: n });
      for (const n of [...sat].sort((a, b) => a.session.date < b.session.date ? 1 : a.session.date > b.session.date ? -1 : b.session.number - a.session.number)) { const s = n.session, r = at.createEl('tr'); r.createEl('td').createEl('a', { text: numbered(s) }).onclick = () => this.choose(n.path); r.createEl('td').createEl('a', { text: short(s.campaign) }).onclick = () => this.look(s.campaign); r.createEl('td', { cls: 'wb-date-cell', text: s.date }); r.createEl('td', { cls: 'wb-soft', text: s.characters.filter(c => s.players[c] === x.name).map(c => last(c)).join(', ') }); }
    }
    if (x.rest) story(this.app, g, x.rest, x.path, this.drawn);
  }
  /** Makes a player, or changes one. */
  async enlist(path?: string): Promise<void> {
    const state = await this.world.state(), was = path ? player(path, state.index) : nobodyYet(), card = new PlayerCard(this.app, state, was, this.p.campaigns, n => this.picture(n, was.path), async (now, file) => {
      const undo = await this.engage(was, now, file), at = this.whom; await this.read(); if (at) this.meet(at); this.message = { text: `${was.path ? 'Saved' : 'Added'} ${now.name.trim()}.`, undo }; this.footer();
    }); if (path) card.away = () => void this.remove(path); card.open();
  }
  /** Saves a player: the portrait, the name, and then the note. */
  private async engage(was: Player, now: Player, file?: File): Promise<() => Promise<string>> {
    const { vault, fileManager } = this.app, name = now.name.trim().normalize('NFC'), back: (() => Promise<unknown>)[] = [], undoAll = async () => { for (const b of back.splice(0).reverse()) await b(); }; now = copy(now);
    const first = (await this.world.state()).index; if (was.path && !first.has(was.path)) throw new Problem(`${was.name}’s note is gone.`);
    if (was.path && name !== was.name && [...this.drafts.values()].some(d => Object.values(d.now.players).includes(was.name))) throw new Problem('A session they played in isn’t saved yet. Save it first.');
    try {
      if (file && now.picture?.startsWith(FRESH)) {
        const to = pictureHome(this.people.some(x => x.picture) ? this.people : this.all, first); now.picture = pictureName('Player', name, ended(file) || 'png', vault.getFiles().map(f => f.path)); await folder(this.app, to);
        const made = await vault.createBinary(`${to}/${now.picture}`, await file.arrayBuffer()); back.push(async () => { const x = vault.getFileByPath(made.path); if (x) await fileManager.trashFile(x); });
      }
      let path = was.path;
      if (path && name !== was.name) {
        // Obsidian changes the links to them, which is how sessions name who played.
        const from = path, to = path.slice(0, path.lastIndexOf('/') + 1) + name, move = async (a: string, b: string) => { const f = vault.getFileByPath(a + '.md'); if (!f) throw new Problem(`${last(a)} is gone.`); await fileManager.renameFile(f, b + '.md'); await this.go.settled(); }; await move(from, to); back.push(() => move(to, from)); path = to;
      }
      const { index } = await this.world.state(); if (!path) path = newPlayer(name, index).path.slice(0, -3); const before = index.has(path) ? index.text(path) : undefined; if (!was.path && before != null) throw new Problem(`There is already a note called “${name}”.`);
      const after = replayed(before ?? '', was, now, index), undo = after === before ? async () => `${was.name} is as they were.` : await apply(this.app, [{ path: path + '.md', before, after }], was.path ? `${was.name} is as they were.` : `${name} is gone again.`); this.whom = path;
      return async () => { const said = await undo(); await undoAll(); this.whom = was.path || undefined; return said; };
    } catch (e) { await undoAll().catch(x => console.error('Worldkeep', x)); throw e; }
  }

  // One campaign

  private campaign(name: string): void {
    const g = this.page, { p, state: { index } } = this, c = this.all.find(c => c.name === name), mine = p.sessions.filter(n => n.session.campaign === name), head = g.createDiv({ cls: 'wb-across' }); head.createEl('h2', { text: name });
    const src = c && this.picture(c.picture, c.path); if (src) g.createEl('img', { cls: 'wb-thing wb-splash', attr: { src, alt: '' } });
    const first = mine.map(n => n.session.date).sort()[0], until = mine.map(n => n.session.date).sort().at(-1), facts = g.createDiv({ cls: 'wb-facts' }), fact = (name: string, text = '') => { const r = facts.createDiv({ cls: 'wb-fact' }); r.createSpan({ cls: 'wb-soft', text: name }); return r.createSpan({ text }); };
    if (p.ones.includes(name)) fact('Kind', 'One shot'); if (first) fact('Played', first === until ? first : `${first} to ${until}`); if (mine.length) fact('XP earned', said(mine.reduce((n, x) => n + total(x.session), 0)));
    const people = [...new Set([...(c?.players ?? []).map(v => last(index.find(v) ?? v)), ...mine.flatMap(n => Object.values(n.session.players))])]; if (people.length) { const at = fact('Players'); people.forEach((n, i) => { if (i) at.appendText(', '); const to = index.players.find(x => last(x) === n); if (to) at.createEl('a', { text: n }).onclick = () => this.meet(to); else at.appendText(n); }); }
    if (c?.text) story(this.app, g, c.text, c.path, this.drawn);
    const look = (links: string[]) => links.map(v => { const to = index.find(v); return { name: v.split('|')[1]?.trim() ?? last(v), path: to }; }), show = (title: string, l: string[]) => { if (l.length) { g.createEl('h3', { text: title }); faces(g, look(l), index, (n, at) => this.picture(n, at)); } };
    g.createEl('h3', { text: 'Sessions' }); if (!mine.length) g.createDiv({ cls: 'wb-soft', text: 'Nothing has been played yet.' }); else {
      const t = g.createDiv({ cls: 'wb-panel' }).createEl('table', { cls: 'wb-awards' }), h = t.createEl('thead').createEl('tr'), rows = t.createEl('tbody'); for (const x of ['', 'Session', 'Date', 'Characters', 'XP']) h.createEl('th', { text: x });
      for (const n of mine) { const s = n.session, r = rows.createEl('tr'); r.createEl('td', { cls: 'wb-soft', text: String(s.number) }); const a = r.createEl('td').createEl('a', { text: s.title }); a.onclick = () => this.choose(n.path); r.createEl('td', { cls: 'wb-date-cell', text: s.date }); r.createEl('td', { cls: 'wb-soft', text: s.characters.join(', ') }); r.createEl('td', { text: said(total(s)) }); }
    }
    if (c) { show('Characters', c.characters); show('Other characters', c.npcs); if (c.rest) story(this.app, g, c.rest, c.path, this.drawn); }
  }
  /** Makes a campaign. One that sessions name already, but has no note, keeps its name. */
  async add(name = ''): Promise<void> { const state = await this.world.state(), one = name ? this.p.ones.includes(name) : false; this.card(state, nothing(one), name); }
  private async change(path: string): Promise<void> { const state = await this.world.state(); if (state.index.isCampaign(path)) this.card(state, campaign(path, state.index)); }
  private card(state: State, was: Campaign, name = ''): void {
    const card = new CampaignCard(this.app, state, was, name, this.all, n => this.picture(n, was.path), async (now, file) => {
      const undo = await this.keep(was, now, file), at = this.camp; await this.read(); if (at) this.look(at); this.message = { text: `${was.path ? 'Saved' : 'Added'} ${now.name.trim()}.`, undo }; this.footer();
    }); if (was.path) card.away = () => void this.remove(was.path); card.open();
  }
  /** Saves a campaign: its picture, its name, notes for new players, then its own note and all that follows from it. */
  private async keep(was: Campaign, now: Campaign, file?: File): Promise<() => Promise<string>> {
    const { vault, fileManager } = this.app, name = now.name.trim().normalize('NFC'), back: (() => Promise<unknown>)[] = [], undoAll = async () => { for (const b of back.splice(0).reverse()) await b(); }; now = copy(now);
    const first = (await this.world.state()).index; if (was.path && !first.has(was.path)) throw new Problem(`${was.name}’s note is gone.`); if (was.path && [...this.drafts.values()].some(d => d.now.campaign === was.name) && name !== was.name) throw new Problem('A session of this campaign isn’t saved yet. Save it first.');
    try {
      if (file && now.picture?.startsWith(FRESH)) {
        const to = pictureHome(this.all, first); now.picture = pictureName('Splash', name, ended(file) || 'png', vault.getFiles().map(f => f.path)); await folder(this.app, to);
        const made = await vault.createBinary(`${to}/${now.picture}`, await file.arrayBuffer()); back.push(async () => { const x = vault.getFileByPath(made.path); if (x) await fileManager.trashFile(x); });
      }
      let path = was.path;
      if (path && name !== was.name) {
        // Its folder takes the new name too, with its sessions in it.
        const x = await relocate(this.world, this.go.settled, path, name, undefined, () => false); back.push(x.back); path = x.path;
      }
      const { index } = await this.world.state(), fresh = now.players.filter(v => v.startsWith('\n')).map(v => v.slice(1)); now.players = now.players.map(v => v.replace(/^\n/, '')); for (const n of fresh) { const why = wrongName(n, index); if (why) throw new Problem(why); }
      if (!path) path = `${campaignHome(index)}${name}/${name}`; const made = fresh.map(n => newPlayer(n, index)), before = index.has(path) ? index.text(path) : undefined, then = index.with(made), after = rewritten(before ?? '', was, now, then);
      const undo = await apply(this.app, afterwards(index, [...made, { path: path + '.md', before, after }]), was.path ? `${was.name} is as it was.` : `${name} is gone again.`); this.at = undefined; this.camp = name;
      return async () => { const said = await undo(); await undoAll(); this.at = undefined; if (was.path) this.camp = was.name; return said; };
    } catch (e) { await undoAll().catch(x => console.error('Worldkeep', x)); throw e; }
  }
  protected bar(): { text: string; bad?: boolean } | undefined { if (this.kind === 'players' || this.at == null || !this.drafts.has(this.at)) return undefined; return { text: wrong(this.now) ?? 'Not saved yet.' }; }
  protected buttons(f: HTMLElement): void {
    const at = this.at; if (this.kind === 'players' || at == null || !this.drafts.has(at)) return; new ButtonComponent(f).setButtonText('Discard changes').onClick(() => { this.drafts.delete(at); this.changing = undefined; if (!at) this.at = undefined; this.message = undefined; this.sides(); this.show(); });
    new ButtonComponent(f).setButtonText('Save').setCta().setDisabled(!!wrong(this.now) || this.busy).onClick(() => void this.save());
  }

  private renew(): Promise<void> { return this.run(() => renewed(this.app, this.world)); }
  private importCSV(): void {
    const box = document.createElement('input'); box.type = 'file'; box.accept = '.csv,text/csv';
    box.onchange = () => { const f = box.files?.[0]; if (f) void this.run(async () => {
      const i = imported(await f.text(), (await this.world.state()).index), skipped = i.skipped ? ` Skipped ${i.skipped} already here.` : '', what = `${i.added} ${i.added === 1 ? 'session' : 'sessions'}.${skipped}`; return i.added ? { text: `Imported ${what}`, undo: await apply(this.app, i.changes, 'The imported sessions are gone again.') } : { text: `Nothing new to import.${skipped}` };
    }); }; box.click();
  }

  // One session

  private back(campaign: string): void { const back = this.page.createEl('a', { cls: 'wb-back', text: campaign }); setIcon(back.createSpan(), 'chevron-right'); back.onclick = () => this.look(campaign); }
  /** A session as it reads. */
  private reading(at: string): void {
    const g = this.page, s = this.now; this.back(s.campaign); g.createEl('h2', { text: s.title });
    const facts = g.createDiv({ cls: 'wb-facts' }), fact = (name: string, text: string) => { const r = facts.createDiv({ cls: 'wb-fact' }); r.createSpan({ cls: 'wb-soft', text: name }); r.createSpan({ text }); }; fact('Session', String(s.number)); fact('Date', s.date); fact('XP earned', said(total(s)));
    story(this.app, g, body(this.state.index.text(at)), at, this.drawn);
  }
  private editor(): void {
    const g = this.page, s = this.now, p = this.p, field = (at: HTMLElement, label: string) => at.createEl('label', { cls: 'wb-pick', text: label }); this.back(s.campaign);
    const title = g.createEl('input', { type: 'text', cls: 'wb-title', value: s.title, placeholder: 'Session title', attr: { 'aria-label': 'Title' } }); title.oninput = () => this.edit(x => { x.title = title.value; }, false);
    const top = g.createDiv({ cls: 'wb-across' }), camp = field(top, 'Campaign').createEl('select', { cls: 'dropdown' }); for (const c of p.campaigns) camp.createEl('option', { text: c, value: c }); camp.value = s.campaign;
    // A new session takes that campaign's usual party; an existing one keeps who was there.
    camp.onchange = () => this.edit(x => { x.campaign = camp.value; x.number = this.at && this.saved(this.at).campaign === camp.value ? this.saved(this.at).number : nextNumber(p, camp.value); if (this.at === '') { const w = withParty(x, p); x.characters = w.characters; x.players = w.players; for (const a of x.awards) delete a.who; } });
    const date = field(top, 'Date').createEl('input', { type: 'date', value: s.date }); date.onchange = () => this.edit(x => { x.date = date.value; }, false);
    const n = field(top, 'Session').createEl('input', { type: 'number', value: String(s.number), attr: { min: 1 } }); n.oninput = () => this.edit(x => { x.number = +n.value; }, false);
    g.createEl('h3', { text: 'What happened' }); storyBox(g.createDiv(), s.story ?? '', 5, this.state.index, choices(this.state.index), 'Tell the story of this session. Type [[ to link anything in your vault.', v => { if (v.trim() !== (this.now.story ?? '')) this.edit(x => { x.story = v.trim(); }, false); });
    this.who(g, s); this.awards(g, s); this.sums();
  }

  /** The characters on the campaign's note, past ones, others whose note says they were in it, and anyone already there. */
  private roster(s: Session): string[] {
    const before = totals(this.p).party(s.campaign).filter(c => c !== OTHERS || s.characters.includes(c));
    return [...new Set([...(this.p.parties[s.campaign] ?? []).map(m => m.character), ...before, ...this.p.cast.filter(m => m.player && m.campaigns.includes(s.campaign)).map(m => m.name), ...s.characters])];
  }
  private who(g: HTMLElement, s: Session): void {
    const p = this.p, roster = this.roster(s); g.createEl('h3', { text: 'Who played' }); const box = g.createDiv({ cls: 'wb-panel' }), t = box.createDiv({ cls: 'wb-people' });
    for (const c of roster) {
      const on = s.characters.includes(c), row = t.createDiv({ cls: 'wb-person' }), l = row.createEl('label', { cls: 'wb-tick' }), tick = l.createEl('input', { type: 'checkbox' }); tick.checked = on; l.createSpan({ text: c, cls: on ? '' : 'wb-soft' });
      tick.onchange = () => this.edit(x => { const set = new Set(x.characters); if (tick.checked) set.add(c); else { set.delete(c); delete x.players[c]; for (const a of x.awards) if (a.who) a.who = a.who.filter(w => w !== c); } x.characters = roster.filter(r => set.has(r)); });
      if (!on || c === OTHERS) { row.createSpan({ cls: 'wb-soft', text: on ? '' : playerOf(p, c) ?? '' }); continue; }
      const usual = playerOf(p, c), who = row.createEl('select', { cls: 'dropdown', attr: { 'aria-label': `Who played ${c}` } }), names = [...new Set([...p.players, ...(s.players[c] ? [s.players[c]] : [])])]; if (!s.players[c] && !usual) who.createEl('option', { text: 'Choose', value: '' });
      for (const n of names) who.createEl('option', { text: n, value: n }); who.value = s.players[c] ?? usual ?? ''; who.onchange = () => this.edit(x => { if (who.value) x.players[c] = who.value; else delete x.players[c]; });
    }
    const add = box.createDiv({ cls: 'wb-box is-low' }).createEl('input', { type: 'text', cls: 'wb-half', placeholder: 'Add a character from the vault' }), cast: Choice[] = p.cast.filter(m => !s.characters.includes(m.name)).flatMap(m => [m.name, ...m.aliases].map(a => ({ name: a, detail: m.player ? `Played by ${m.player}` : 'No player', link: m.name, key: simple(a) })));
    offers(add, () => add.value.trim() ? matches(add.value, cast).filter((c, i, l) => l.findIndex(x => x.link === c.link) === i) : [], c => this.edit(x => { x.characters.push(c.link); }));
  }

  private awards(g: HTMLElement, s: Session): void {
    const p = this.p; g.createEl('h3', { text: 'Monsters and goals' }); const box = g.createDiv({ cls: 'wb-panel' });
    if (s.awards.length) {
      const t = box.createEl('table', { cls: 'wb-awards' }), head = t.createEl('thead').createEl('tr'); for (const h of ['Name', 'Kind', 'Number', 'XP each', 'Total', 'Per character', 'Shared by', '']) head.createEl('th', { text: h });
      const rows = t.createEl('tbody'); s.awards.forEach((a, i) => {
        const r = rows.createEl('tr'), rec = recordOf(a, p.records), name = r.createEl('td'), number = (v: number, label: string, set: (a: Award, n: number) => void) => { const x = r.createEl('td').createEl('input', { type: 'number', value: String(v), attr: { min: 0, 'aria-label': `${label} for ${a.name}` } }); x.oninput = () => this.edit(s => set(s.awards[i]!, Math.max(0, Math.trunc(+x.value) || 0)), false); };
        if (rec) { name.createEl('a', { text: a.name, attr: { 'data-href': rec.path } }); } else name.setText(a.name);
        r.createEl('td', { cls: 'wb-soft', text: a.goal ? 'Goal' : 'Monster' }); number(a.number, 'Number', (a, n) => { a.number = n; });
        // What it is worth is kept in its note. Something new is given its worth here.
        if (rec?.xp != null) r.createEl('td', { text: said(a.xp), attr: { title: 'This comes from its note' } }); else number(a.xp, 'XP', (a, n) => { a.xp = n; });
        r.createEl('td', { attr: { 'data-total': i } }); r.createEl('td', { attr: { 'data-share': i } });
        const d = r.createEl('td').createEl('details'), had = sharers(s, a); d.createEl('summary', { text: a.who ? had.join(', ') || 'Nobody' : 'Everyone' });
        for (const c of s.characters) { const l = d.createEl('label', { cls: 'wb-tick' }), k = l.createEl('input', { type: 'checkbox' }); k.checked = had.includes(c); l.appendText(c); k.onchange = () => { this.edit(s => { const a = s.awards[i]!, set = new Set(sharers(s, a)); if (k.checked) set.add(c); else set.delete(c); const who = s.characters.filter(x => set.has(x)); if (who.length === s.characters.length) delete a.who; else a.who = who; }, false); const now = this.now, x = now.awards[i]!; d.querySelector('summary')!.setText(x.who ? sharers(now, x).join(', ') || 'Nobody' : 'Everyone'); }; }
        const x = r.createEl('td').createEl('button', { cls: 'clickable-icon', attr: { 'aria-label': `Remove ${a.name}` } }); setIcon(x, 'x'); x.onclick = () => this.edit(s => { s.awards.splice(i, 1); });
      });
    }
    const add = box.createDiv({ cls: 'wb-box is-low' }).createEl('input', { type: 'text', cls: 'wb-half', placeholder: 'Add a monster or goal' }), known: (Choice & { a: Award })[] = [], seen = new Set<string>();
    for (const a of [...p.records.map((r): Award => ({ name: r.name, goal: r.kind === 'goal', xp: r.xp ?? 0, number: 1 })), ...totals(p).known]) { const k = `${a.goal} ${a.name.toLowerCase()}`; if (!seen.has(k)) { seen.add(k); known.push({ name: a.name, detail: `${a.goal ? 'Goal' : 'Monster'}, ${said(a.xp)} XP`, link: a.name, key: simple(a.name), a }); } }
    offers(add, () => {
      const n = add.value.trim(); if (!n) return [];
      const fresh = (goal: boolean): (Choice & { a: Award })[] => seen.has(`${goal} ${n.toLowerCase()}`) ? [] : [{ name: n, detail: goal ? 'New goal' : 'New monster', link: n, key: '', a: { name: n, goal, xp: 0, number: 1 } }]; return [...matches(n, known), ...fresh(false), ...fresh(true)];
    }, c => { this.edit(x => { x.awards.push({ ...(c as Choice & { a: Award }).a }); }); this.page.querySelector<HTMLInputElement>('input[placeholder="Add a monster or goal"]')?.focus(); });
    g.createDiv({ cls: 'wb-earned' });
  }
  /** The totals, which follow while a number is typed. */
  private sums(): void {
    const s = this.now, g = this.page; s.awards.forEach((a, i) => { g.querySelector(`[data-total="${i}"]`)?.setText(said(a.number * a.xp)); g.querySelector(`[data-share="${i}"]`)?.setText(said(share(s, a))); });
    const box = g.querySelector<HTMLElement>('.wb-earned'); if (!box) return; box.empty(); if (!s.awards.length) return;
    box.createEl('h3', { text: 'Each character earned' }); const l = box.createDiv({ cls: 'wb-panel wb-people' }); for (const c of s.characters) { const r = l.createDiv({ cls: 'wb-person' }); r.createSpan({ text: c }); r.createSpan({ cls: 'wb-accent', text: said(earned(s, c)) }); }
    box.createDiv({ cls: 'wb-soft', text: `${said(total(s))} XP in all` });
  }

  private save(): Promise<void> {
    const at = this.at!, d = this.drafts.get(at)!;
    return this.run(async () => {
      const { app } = this, now = priced(d.now, this.p.records), file = sessionFile(now); let moved = false, { index } = await this.world.state(); const stays = at && played(index).sessions.find(n => n.path === at)?.session.campaign === now.campaign, path = (stays ? at.slice(0, at.lastIndexOf('/') + 1) : sessionHome(index, now.campaign)) + file, there = index.names.get(file.toLowerCase());
      if (at) { const n = played(index).sessions.find(n => n.path === at); if (!n) throw new Problem('This session’s note is gone.'); if (print(n.session) !== d.was) throw new Problem('This session’s note was changed since you began. Discard your changes to see it.'); }
      if (there && there !== at) throw new Problem(`“${last(path)}” is there already. Change the number or the title.`);
      const move = async (a: string, b: string) => { const f = app.vault.getFileByPath(a + '.md'); if (!f) throw new Problem(`${last(a)} is gone.`); await folder(app, b.slice(0, Math.max(0, b.lastIndexOf('/')))); await app.fileManager.renameFile(f, b + '.md'); await this.go.settled(); };
      try {
        if (at && path !== at) { await move(at, path); moved = true; ({ index } = await this.world.state()); }
        const undo = await apply(app, refreshed(index, { path, session: now }), at ? `${last(at)} is as it was.` : 'The new session is gone again.');
        this.drafts.delete(at); this.changing = undefined; this.at = path;
        return { text: `Saved ${last(path)}.`, undo: async () => { const t = await undo(); if (moved) await move(path, at); this.at = at || undefined; return t; } };
      } catch (e) { if (moved) await move(path, at).catch(() => {}); throw e; }
    });
  }
}
