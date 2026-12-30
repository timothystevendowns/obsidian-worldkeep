/** Prints the first few places where two things differ, and gives how many there are. Numbers may be a hair apart. */
export function differences(a, b, at, seen = { n: 0 }) {
  const say = () => { if (seen.n++ < 12) console.log(`  ${at}: ${JSON.stringify(a)?.slice(0, 160)}  |  ${JSON.stringify(b)?.slice(0, 160)}`); };
  if (typeof a === 'number' && typeof b === 'number') { if (Math.abs(a - b) > 1e-9 * Math.max(1, Math.abs(a))) say(); }
  else if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) {
    if (Array.isArray(a) && a.length !== b.length) say();
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (!Array.isArray(a) || k < Math.min(a.length, b.length)) differences(a[k], b[k], `${at}.${k}`, seen);
  } else if (a !== b) say();
  return seen.n;
}
