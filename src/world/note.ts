// A note as its properties, the text before the first "## " heading, and a section for each of those headings. Reading and writing it again changes nothing.
export class NoteDoc {
  front: { key: string; line: string }[] = [];
  preamble = '';
  sections: { heading: string; body: string }[] = [];

  constructor(text = '') {
    let rest = text;
    const end = text.startsWith('---\n') ? text.indexOf('\n---', 4) : -1;
    if (end >= 0) {
      this.front = text.slice(4, end).split('\n').map(line => ({ key: line.split(':')[0]!.trim(), line }));
      const nl = text.indexOf('\n', end + 4); rest = nl < 0 ? '' : text.slice(nl + 1);
    }
    let heading: string | undefined, buf: string[] = [];
    const flush = () => { const body = buf.join('\n'); if (heading != null) this.sections.push({ heading, body }); else this.preamble = body; buf = []; };
    for (const line of rest.split('\n')) {
      if (!line.startsWith('## ')) { buf.push(line); continue; }
      if (buf.length) buf.push('');   // keeps the line break before the heading
      flush(); heading = line.slice(3).trim();
    }
    flush();
  }
  value(key: string): string | undefined { const l = this.front.find(f => f.key === key)?.line; return l?.slice(l.indexOf(':') + 1 || l.length).trim().replace(/^["']+|["']+$/g, ''); }
  set(key: string, value: string): void { const line = `${key}: ${value}`, f = this.front.find(f => f.key === key); if (f) f.line = line; else this.front.push({ key, line }); }
  private at(name: string): number { return this.sections.findIndex(s => s.heading.toLowerCase() === name.toLowerCase()); }
  section(name: string): string | undefined { return this.sections[this.at(name)]?.body; }
  /** Sets a section. A new one goes right after `after`, or else at the end. */
  setSection(name: string, body: string, after?: string): void {
    const s = this.sections[this.at(name)]; if (s) { s.body = body; return; }
    const i = after == null ? -1 : this.at(after); this.sections.splice(i < 0 ? this.sections.length : i + 1, 0, { heading: name, body });
  }
  removeSection(name: string): void { this.sections = this.sections.filter(s => s.heading.toLowerCase() !== name.toLowerCase()); }
  /** Sets a section, adding it at the end after a blank line if it is new. */
  setAtEnd(name: string, body: string): void {
    const fresh = this.section(name) == null, last = this.sections[this.sections.length - 1];
    if (fresh) { if (last) last.body = last.body.trimEnd() + '\n\n'; else if (this.preamble.trim()) this.preamble = this.preamble.trimEnd() + '\n\n'; }
    this.setSection(name, body + (fresh || last?.heading.toLowerCase() === name.toLowerCase() ? '' : '\n'));
  }
  private static item = (l: string): boolean => l.trim().startsWith('-');
  /** A list property, written on one line or, as Obsidian does it, one "- item" to a line. */
  list(key: string): string[] {
    const i = this.front.findIndex(f => f.key === key); if (i < 0) return [];
    const strip = (s: string) => s.trim().replace(/^"+|"+$/g, ''), own = strip(this.front[i]!.line.slice(key.length + 1));
    if (own.startsWith('[')) return own.slice(1, -1).split(',').map(strip).filter(Boolean);
    const out: string[] = []; for (const f of this.front.slice(i + 1)) { if (!NoteDoc.item(f.line)) break; out.push(strip(f.line.trim().slice(1))); }
    return out.filter(Boolean);
  }
  setList(key: string, items: string[]): void {
    const now = [{ key, line: items.length ? `${key}:` : `${key}: []` }, ...items.map(x => ({ key: '', line: `  - ${quote(x)}` }))], i = this.front.findIndex(f => f.key === key);
    if (i < 0) { this.front.push(...now); return; }
    let n = 1; while (i + n < this.front.length && NoteDoc.item(this.front[i + n]!.line)) n++;
    this.front.splice(i, n, ...now);
  }
  get text(): string {
    let out = this.front.length ? `---\n${this.front.map(f => f.line).join('\n')}\n---\n` : ''; out += this.preamble;
    for (const s of this.sections) { if (out && !out.endsWith('\n')) out += '\n'; out += `## ${s.heading}\n${s.body}`; }
    return out.endsWith('\n') ? out : out + '\n';
  }
}
export const quote = (s: string): string => '"' + s.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
export const unquote = (s: string): string => s.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
/** What a note can be called, for the name of something. */
export const fileName = (s: string): string => s.replace(/[/\\:*?"<>|#^[\]]/g, '').trim();
/** A text that is safe in a table's cell. */
export const cell = (s: string): string => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');
/** The cells of a table's line, with "\|" inside one kept as it is meant. */
export const cells = (line: string): string[] => line.replace(/\\\|/g, '\u0001').trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.replace(/\u0001/g, '|').trim());
/** As people sort names: capitals don't matter, and 2 comes before 10. */
export const natural = (a: string, b: string): number => a.localeCompare(b, 'en', { numeric: true });
