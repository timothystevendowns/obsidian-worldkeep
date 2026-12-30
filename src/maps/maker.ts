// Keeps the globe's pictures up to date with the vault's maps. They are kept in the vault, as the website needs them too.
import { App, Notice, TFile } from 'obsidian';
import source from 'worker:./worker.ts';
import { folder } from '../world/edits';
import { WEB } from '../world/assets';
import { Sources } from '../world/globe';
import type { Answer, Job } from './worker';

/** What each picture was made from: the size and age of every map in it. */
export interface Kept { [picture: string]: string }

export class Maker {
  private running?: Promise<void>;
  private worker?: Worker;
  private failed = '';
  constructor(private app: App, private kept: () => Kept, private keep: (k: Kept) => Promise<void>) {}

  /** Makes the pictures whose maps have changed, or all of them. Only one round runs at a time. */
  refresh(s: Sources, all = false): Promise<void> {
    return this.running ??= this.look(s, all).catch(e => { console.error('Worldkeep', e); new Notice(`The world’s pictures couldn’t be made. ${e instanceof Error ? e.message : String(e)}`, 10_000); }).finally(() => { this.running = undefined; });
  }
  /** The same, after whatever is being made now. */
  async also(s: Sources): Promise<void> { while (this.running) await this.running; await this.refresh(s); }
  get busy(): boolean { return !!this.running; }
  stop(): void { this.worker?.terminate(); }

  private file(p: string): TFile { const f = this.app.vault.getFileByPath(p); if (!f) throw new Error(`${p} is missing.`); return f; }
  private stamp(flat: boolean, ...maps: string[]): string { return (flat ? 'flat ' : '') + maps.map(p => { const f = this.file(p); return `${f.name} ${f.stat.size} ${Math.floor(f.stat.mtime / 1000)}`; }).join(' + '); }
  private async look(s: Sources, all: boolean): Promise<void> {
    const { world } = s; if (!world) return;
    const kept = this.kept(), { regions, land } = s, from = new Map<string, string[]>([[world.picture, [world.map]], ...(regions ? [[regions.picture, [regions.map, world.map]] as [string, string[]]] : []), ...(land ? [[land, [world.map]] as [string, string[]]] : [])]);
    // A map that was just renamed is gone for a moment, until what names it follows. The pictures made of it do until then.
    const there = (p: string) => !!this.app.vault.getFileByPath(p); if (!all && [...from.values()].flat().some(p => !there(p)) && [...from.keys()].every(there)) return;
    const due = (picture: string) => all || !this.app.vault.getFileByPath(picture) || kept[picture] !== this.stamp(s.flat, ...from.get(picture)!), want = { world: due(world.picture), regions: !!regions && due(regions.picture), land: !!land && due(land) };
    if (!want.world && !want.regions && !want.land) return;
    const round = [...from.values()].map(m => this.stamp(s.flat, ...m)).join('\n'); if (!all && round === this.failed) return;   // the same maps would only fail again
    const note = new Notice('Making the world’s pictures. You can carry on working.', 0);
    try {
      const blob = async (p: string) => new Blob([await this.app.vault.readBinary(this.file(p))]), stamps = new Map([...from].map(([p, m]) => [p, this.stamp(s.flat, ...m)]));
      const job: Job = { flat: s.flat, inner: s.inner, world: { map: await blob(world.map), want: want.world, land: want.land }, ...(regions ? { regions: { map: await blob(regions.map), want: want.regions } } : {}) };
      const made = await this.work(job); await folder(this.app, WEB.replace(/\/$/, '')); const now: Kept = {};
      for (const a of made) {
        const path = a.done === 'world' ? world.picture : a.done === 'land' ? land! : regions!.picture, data = await a.picture.arrayBuffer(), f = this.app.vault.getFileByPath(path);
        now[path] = stamps.get(path)!; if (f) await this.app.vault.modifyBinary(f, data); else await this.app.vault.createBinary(path, data);
      }
      await this.keep({ ...this.kept(), ...now }); this.failed = ''; new Notice('The world’s pictures are up to date.');
    } catch (e) { this.failed = round; throw e; } finally { note.hide(); }
  }
  /** All of the pictures are made before any is saved, so the globe never has some old and some new. */
  private work(job: Job): Promise<Extract<Answer, { done: string }>[]> {
    const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' })), w = this.worker = new Worker(url), out: Extract<Answer, { done: string }>[] = [];
    return new Promise<typeof out>((yes, no) => {
      w.onmessage = (e: MessageEvent<Answer>) => { const a = e.data; if ('done' in a) out.push(a); else if ('wrong' in a) no(new Error(a.wrong)); else yes(out); };
      w.onerror = e => no(new Error(e.message)); w.postMessage(job);
    }).finally(() => { w.terminate(); URL.revokeObjectURL(url); this.worker = undefined; });
  }
}
