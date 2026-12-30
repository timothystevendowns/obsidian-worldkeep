// Pictures from the person's computer: what they copied last, or a file or folder they name. An app only shows an AI a pasted picture and never hands over the file, so it is taken from where the person has it.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, extname, join, resolve } from 'node:path';
import { Problem } from '../world/index';
import { measured } from './picture';

export interface Brought { name: string; ending: string; data: Buffer }
const ENDS = /\.(?:png|jpe?g|webp)$/i, MOST = 80_000_000, HOMES = ['Desktop', 'Downloads', 'Documents', 'Pictures'];
const like = (s: string): string => s.normalize('NFD').replace(/[\p{M}'’‘]/gu, '').toLowerCase().trim();

// The files that were copied, one on each line, or else the picture itself, saved in the file it is given.
export const MAC = `ObjC.import('AppKit');function run(a){const p=$.NSPasteboard.generalPasteboard,l=p.readObjectsForClassesOptions($([$.NSURL]),$({NSPasteboardURLReadingFileURLsOnlyKey:true})),o=[];if(l&&!l.isNil())for(let i=0;i<l.count;i++)o.push(ObjC.unwrap(l.objectAtIndex(i).path));if(o.length)return o.join('\\n');for(const t of ['public.png','public.jpeg']){const d=p.dataForType(t);if(d&&!d.isNil()){d.writeToFileAtomically(a[0],true);return a[0]}}const t=p.dataForType('public.tiff');if(t&&!t.isNil()){const b=$.NSBitmapImageRep.imageRepWithData(t);if(b&&!b.isNil()){b.representationUsingTypeProperties(4,$({})).writeToFileAtomically(a[0],true);return a[0]}}return ''}`;
const WINDOWS = `param($o) [Console]::OutputEncoding=[Text.Encoding]::UTF8; Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $c=[Windows.Forms.Clipboard]; if($c::ContainsFileDropList()){$c::GetFileDropList()} elseif($c::ContainsImage()){$c::GetImage().Save($o,[Drawing.Imaging.ImageFormat]::Png); $o}`;

function read(file: string, name = basename(file).replace(/\.[^.]+$/, '')): Brought | undefined {
  const s = statSync(file); if (!s.isFile() || s.size > MOST) return undefined; const data = readFileSync(file), kind = measured(data)?.mimeType; return kind ? { name: name.normalize('NFC'), ending: kind === 'image/jpeg' ? 'jpg' : kind.slice(6), data } : undefined;
}
/** What was copied last. */
function copied(): Brought[] {
  const at = mkdtempSync(join(tmpdir(), 'worldkeep-')), out = join(at, 'picture.png'), run = (cmd: string, ...a: string[]) => execFileSync(cmd, a, { encoding: 'utf8', timeout: 60_000, stdio: ['ignore', 'pipe', 'ignore'] }).split(/\r?\n/).filter(Boolean);
  try {
    const l = process.platform === 'darwin' ? run('/usr/bin/osascript', '-l', 'JavaScript', '-e', MAC, out) : process.platform === 'win32' ? run('powershell.exe', '-NoProfile', '-NonInteractive', '-STA', '-Command', `& {${WINDOWS}} '${out.replace(/['‘’‚‛]/g, '$&$&')}'`) : [];
    return l.filter(f => f === out || ENDS.test(f)).flatMap(f => read(f, f === out ? '' : undefined) ?? []);
  } catch { return []; } finally { rmSync(at, { recursive: true, force: true }); }
}
/** Where a file or folder is: a whole path, or a name in the usual places and in the folders there. */
function whereabouts(said: string): string {
  const s = said.replace(/^["']|["']$/g, '').replace(/^file:\/\//, '').replace(/^~(?=[/\\]|$)/, homedir()); if (/^(?:[/\\]|[a-z]:)/i.test(s)) { for (const p of [s, s.normalize('NFC'), s.normalize('NFD')]) if (existsSync(p)) return resolve(p); throw new Problem(`There is nothing at “${said}” on this computer.`); }
  const steps = s.split(/[/\\]/).filter(Boolean), within = (at: string): string[] => { try { return readdirSync(at).filter(n => !n.startsWith('.')); } catch { return []; } };
  const go = (at: string, l: string[]): string | undefined => { if (!l.length) return at; const all = within(at), n = like(l[0]!), hit = all.find(x => like(x) === n) ?? all.find(x => ENDS.test(x) && like(x.replace(ENDS, '')) === n); return hit && go(join(at, hit), l.slice(1)); };
  const homes = HOMES.map(h => join(homedir(), h)), full = go(homedir(), steps); if (full && steps.length > 1) return full; for (const h of homes) { const f = go(h, steps); if (f) return f; }
  for (const h of homes) for (const d of within(h)) { const f = go(join(h, d), steps); if (f) return f; }
  throw new Problem(`There is no picture or folder called “${said}” on the Desktop or in Downloads, Documents or Pictures. Ask the person where it is, or ask them to copy the picture and tell you when they have.`);
}
/** The pictures someone means. Without a file or folder, what they copied last. */
export function bring(from: string): Brought[] {
  if (!from) { const l = copied(); if (l.length) return l; throw new Problem('The last thing copied on this computer isn’t a picture. Ask the person to copy the picture again (not to paste it) and to tell you when they have. Or ask for the name of its file, and give that as “from”.'); }
  const at = whereabouts(from); if (!statSync(at).isDirectory()) { const b = read(at); if (!b) throw new Problem(`${basename(at)} isn’t a PNG, JPEG or WebP picture${extname(at) ? '' : ' or a folder'}, or it is too big.`); return [b]; }
  const l = readdirSync(at).filter(n => ENDS.test(n) && !n.startsWith('.')).sort(); if (!l.length) throw new Problem(`There are no pictures in the folder ${basename(at)}.`); if (l.length > 200) throw new Problem(`There are ${l.length} pictures in ${basename(at)}. Bring them in smaller lots.`); return l.flatMap(n => read(join(at, n)) ?? []);
}
