// A map small enough to show an AI, whole or a part of it. The computer's own tools make it smaller, so nothing has to be installed.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Problem } from '../world/index';

/** A part of a map, in parts of its width and height, from its left and its top. */
export interface Part { left: number; top: number; width: number; height: number }
export interface Seen { data: string; mimeType: string; /** In pixels, of the whole picture. */ wide: number; high: number }
const LONGEST = 1560, MOST = 650_000;

/** How big a picture is, from its first bytes. */
export function measured(b: Buffer): { wide: number; high: number; mimeType: string } | undefined {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { wide: b.readUInt32BE(16), high: b.readUInt32BE(20), mimeType: 'image/png' };
  if (b.length > 4 && b.readUInt16BE(0) === 0xffd8) for (let i = 2; i + 9 < b.length && b[i] === 0xff;) {
    const m = b[i + 1]!; if (m === 0xff) { i++; continue; } if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { wide: b.readUInt16BE(i + 7), high: b.readUInt16BE(i + 5), mimeType: 'image/jpeg' }; i += 2 + b.readUInt16BE(i + 2);
  }
  if (b.length > 30 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') {
    const k = b.toString('latin1', 12, 16), n = b.readUInt32LE(21), size = k === 'VP8X' ? [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1] : k === 'VP8L' ? [(n & 0x3fff) + 1, (n >>> 14 & 0x3fff) + 1] : [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    return { wide: size[0]!, high: size[1]!, mimeType: 'image/webp' };
  }
  return undefined;
}
const WINDOWS = `param($f,$o,$x,$y,$w,$h,$tw,$th,$q) Add-Type -AssemblyName System.Drawing; $i=[Drawing.Image]::FromFile($f); $b=New-Object Drawing.Bitmap([int]$tw,[int]$th); $g=[Drawing.Graphics]::FromImage($b); $g.Clear([Drawing.Color]::White); $g.InterpolationMode='HighQualityBicubic'; $g.DrawImage($i,(New-Object Drawing.Rectangle(0,0,[int]$tw,[int]$th)),[int]$x,[int]$y,[int]$w,[int]$h,'Pixel'); $c=[Drawing.Imaging.ImageCodecInfo]::GetImageEncoders()|?{$_.MimeType -eq 'image/jpeg'}; $p=New-Object Drawing.Imaging.EncoderParameters(1); $p.Param[0]=New-Object Drawing.Imaging.EncoderParameter([Drawing.Imaging.Encoder]::Quality,[long]$q); $b.Save($o,$c,$p); $i.Dispose()`;

export function look(file: string, part?: Part): Seen {
  const b = readFileSync(file), size = measured(b); if (!size) throw new Problem('That picture can’t be read. Use a PNG or a JPEG.'); const { wide, high, mimeType } = size;
  if (!part && b.length <= MOST && Math.max(wide, high) <= LONGEST) return { data: b.toString('base64'), mimeType, wide, high };
  const x = Math.round((part?.left ?? 0) * wide), y = Math.round((part?.top ?? 0) * high), w = Math.max(1, Math.min(wide - x, Math.round((part?.width ?? 1) * wide))), h = Math.max(1, Math.min(high - y, Math.round((part?.height ?? 1) * high)));
  const at = mkdtempSync(join(tmpdir(), 'worldkeep-')), out = join(at, 'map.jpg'), run = (cmd: string, ...a: string[]) => execFileSync(cmd, a, { stdio: 'ignore', timeout: 60_000 });
  try {
    for (const [most, quality] of [[LONGEST, 75], [LONGEST, 50], [1100, 45]] as const) {
      const k = Math.min(part ? 4 : 1, most / Math.max(w, h)), tw = Math.max(1, Math.round(w * k)), th = Math.max(1, Math.round(h * k));
      if (process.platform === 'darwin') { let from = file; if (part) { from = join(at, 'part.png'); run('/usr/bin/sips', '-s', 'format', 'png', '-c', String(h), String(w), '--cropOffset', String(y), String(x), file, '--out', from); } run('/usr/bin/sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', String(quality), '-z', String(th), String(tw), from, '--out', out); }
      else if (process.platform === 'win32') run('powershell.exe', '-NoProfile', '-NonInteractive', '-Command', `& {${WINDOWS}} ${[file, out].map(s => `'${s.replace(/['‘’‚‛]/g, '$&$&')}'`).join(' ')} ${[x, y, w, h, tw, th, quality].join(' ')}`);
      else throw new Error('no tool');
      if (statSync(out).size <= MOST) break;
    }
    return { data: readFileSync(out).toString('base64'), mimeType: 'image/jpeg', wide, high };
  } catch { throw new Problem('The picture is too big to show here, and this computer couldn’t make it smaller. Ask for it to be put in the chat.'); } finally { rmSync(at, { recursive: true, force: true }); }
}
