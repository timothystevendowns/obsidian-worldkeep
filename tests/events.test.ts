import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Calendar, plainCalendars, use, WorldDate } from '../src/world/calendar';
import { items, saved } from '../src/world/events';
import { Index } from '../src/world/index';
import { HUES, hueOf, load, spans } from '../src/world/timeline';

const note = (more = '') => `---\ntype: event\nkind: war\nstart: "[[1110-03-02]]"\nend: "[[1114-08-30]]"\nplaces:\n${more}---\nA war.\n`;
use(plainCalendars() as Calendar[]);
const day = (d: string) => `---\ntype: day\nday: ${d}\n---\n`, vault = (a = '') => new Index(new Map([['Events/A', note(a)], ['Events/B', note()], ['Time Line/1110-03-02', day('1110-03-02')], ['Time Line/1114-08-30', day('1114-08-30')]]), []);
test('a colour chosen for an event is the one it is drawn in, and the rest get their own', () => {
  const [a, b] = spans(vault('colour: "#12AB34"\n')); assert.equal(hueOf(a!), '#12ab34'); assert.ok(HUES.includes(hueOf(b!)));
});
test('a colour is saved, changed and taken off again', () => {
  const i = vault(), was = items(i).find(x => x.path === 'Events/A')!; assert.equal(was.colour, undefined);
  const after = saved(was, { ...was, colour: '#12ab34' }, i)[0]!.after!; assert.match(after, /\ncolour: "#12ab34"\n---\nA war\.\n$/);
  assert.doesNotMatch(saved(was, { ...was, name: 'A' }, i)[0]!.after!, /colour/);
  const j = vault('color: "#12ab34"\n'), had = items(j).find(x => x.path === 'Events/A')!; assert.equal(had.colour, '#12ab34'); assert.match(saved(had, { ...had, colour: undefined }, j)[0]!.after!, /\ncolor:\n---/);
});
test('something on one day keeps its colour at the end of its line, out of sight', () => {
  const lines = (l: string) => new Index(new Map([['Time Line/1110-03-02', day('1110-03-02') + '## Events\n' + l + '\n'], ['Locations/Darth', '---\ntype: city\n---\n']]), []);
  const i = lines('- They land | [[Darth]]'), was = items(i)[0]!, after = saved(was, { ...was, colour: '#12ab34' }, i)[0]!.after!; assert.match(after, /\n- They land \| \[\[Darth\]\] %%colour 12ab34%%\n/);
  const j = lines('- They land | [[Darth]] %%colour 12AB34%%'), had = items(j)[0]!; assert.deepEqual([had.name, had.places, had.colour], ['They land', ['Darth'], '#12ab34']);
  assert.match(saved(had, { ...had, colour: undefined }, j)[0]!.after!, /\n- They land \| \[\[Darth\]\]\n/); assert.match(saved(had, { ...had, name: 'They fall' }, j)[0]!.after!, /\n- They fall \| \[\[Darth\]\] %%colour 12ab34%%\n/);
  const page = load(j).page; assert.deepEqual(page.days[0]!.c, ['#12ab34']); assert.deepEqual(page.days[0]!.v, ['They land']); assert.ok(!('c' in load(i).page.days[0]!));
  const bare = items(lines('- They land %%colour 12ab34%%'))[0]!; assert.deepEqual([bare.name, bare.places, bare.colour], ['They land', [], '#12ab34']);
});
