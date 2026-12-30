import { blocks, read as readBlock } from '../src/world/beasts';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { after, before, test } from 'node:test';
// @ts-ignore: a script
import { server } from '../scripts/server.mjs';
import { addOn, chatPlugin, listed, settings } from '../src/ai/packs';

const T = mkdtempSync(join(tmpdir(), 'wb-ai-')), V = join(T, 'A Vault'), PROGRAM = join(T, 'server.cjs'); let code = '';
const put = (p: string, t: string) => { mkdirSync(dirname(join(V, p)), { recursive: true }); writeFileSync(join(V, p), t); }, get = (p: string) => readFileSync(join(V, p), 'utf8');
let child: ReturnType<typeof spawn>, n = 0; const waiting = new Map<number, (m: any) => void>();
const ask = (method: string, params: object = {}) => new Promise<any>(done => { const id = ++n; waiting.set(id, done); child.stdin!.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
const use = async (name: string, args: object = {}) => { const m = await ask('tools/call', { name, arguments: args }); return { text: m.result.content[0].text as string, bad: !!m.result.isError }; };
const good = async (name: string, args: object = {}) => { const r = await use(name, args); assert.ok(!r.bad, `${name}: ${r.text}`); return r.text; }, bad = async (name: string, args: object, says: RegExp) => { const r = await use(name, args); assert.ok(r.bad, `${name} should not work: ${r.text}`); assert.match(r.text, says); };
before(async () => {
  put('.obsidian/app.json', '{}'); code = await server(); writeFileSync(PROGRAM, code); child = spawn(process.execPath, [PROGRAM, V], { stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, HOME: join(T, 'home'), USERPROFILE: join(T, 'home') } });
  createInterface({ input: child.stdout! }).on('line', l => { const m = JSON.parse(l); waiting.get(m.id)?.(m); waiting.delete(m.id); });
});
after(() => { child.kill(); });

// Linux has nothing of its own that makes a picture smaller, which looking at a map takes.
const noTool = process.platform === 'linux' && 'needs a Mac or Windows';
test('an app can say hello and see what there is', async () => {
  const h = (await ask('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } })).result; assert.equal(h.protocolVersion, '2025-06-18'); assert.equal(h.serverInfo.name, 'worldkeep'); child.stdin!.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
  assert.equal((await ask('initialize', { protocolVersion: '1999-01-01' })).result.protocolVersion, '2025-11-25'); assert.equal((await ask('server/discover')).error.code, -32601); assert.deepEqual((await ask('ping')).result, {}); const { tools } = (await ask('tools/list')).result; assert.ok(tools.length >= 14); for (const t of tools) { assert.match(t.name, /^[a-z_]+$/); assert.equal(t.inputSchema.type, 'object'); }
  assert.equal((await ask('tools/call', { name: 'nope' })).error.code, -32602);
});
test('a world is built up from nothing', async () => {
  assert.match(await good('world_guide'), /## This world[^]*### Calendars/); assert.equal(await good('find_notes'), 'Nothing found.');
  assert.match(await good('add_place', { name: 'The North', type: 'region' }), /no pin/); await good('add_place', { name: 'Oakford', type: 'town', within: 'The North', text: 'A quiet town.', begins: '100-01-02' }); await good('add_place', { name: 'Elmbridge', type: 'town', within: '[[The North]]' });
  const home = (await good('find_notes', { words: 'oakford', kind: 'place' })).match(/\((.*)\)/)![1]!; assert.match(home, /The North\/Oakford\.md$/); assert.match(get(home), /^---\ntype: town\n[^]*start: "\[\[/); assert.match(get(home), /A quiet town\./);
  await good('add_thing', { what: 'faction', name: 'The Guild', kind: 'guild' }); await good('add_thing', { what: 'faction', name: 'The Night Watch', kind: 'guild', part_of: 'The Guild' }); await good('add_character', { name: 'Ann', about: 'A smith.', species: ['Human'], factions: ['The Guild'], born: '300-01-05', born_in: 'Oakford', player: 'NPC' }); await good('add_thing', { what: 'item', name: 'The Sword', kind: 'sword', owners: ['Ann'], text: 'It hums.' });
  assert.match(get('Characters/Ann.md'), /type: character[^]*A smith\.[^]*## Species\n- Human[^]*\[\[The Guild\]\]/); assert.match(get('Items/The Sword.md'), /owners:[^]*\[\[Ann\]\]/); assert.ok(existsSync(join(V, 'Factions/The Guild/The Night Watch.md')));
  await good('add_event', { name: 'The fair opens', day: '320-02-03', places: ['Oakford'], colour: '7FB2FF' }); await good('add_event', { name: 'The Long War', day: '321-01-01', until: '325-01-01', kind: 'war', places: ['Oakford', 'Elmbridge'] }); await good('add_event', { name: 'The Age of Iron', day: '300-01-01', still_going: true, kind: 'era' });
  assert.match(await good('add_journey', { who: ['Ann', 'The Sword'], from: 'Oakford', to: 'Elmbridge', leaves: '320-02-03', arrives: '320-02-06', by: 'horse' }), /Ann, The Sword go from/); await good('add_to_day', { day: '320-02-06', text: '[[Ann]] sells nothing.' });
  const read = await good('read_note', { name: 'Ann' }); assert.match(read, /is born in \[\[Oakford\]\][^]*leaves \[\[Oakford\]\] \| horse[^]*arrives \[\[Elmbridge\]\] \| horse/);
  await good('add_campaign', { name: 'The Long Road', text: 'North.', characters: ['Ann'], players: ['Meg'] }); await good('add_session', { campaign: 'The Long Road', title: 'Setting Out', date: '2026-01-02', characters: ['Ann'], story: 'They left.' }); assert.match(get('Campaigns/The Long Road/Session 01 - Setting Out.md'), /type: session[^]*They left\./); assert.match(get('Campaigns/The Long Road/The Long Road.md'), /## Sessions[^]*Setting Out/);
  const all = await good('check_world'); assert.doesNotMatch(all, /skipped|never arrives/); assert.match(all, /Oakford is in a journey but has no pin/);
});
test('what can’t be right isn’t written', async () => {
  await bad('add_character', { name: 'Ann' }, /already a note/); await bad('add_character', { name: '../../Out' }, /can’t have/); await bad('add_character', { name: 'Zed', born: '300-99-01' }, /isn’t a day/); assert.ok(!existsSync(join(V, 'Characters/Zed.md')));
  await bad('add_place', { name: 'X', type: 'spaceship' }, /isn’t a type/); await bad('add_place', { name: 'X', type: 'town', within: 'Ann' }, /isn’t a place/); await bad('add_journey', { who: ['Nobody'], from: 'Oakford', to: 'Elmbridge', leaves: '320-01-01', by: 'foot' }, /no note called “Nobody”/); await bad('add_journey', { who: ['Ann'], from: 'Oakford', to: 'Elmbridge', leaves: '320-01-05', arrives: '320-01-01', by: 'foot' }, /before they leave/);
  await bad('add_event', { name: 'a | b', day: '320-01-01' }, /\|/); await bad('add_character', { name: 5 }, /has to be text/); await bad('read_note', { name: 'Oakfrd' }, /no note/); await bad('edit_note', { name: 'Ann', old: 'xyz', new: 'a' }, /aren’t in the note/);
  put('Admin/Secrets.md', 'The butler did it.'); await bad('read_note', { name: 'Secrets' }, /no note/); await bad('edit_note', { name: 'Admin/Secrets', new: 'x' }, /no note/); assert.equal(await good('find_notes', { words: 'butler' }), 'Nothing found.');
  // A folder that really lies somewhere else is left alone.
  const out = mkdtempSync(join(tmpdir(), 'wb-out-')); symlinkSync(out, join(V, 'Lore')); await bad('add_thing', { what: 'lore', name: 'Myth' }, /isn’t a note in the vault/); assert.ok(!existsSync(join(out, 'Myth.md')));
});
test('a note is changed, and it can be taken back', async () => {
  const was = get('Characters/Ann.md'); await good('edit_note', { name: 'Ann', old: 'A smith.', new: 'A $& baker of [[Bread]].' }); assert.match(get('Characters/Ann.md'), /A \$& baker/); await good('undo'); assert.equal(get('Characters/Ann.md'), was);
  await good('add_character', { name: 'Bob' }); await good('undo'); assert.ok(!existsSync(join(V, 'Characters/Bob.md'))); await good('add_character', { name: 'Cy' }); put('Characters/Cy.md', 'Someone wrote here.'); await bad('undo', {}, /changed just now/);
  assert.match(await good('edit_note', { name: 'Ann', new: 'She likes [[Nowhere]].' }), /lead to no note yet: Nowhere/);
  put('Days/Odd.md', '---\ntype: day\nday: 330-01-01\n---\n## Movement\n- [[Ann]] goes to Oakford\n- [[Zoe]] leaves [[Oakford]] | horse\n'); const l = await good('check_world'); assert.match(l, /goes to Oakford” under Movement is skipped/); assert.match(l, /no note called “Zoe”/);
});
test('a map is set and looked at, and pins are put on it, moved and taken off', { skip: noTool }, async () => {
  const { deflateSync, crc32 } = await import('node:zlib') as any, png = (w: number, h: number) => { const part = (k: string, d: Buffer) => { const b = Buffer.concat([Buffer.from(k), d]), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(d.length); c.writeUInt32BE(crc32(b)); return Buffer.concat([n, b, c]); }, head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', deflateSync(Buffer.alloc((w * 3 + 1) * h))), part('IEND', Buffer.alloc(0))]); };
  mkdirSync(join(V, 'Pictures'), { recursive: true }); writeFileSync(join(V, 'Pictures/Big.png'), png(3000, 1500)); writeFileSync(join(V, 'Pictures/Small.png'), png(400, 200));
  await bad('look_at_map', {}, /no map yet/); await bad('put_pins', { pins: [{ place: 'Oakford', x: .1, y: .1 }] }, /no map yet/); await bad('set_map', { picture: 'Nope', width: 100, name: 'Ardra' }, /There is .*Big\.png/); await bad('set_map', { picture: 'Big', width: 1000 }, /Give “name”/);
  assert.match(await good('set_map', { picture: 'big.PNG', width: 1000, name: 'Ardra' }), /flat, 1000 km wide/); assert.match(get('Places/Ardra.md'), /type: world\nmain world: true\nmap: "\[\[Big\.png\]\]"\nmap width: 1000\nmap shape: flat/); assert.match(get('Worldkeep/World.json'), /"name": "Ardra"/);
  const see = async (a: object) => (await ask('tools/call', { name: 'look_at_map', arguments: a })).result; let r = await see({}); assert.equal(r.content[1].type, 'image'); assert.match(r.content[0].text, /1000 km wide and 500 km high[^]*no pins yet[^]*Not on it yet: .*Oakford/); assert.ok(r.content[1].data.length < 900_000);
  assert.match(await good('put_pins', { pins: [{ place: 'The North', x: .5, y: .2 }, { place: 'Oakford', x: .25, y: .5 }, { place: 'Elmbridge', x: .75, y: .5 }] }), /Oakford is pinned/); assert.match(await good('put_pins', { pins: [{ place: 'Oakford', x: .3, y: .5 }] }), /Oakford is moved/); assert.equal(JSON.parse(get('Worldkeep/Pins.json')).pins.length, 3);
  assert.doesNotMatch(await good('check_world'), /has no pin/); await bad('put_pins', { pins: [{ place: 'Elmbridge', x: .1, y: .1 }, { place: 'Oakford', x: 3, y: .5 }] }, /from 0 to 1/); await bad('put_pins', { pins: [{ place: 'Ardra', x: .1, y: .1 }] }, /goes on a map/); assert.match(get('Worldkeep/Pins.json'), /"Elmbridge", "at": \[0\.75, 0\.5\]/);
  r = await see({ part: { left: .2, top: .4, width: .3, height: .3 } }); assert.match(r.content[0].text, /x = 0\.2 \+ 0\.3 × a[^]*Oakford: x 0\.3, y 0\.5/); assert.equal(r.content[1].mimeType, 'image/jpeg');
  await good('set_map', { place: 'The North', picture: 'Small', width: 80 }); await good('put_pins', { on: 'The North', pins: [{ place: 'Oakford', x: .5, y: .5 }] }); assert.match(get('Worldkeep/Pins.json'), /"in": "The North"/); await bad('put_pins', { on: 'Oakford', pins: [{ place: 'Elmbridge', x: .5, y: .5 }] }, /no map of its own/); assert.match((await see({ place: 'The North' })).content[0].text, /80 km wide/);
  assert.match(await good('remove_pin', { place: 'Oakford', on: 'The North' }), /is off the map/); await bad('remove_pin', { place: 'Oakford', on: 'The North' }, /has no pin/); await good('undo'); assert.match(get('Worldkeep/Pins.json'), /"in": "The North"/); assert.match(await good('set_map', { picture: 'Small', width: 2000, shape: 'globe' }), /a globe, 2000 km round/); await good('undo'); assert.match(get('Places/Ardra.md'), /map width: 1000/);
});
test('pictures, colours and stat blocks', async () => {
  mkdirSync(join(V, 'Pictures'), { recursive: true }); writeFileSync(join(V, 'Pictures/Grül.jpg'.normalize('NFD')), 'x'); writeFileSync(join(V, 'Pictures/Horn.png'), 'x');
  assert.match((await good('find_notes', { kind: 'picture', words: 'grul' })).normalize('NFC'), /1 found[^]*Grül\.jpg/);
  await good('add_character', { name: 'Grül', about: 'A demon.', portrait: 'grul', colour: 'FF5500', second_colour: '#220000' }); let t = get('Characters/Grül.md'); assert.match(t, /colour: "#ff5500"\nsecondary colour: "#220000"/); assert.match(t, /A demon\.\n\n!\[\[Grül\.jpg\]\]/); await bad('add_character', { name: 'Nobody', portrait: 'Nope' }, /no picture called/); await bad('add_character', { name: 'Nobody', colour: 'red' }, /written like/);
  await good('add_thing', { what: 'item', name: 'Old Horn', picture: 'Horn.png', colour: '#aabbcc' }); assert.match(get('Items/Old Horn.md'), /colour: "#aabbcc"[^]*!\[\[Horn\.png\]\]/);
  const a = { name: 'Grül', meta: 'Huge Fiend, Chaotic Evil', ac: '19', hp: '250 (20d12 + 120)', speed: '40 ft., Fly 60 ft.', abilities: [26, 15, 22, 16, 16, 20], saves: [14, 2, 12, 3, 9, 5], xp: 20000, condition_immunities: 'Frightened', actions: [{ name: 'Whip', text: 'Melee Attack Roll: +14, reach 30 ft. Hit: 20 Fire damage.' }], characters: ['Grül'] };
  assert.match(await good('add_stat_block', a), /challenge 18[^]*on the page of Grül/); t = get('Beasts/Stat Block - Grül.md'); assert.match(t, /type: stat block\nxp: 20000/); const b = readBlock(blocks(t)[0]!)!; assert.deepEqual(b.abilities[0], [26, 8, 14]); assert.deepEqual(b.fields.map(f => f.label), ['AC', 'Initiative', 'HP', 'Speed', 'Condition Immunities', 'CR']); assert.match(get('Characters/Grül.md'), /\[\[Stat Block - Grül/); assert.match(get('Characters/Grül.md'), /!\[\[Grül\.jpg\]\]/);
  assert.match(await good('add_stat_block', { ...a, xp: 25000, characters: [] }), /has a new stat block/); t = get('Beasts/Stat Block - Grül.md'); assert.equal(blocks(t).length, 1); assert.match(t, /xp: 25000/); await bad('add_stat_block', { ...a, abilities: [1, 2] }, /six whole numbers/); await bad('add_stat_block', { ...a, actions: ['x'] }, /each with/); await good('check_world');
});
test('what is handed out can be unpacked and works', () => {
  const at = join(T, 'a.zip'), to = join(T, 'pack'); writeFileSync(at, addOn(code, '0.1.0', V, [])); execFileSync('unzip', ['-q', at, '-d', to]); const m = JSON.parse(readFileSync(join(to, 'manifest.json'), 'utf8')); for (const k of ['manifest_version', 'name', 'version', 'description', 'author', 'server']) assert.ok(m[k], k); assert.equal(m.user_config.vault.default, V); assert.equal(readFileSync(join(to, m.server.entry_point), 'utf8'), code);
  assert.deepEqual(JSON.parse(settings('/a/b.cjs', V)).mcpServers.worldkeep.args, ['/a/b.cjs', V]);
});
test('the plugin for ChatGPT is laid out as it wants, starts by itself, and leaves other plugins alone', () => {
  const at = join(T, 'It’s a plugin'), files = chatPlugin(code, '0.1.0', V, 'Words', '/not/here/node', false); for (const [f, t] of Object.entries(files)) { mkdirSync(dirname(join(at, f)), { recursive: true }); writeFileSync(join(at, f), t); }
  const about = JSON.parse(files['plugin.json']!), { mcpServers } = JSON.parse(files['mcp.json']!), s = mcpServers['worldkeep']; assert.match(about.name, /^[a-z0-9-]+$/); assert.ok(Object.keys(about).every(k => ['$schema', 'name', 'version', 'description', 'author', 'extensions'].includes(k))); assert.deepEqual(Object.keys(s), ['type', 'command', 'args']); assert.ok(!s.command.includes('/')); assert.match(files['skills/worldkeep/SKILL.md']!, /^---\nname: worldkeep/);
  const out = execFileSync(s.command, s.args.map((a: string) => a.replace('${PLUGIN_ROOT}', at)), { cwd: at, input: '{"jsonrpc":"2.0","id":1,"method":"tools/list"}\n' }).toString(); assert.ok(JSON.parse(out).result.tools.length > 5);
  assert.equal(JSON.parse(chatPlugin(code, '1', 'C:\\V', '', 'C:\\node.exe', true)['mcp.json']!).mcpServers['worldkeep'].command, 'node');
  const one = JSON.parse(listed(undefined, './a')); assert.equal(one.plugins[0].source.path, './a'); const two = JSON.parse(listed(JSON.stringify({ name: 'mine', extra: 1, plugins: [{ name: 'other' }, { name: 'worldkeep', old: true }, { name: 'world-builder' }] }), './b')); assert.deepEqual([two.name, two.extra, two.plugins.map((p: any) => p.name), two.plugins[1].old], ['mine', 1, ['other', 'worldkeep'], undefined]);
  assert.throws(() => listed('{oops', './a'), /nothing was changed/);
});

test('pictures are brought in from the computer', async () => {
  const png = (w: number) => { const b = Buffer.alloc(60, w); Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(b); b.writeUInt32BE(w, 16); b.writeUInt32BE(50, 20); return b; }, home = (p: string, d: Buffer | string) => { const f = join(T, 'home', p); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, d); };
  home('Desktop/My Story/The Old Map.png', png(90)); home('Desktop/My Story/Th\u00e9oden.png', png(91)); home('Desktop/My Story/notes.txt', 'no'); home('Desktop/My Story/broken.png', 'no'); home('Downloads/chart.png', png(92));
  assert.match(await good('add_picture', { from: 'chart.png', name: 'Island Chart', use: 'map' }), /Worldkeep\/Maps\/Island Chart\.png/); assert.deepEqual(readFileSync(join(V, 'Worldkeep/Maps/Island Chart.png')), png(92));
  assert.match(await good('add_picture', { from: 'chart', name: 'Island Chart', use: 'map' }), /there already/); await good('undo'); assert.ok(!existsSync(join(V, 'Worldkeep/Maps/Island Chart.png')));
  const l = await good('add_picture', { from: 'my story', use: 'picture' }); assert.match(l, /^2 pictures/); assert.match(l, /Worldkeep\/Pictures\/Théoden\.png/); assert.match(await good('find_notes', { kind: 'picture', words: 'theoden' }), /Théoden/); assert.match(await good('add_picture', { from: 'My Story/The Old Map', use: 'map' }), /there already/); assert.match(await good('add_picture', { from: 'chart.png', name: 'Théoden', use: 'picture' }), /Théoden 2\.png/);
  await bad('add_picture', { from: 'nowhere', use: 'map' }, /Ask the person/); await bad('add_picture', { from: join(T, 'home/Desktop/My Story/notes.txt'), use: 'picture' }, /isn’t a PNG/); await bad('add_picture', { from: 'chart.png' , use: 'x' }, /map or picture/); await good('undo'); await good('undo'); assert.ok(!existsSync(join(V, 'Worldkeep/Pictures/Théoden.png')));
});
test('another world can be added, and a moon of its own', { skip: noTool }, async () => {
  assert.match(await good('add_place', { name: 'Second Earth', type: 'world', orbits: 'Ardra', distance: 90000, width: 9000 }), /sky of Ardra/); const at = async (n: string) => get((await good('find_notes', { words: n, kind: 'place' })).match(/\((.*?\.md)\)/)![1]!);
  const w = await at('second earth'); assert.match(w, /type: world/); assert.match(w, /orbits: "\[\[Ardra\]\]"/); assert.match(w, /distance: 90000/); assert.match(w, /map width: 9000/); assert.match(w, /map shape: globe/);
  await good('add_place', { name: 'Pip', type: 'moon', orbits: 'Second Earth', size: 90, distance: 20000 }); assert.match(await at('pip'), /orbits: "\[\[Second Earth\]\]"/); await bad('add_place', { name: 'Y', type: 'moon', orbits: 'Oakford' }, /isn’t a world/); await bad('add_place', { name: 'Y', type: 'town', orbits: 'Ardra' }, /Only a moon or a world/); assert.match(await good('look_at_map'), /Oakford|pins/); await good('undo'); await good('undo');
});
