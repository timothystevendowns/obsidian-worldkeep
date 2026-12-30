// A zip file, with everything in it as it is. That is all an add-on for an AI's app needs to be.
const TABLE = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const sum = (b: Uint8Array): number => { let c = 0xffffffff; for (const x of b) c = TABLE[(c ^ x) & 255]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function zip(files: Record<string, string>): Uint8Array {
  const out: number[][] = [], list: number[][] = [], bodies: Uint8Array[] = [], say = new TextEncoder(), parts: Uint8Array[] = []; let at = 0;
  const two = (n: number) => [n & 255, n >>> 8 & 255], four = (n: number) => [...two(n & 0xffff), ...two(n >>> 16)];
  for (const [name, text] of Object.entries(files)) {
    // 2 January 1980 for all of them, as the same files should make the same zip.
    const n = say.encode(name), b = say.encode(text), same = [...two(20), ...two(0x800), ...two(0), ...two(0), ...two(34), ...four(sum(b)), ...four(b.length), ...four(b.length), ...two(n.length), ...two(0)];
    const head = [...four(0x04034b50), ...same, ...n]; list.push([...four(0x02014b50), ...two(20), ...same, ...two(0), ...two(0), ...two(0), ...four(0), ...four(at), ...n]); out.push(head); bodies.push(b); at += head.length + b.length;
  }
  out.forEach((h, i) => parts.push(new Uint8Array(h), bodies[i]!)); const size = list.reduce((n, l) => n + l.length, 0); for (const l of list) parts.push(new Uint8Array(l));
  parts.push(new Uint8Array([...four(0x06054b50), ...two(0), ...two(0), ...two(list.length), ...two(list.length), ...four(size), ...four(at), ...two(0)]));
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let i = 0; for (const p of parts) { all.set(p, i); i += p.length; } return all;
}
