// Shops, taverns, farms and temples: rolling them from the lists, and reading and writing their notes.
import magicItems from '../shared/magic.json';
import goods from '../shared/mundane.json';
import { order } from './index';
import { NoteDoc, cell, cells, quote, unquote } from './note';
import { CLUES, FARMS, NAMES, SHOPS, ShopKind, TAVERNS, TEMPLES } from './tables';

export type Trade = 'shop' | 'tavern' | 'farm' | 'temple';
export const TRADES: Trade[] = ['shop', 'tavern', 'farm', 'temple'];
/** The trade that a note's `type` says. */
export const tradeOf = (type?: string): Trade | undefined => ({ shop: 'shop', tavern: 'tavern', inn: 'tavern', farm: 'farm', temple: 'temple', shrine: 'temple' } as const)[(type ?? '').toLowerCase() as 'shop'];

/** Something with a price, in gold pieces. `sort` is Food or Drink, how rare a magic item is, or what goods are. `number` is how many there are. */
export interface Row { name: string; sort: string; number: number; price: number; note: string }
export interface Person { name: string; role: string; about: string }
/** A place, with what its note says. `style` is the kind of shop, Tavern or Inn, what a farm raises or how big a temple is. What a trade doesn't have is empty. */
export interface Made {
  trade: Trade; name: string; style: string; size: string; quality: string; religion: string; town: string; tech: string; magical: string; prices: string;
  lead: string; about: string; blurb: string; intro: string; markup: number; stock: Row[]; magic: Row[]; rooms: Row[]; people: Person[]; patrons: Person[]; tonight: string; features: string[]; troubles: string[];
}
/** How much of each thing to roll. */
export interface Counts { stock: number; magic: number; foods: number; drinks: number; patrons: number; rows: number; troubles: number }

export const TOWNS = ['Hamlet', 'Village', 'Town', 'City', 'Metropolis'], TECH = ['Primitive', 'Medieval', 'Renaissance'], MAGIC = ['None', 'Scarce', 'Typical', 'Abundant'], PRICES = ['Bargain', 'Fair', 'Pricey', 'Extortionate'];
export const QUALITY = ['Squalid', 'Poor', 'Modest', 'Comfortable', 'Wealthy', 'Aristocratic'], RARITY = ['Common', 'Uncommon', 'Rare', 'Very Rare', 'Legendary'];
export const FARM_STYLES = ['Mixed', 'Grain', 'Livestock', 'Dairy', 'Orchard', 'Vineyard'], FARM_SIZES = ['Smallholding', 'Farm', 'Estate'], TEMPLE_SIZES = ['Shrine', 'Temple', 'Great Temple'];
export const TECH_HINTS = ['No plate, crossbows or glasswork', 'Standard D&D gear, no firearms', 'Adds muskets, pistols and gunsmiths'], TEMPLE_HINTS = ['A small wayside shrine with one keeper', 'A town temple with a few priests', 'A great temple with many clergy'];
/** What a meal costs at each quality, by the 2024 rules' lifestyles. */
export const MEAL = [0.03, 0.06, 0.3, 0.5, 0.8, 2];
/** The highest spell each size of temple casts for hire. */
export const SPELLS = [1, 3, 5];
/** What each trade calls its parts. Troubles are a tavern's rumours. */
export const LABELS: Record<Trade, { name: string; lead: string; key: string; people: string; stock: string; item: string; price: string; features: string; troubles: string; list: string }> = {
  shop: { name: 'Shop', lead: 'Shopkeeper', key: 'owner', people: '', stock: 'Stock', item: 'Item', price: 'Price', features: '', troubles: '', list: 'Shops' },
  tavern: { name: 'Tavern', lead: 'Innkeeper', key: 'innkeeper', people: 'Staff', stock: 'Menu', item: 'Item', price: 'Price', features: '', troubles: 'Rumours', list: 'Taverns and Inns' },
  farm: { name: 'Farm', lead: 'Farmer', key: 'farmer', people: 'Household', stock: 'For Sale', item: 'Item', price: 'Price', features: 'On the Farm', troubles: 'Troubles', list: 'Farms' },
  temple: { name: 'Temple', lead: 'Priest', key: 'priest', people: 'Clergy', stock: 'Services', item: 'Service', price: 'Cost', features: 'Rites and Customs', troubles: 'Troubles', list: 'Temples and Shrines' },
};
export const shopKind = (label: string): ShopKind => SHOPS.find(s => s.label === label) ?? SHOPS[0]!;
const at = (list: string[], v: string): number => Math.max(0, list.indexOf(v));

// Prices

/** As a shopkeeper rounds: to coppers under a silver, silvers under a gold, half golds under twenty, and whole golds above. */
export const roundPrice = (gp: number): number => gp < 0.1 ? Math.max(0.01, Math.round(gp * 100) / 100) : gp < 1 ? Math.round(gp * 10) / 10 : gp < 20 ? Math.round(gp * 2) / 2 : Math.round(gp);
/** To two figures, for magic items: 4,300 gp and not 4,317 gp. */
export const niceRound = (gp: number): number => { if (gp < 100) return Math.round(gp); const m = 10 ** (Math.floor(Math.log10(gp)) - 1); return Math.round(gp / m) * m; };
export function money(gp: number): string {
  const cp = Math.round(gp * 100), g = Math.trunc(cp / 100), s = Math.trunc(cp % 100 / 10), c = cp % 10; return [g && `${g.toLocaleString('en')} gp`, s && `${s} sp`, c && `${c} cp`].filter(Boolean).join(' ') || '0 cp';
}
/** Reads a price. Thousands may be set apart by a comma, or by a space as the Mac app did. */
export const priceOf = (s: string): number => [...s.replace(/(\d)[ \u00a0\u202f](?=\d{3}(?!\d))/g, '$1').replace(/,/g, '').matchAll(/(\d+(?:\.\d+)?)\s*(gp|sp|cp|pp)/g)].reduce((n, m) => n + (m[2] === 'pp' ? +m[1]! * 10 : m[2] === 'sp' ? +m[1]! / 10 : m[2] === 'cp' ? +m[1]! / 100 : +m[1]!), 0);

// Rolling

const between = (a: number, b: number): number => a + Math.random() * (b - a), whole = (a: number, b: number): number => a + Math.floor(Math.random() * (b - a + 1));
const pick = <T>(l: readonly T[]): T => l[Math.floor(Math.random() * l.length)]!;
const some = <T>(l: readonly T[], n = l.length): T[] => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = whole(0, i); [a[i], a[j]] = [a[j]!, a[i]!]; } return a.slice(0, n); };
const person = (): string => `${pick(NAMES.first)} ${pick(NAMES.last)}`;
const row = (name: string, sort: string, price: number, note = '', number = 1): Row => ({ name, sort, number, price, note });

export const COUNTS: Counts = { stock: 12, magic: 1, foods: 5, drinks: 5, patrons: 3, rows: 6, troubles: 3 };
/** How many magic items a shop has unless told otherwise. */
export const magicCount = (m: Made): number => ([[0, 0], [1, 2], [2, 4], [3, 7]] as const)[at(MAGIC, m.magical)]![shopKind(m.style).magical ? 1 : 0];
/** A place of a trade with nothing rolled yet, as the size of its town suggests. */
export function blank(trade: Trade, town = 'Town'): Made {
  const big = at(TOWNS, town) > 2, style = { shop: SHOPS[0]!.label, tavern: 'Tavern', farm: 'Mixed', temple: big ? 'Temple' : 'Shrine' }[trade];
  return { trade, name: '', style, size: trade === 'temple' ? style : 'Farm', quality: town === 'Hamlet' ? 'Poor' : big ? 'Comfortable' : 'Modest', religion: '', town, tech: 'Medieval', magical: 'Scarce', prices: 'Fair', lead: '', about: '', blurb: '', intro: '', markup: 1, stock: [], magic: [], rooms: [], people: [], patrons: [], tonight: '', features: [], troubles: [] };
}

/** The everyday goods and the magic items that fit a shop. */
export function fitting(m: Made): { goods: typeof goods; magic: typeof magicItems } {
  const k = shopKind(m.style), town = at(TOWNS, m.town), tech = at(TECH, m.tech), dearest = [60, 250, 2000, 15000, 40000][town]!, rarest = [1, 1, 2, 3, 4][town]!;
  return { goods: goods.filter(g => (g.shops as string[]).includes(k.id) && g.tech <= tech && g.cost <= dearest), magic: magicItems.filter(i => k.sorts.includes(i.category) && (!k.words.length || k.words.some(w => i.name.includes(w))) && i.rarity <= rarest && (tech === 2 || !/Musket|Pistol/.test(i.name))) };
}
function ware(g: typeof goods[number], m: Made): Row {
  const vehicle = ['Mount', 'Land Vehicle', 'Waterborne Vehicle'].includes(g.category), [a, b] = vehicle ? (g.cost > 1000 ? [1, 1] : [1, 3]) : g.cost < 1 ? [6, 20] : g.cost < 10 ? [2, 8] : g.cost < 100 ? [1, 4] : [1, 2];
  return row(g.name, g.category, roundPrice(g.cost * m.markup * between(0.95, 1.05)), g.detail, Math.max(1, Math.round(whole(a!, b!) * [0.5, 0.75, 1, 1.4, 1.8][at(TOWNS, m.town)]!)));
}
function treasure(m: Made, pool: typeof magicItems): typeof magicItems[number] | undefined {
  if (!pool.length) return undefined; const weights = [[50, 40, 10, 0, 0], [50, 40, 10, 0, 0], [30, 40, 22, 7, 1], [15, 32, 32, 16, 5]][at(MAGIC, m.magical)]!, there = weights.map((w, r) => ({ w, r })).filter(x => x.w && pool.some(i => i.rarity === x.r)); let r = Math.min(...pool.map(i => i.rarity));
  if (there.length) { let n = Math.random() * there.reduce((s, x) => s + x.w, 0); r = (there.find(x => (n -= x.w) < 0) ?? there[0]!).r; }
  // A family is chosen first, so a dozen kinds of +1 sword don't crowd out everything else.
  const all = pool.filter(i => i.rarity === r), family = pick([...new Set(all.map(i => i.family))]); return pick(all.filter(i => i.family === family));
}
function treasured(i: typeof magicItems[number], m: Made): Row {
  const used = i.category === 'potion' || i.category === 'scroll' || i.name.startsWith('Oil of') || i.family.includes('Ammunition') || i.family === 'Feather Token';
  return row(i.name, RARITY[i.rarity]!, niceRound([100, 400, 4000, 40000, 200000][i.rarity]! * (used ? 0.5 : 1) * m.markup * between(0.8, 1.2)), (i.attunement ? `Requires attunement${i.attunementDetail ? ' ' + i.attunementDetail : ''}. ` : '') + i.desc);
}
export function treasures(m: Made, n: number, but: Row[] = []): Row[] {
  let pool = fitting(m).magic.filter(i => !but.some(b => b.name === i.name)); const out: Row[] = [];
  while (out.length < n) { const i = treasure(m, pool); if (!i) break; pool = pool.filter(p => p.family !== i.family); out.push(treasured(i, m)); }
  return out.sort((a, b) => RARITY.indexOf(a.sort) - RARITY.indexOf(b.sort) || order(a.name, b.name));
}
export const wares = (m: Made, n: number, but: Row[] = []): Row[] => some(fitting(m).goods.filter(g => !but.some(b => b.name === g.name)), n).map(g => ware(g, m)).sort((a, b) => order(a.sort, b.sort) || order(a.name, b.name));

function food(m: Made, foods: number, drinks: number, but: Row[] = []): Row[] {
  const q = at(QUALITY, m.quality), left = (n: string) => !but.some(b => b.name === n);
  return [...some(TAVERNS.foodsByTier[q < 2 ? 0 : q < 4 ? 1 : 2]!.filter(left), foods).map(n => row(n, 'Food', roundPrice(MEAL[q]! * between(0.7, 1.4)))),
    ...some((TAVERNS.drinks as [string, number, number, number][]).filter(([n, , low, high]) => q >= low && q <= high && left(n)), drinks).map(([n, p]) => row(n, 'Drink', roundPrice(p * [0.5, 0.75, 1, 1.5, 3, 6][q]! * between(0.85, 1.15))))];
}
function rooms(m: Made): Row[] {
  if (m.style !== 'Inn') return []; const q = at(QUALITY, m.quality);
  return [...(TAVERNS.roomTypes as [string, number, number][]).filter(([, , t]) => t <= q && t >= q - 2).map(([n, p]) => row(n, '', roundPrice(p * between(0.9, 1.1)), '', whole(0, 4))), row('Stabling, per horse', '', 0.5, '', whole(1, 6))];
}
type Produce = Record<string, [string, number, string][]>;
const raised = (m: Made): string[] => m.style === 'Mixed' ? ['grain', 'livestock', 'dairy', 'orchard'] : [m.style.toLowerCase()];
/** Rolls what is sold: the stock, menu and rooms, produce or services. */
export function rollGoods(m: Made, c: Counts): void {
  if (m.trade === 'shop') { const [a, b] = [[0.75, 0.92], [0.95, 1.1], [1.15, 1.35], [1.5, 2]][at(PRICES, m.prices)]!; m.markup = between(a!, b!); m.stock = wares(m, c.stock); m.magic = m.magical === 'None' ? [] : treasures(m, c.magic); }
  else if (m.trade === 'tavern') { m.stock = food(m, c.foods, c.drinks); m.rooms = rooms(m); }
  else if (m.trade === 'farm') m.stock = some(raised(m).flatMap(r => (FARMS.produce as unknown as Produce)[r] ?? []), c.rows).map(([n, p, note]) => row(n, '', roundPrice(p * between(0.9, 1.1)), note));
  else {
    const top = SPELLS[at(TEMPLE_SIZES, m.style)]!, cost = [30, 50, 200, 300, 2000, 3000];
    m.stock = [...some((TEMPLES.services as [string, number, number, string][]).filter(s => s[1] <= top), Math.max(c.rows - 2, 1)).sort((a, b) => a[1] - b[1] || order(a[0], b[0])).map(([n, l, extra, note]) => row(`${n} (${l ? `level ${l}` : 'cantrip'})`, '', cost[l]! + extra, note)),
      ...some(TEMPLES.mundaneServices as [string, number, string][], 2).map(([n, p, note]) => row(n, '', p, note))];
  }
}
/** What can be rolled apart from the goods. */
export type Part = 'lead' | 'blurb' | 'people' | 'patrons' | 'tonight' | 'features' | 'troubles';
const people = (roles: string[], looks: string[]): Person[] => roles.map(role => ({ name: person(), role, about: pick(looks) }));
export function roll(part: Part, m: Made, c: Counts): void {
  const t = m.trade, size = at(t === 'farm' ? FARM_SIZES : TEMPLE_SIZES, t === 'farm' ? m.size : m.style);
  if (part === 'lead') { m.lead = person(); m.about = pick({ shop: NAMES.traits, tavern: TAVERNS.keeperTraits, farm: FARMS.farmerTraits, temple: TEMPLES.priestTraits }[t]); }
  else if (part === 'blurb') m.blurb = t === 'shop' ? `${pick(NAMES.interiors)}, and the smell of ${pick(NAMES.smells)}. A hand-lettered sign promises fair prices; the owner's expression suggests otherwise.`
    : t === 'tavern' ? `${pick(TAVERNS.interiors)}. ${pick(['A dog snores by the hearth', 'Someone is singing off-key in the corner', 'Dice rattle at a back table', 'A kettle whistles in the kitchen', 'Laughter breaks out at the bar', 'Rain drums on the shutters'])}.` : pick(t === 'farm' ? FARMS.farmBlurbs : TEMPLES.templeBlurbs);
  else if (part === 'people') {
    const inn = m.style === 'Inn', first = ['Cook', 'Barkeep'];
    m.people = t === 'tavern' ? people([...first, ...some(TAVERNS.staffRoles.filter(r => !first.includes(r) && (inn || !['Stable hand', 'Chambermaid'].includes(r))))].slice(0, Math.max(m.people.length, inn ? 3 : 2)), TAVERNS.looks)
      : t === 'farm' ? people(some(FARMS.farmRoles, [2, 3, 5][size]), FARMS.farmLooks) : t === 'temple' ? people(some(TEMPLES.clergyRoles, [1, 3, 5][size]), TEMPLES.clergyLooks) : [];
  }
  else if (part === 'patrons') m.patrons = t === 'tavern' ? some(TAVERNS.patronTypes, c.patrons).map(about => ({ name: person(), role: '', about })) : [];
  else if (part === 'tonight') m.tonight = t === 'tavern' ? pick(TAVERNS.entertainment) : '';
  else if (part === 'features') m.features = t === 'farm' ? [...some(raised(m).flatMap(r => (FARMS.farmFeatures as Record<string, string[]>)[r] ?? []), 2), ...some(FARMS.farmCommon, 2)] : t === 'temple' ? some(TEMPLES.rites, 3) : [];
  else m.troubles = t === 'shop' ? [] : some({ tavern: TAVERNS.rumours, farm: FARMS.farmTroubles, temple: TEMPLES.templeTroubles }[t], c.troubles);
}
/** "The Church of Serah" is Serah in a temple's name, and "Thovrum, The Alefather" is Thovrum. */
export function godOf(name: string): string {
  const n = name.split(', ')[0]!, p = n.match(/^The (?:Church of the |Church of |(Pantheon) of )(.*)$/); if (p) return p[1] ? `the ${p[2]}` : p[2]!;
  return / Sect$/.test(n) ? n.slice(0, -5).replace(/^The /, '') : n.replace(/^The /, 'the ');
}
export function rollName(m: Made): string {
  if (m.trade === 'shop') {
    const id = shopKind(m.style).id, nouns = NAMES.nouns as Record<string, string[]>, noun = pick(nouns[id]!), suffix = pick((NAMES.suffixes as Record<string, string[]>)[id]!), who = m.lead.split(' ');
    return [`The ${pick(NAMES.adjectives)} ${noun}`, `${who[0]}'s ${suffix}`, `${who[who.length - 1]} & Daughters ${suffix}`, `The ${noun} and ${pick(Object.values(nouns).flat())}`, `${pick(NAMES.adjectives)} ${noun} ${suffix}`][whole(0, 4)]!;
  }
  if (m.trade === 'tavern') { const [n, o] = some(TAVERNS.nouns, 2), a = pick(TAVERNS.adjectives), i = whole(0, 3); return m.style === 'Inn' && !i ? `The ${n}'s Rest` : m.style === 'Inn' && i === 1 ? `The ${a} ${n} Inn` : i === 2 ? `The ${n} and ${o}` : `The ${a} ${n}`; }
  if (m.trade === 'farm') return pick(FARMS.farmNames).replace('{last}', pick(NAMES.last)).replace('{adj}', pick(FARMS.farmAdj)).replace('{noun}', pick(FARMS.farmNoun));
  const god = m.religion ? godOf(m.religion) : 'the Dawn'; return pick([`${m.style} of ${god}`, `The ${pick(['Dawn', 'Silver', 'Quiet', 'Golden', 'Eternal', 'High'])} ${pick(['Hall', 'Sanctum', 'Chapel', 'House'])} of ${god}`]);
}
/** Rolls all of a place but its name, if it has one. */
export function rollAll(m: Made, c: Counts, name = !m.name): void { m.people = []; rollGoods(m, c); for (const p of ['lead', 'blurb', 'people', 'patrons', 'tonight', 'features', 'troubles'] as const) roll(p, m, c); if (name) m.name = rollName(m); }
/** Another thing in place of one that is sold, or nothing if there is no other. */
export function swap(list: 'stock' | 'magic', r: Row, m: Made): Row | undefined {
  return m.trade === 'shop' ? (list === 'magic' ? treasures(m, 1, m.magic) : wares(m, 1, m.stock))[0] : m.trade === 'tavern' ? food(m, r.sort === 'Drink' ? 0 : 1, r.sort === 'Drink' ? 1 : 0, m.stock)[0] : undefined;
}

// Notes

const sentence = (s: string): string => { const t = s.trim(); return !t || /[.!?]$/.test(t) ? t : t + '.'; };
const folk = (l: Person[]): string => l.map(p => `- **${p.name}**${p.role ? ` (${p.role})` : ''} — ${p.about.replace(/\s*\n\s*/g, ' ')}\n`).join(''), bullets = (l: string[]): string => l.map(s => s.trim().replace(/\s*\n\s*/g, ' ')).filter(Boolean).map(s => `- ${s}\n`).join('');
const table = (heads: string[], rows: string[][]): string => `| ${heads.join(' | ')} |\n|${'---|'.repeat(heads.length)}\n${rows.map(r => `| ${r.join(' | ')} |\n`).join('')}`;
/** Each section of a place's note as it is written. An empty one is left out. */
export function sections(m: Made): [string, string][] {
  const l = LABELS[m.trade], b = m.blurb.trim(), say = (note: string, t: string) => m.stock.length ? `*${note}*\n\n${t}` : '';
  const top: [string, string][] = [['Flavour', b ? (/\n|^\*/.test(b) ? b : `*${b}*`) + '\n' : ''], [l.lead, m.lead ? `**${m.lead}** is ${sentence(m.about)}\n` : m.about.trim() ? m.about.trim() + '\n' : '']];
  if (m.trade === 'shop') {
    const p = Math.round((m.markup - 1) * 100), note = !p ? 'Standard prices' : `Prices about ${Math.abs(p)}% ${p > 0 ? 'above' : 'below'} standard`, rows = (l: Row[], second: (r: Row) => string) => l.map(r => [cell(r.name), second(r), money(r.price), cell(r.note)]);
    return [...top, ['Stock', say(`${note} (2024 rules).`, table(['Item', 'Qty', 'Price', 'Notes'], rows(m.stock, r => String(r.number))) + '\n')], ['Magic Items', m.magic.length ? table(['Item', 'Rarity', 'Price', 'Notes'], rows(m.magic, r => r.sort)) + '\n' : '']];
  }
  if (m.trade === 'tavern') return [...top, ['Staff', folk(m.people)], ['Menu', say(`${m.quality} prices (2024 rules).`, table(['Item', 'Type', 'Price', 'Notes'], m.stock.map(r => [cell(r.name), r.sort, money(r.price), cell(r.note)])))],
    ['Rooms', m.rooms.length ? table(['Room', 'Price per night', 'Free tonight'], m.rooms.map(r => [cell(r.name), money(r.price), String(r.number)])) : ''], ['Tonight', m.tonight.trim() ? m.tonight.trim() + '\n' : ''], ['Patrons', folk(m.patrons)], ['Rumours', bullets(m.troubles)]];
  return [...top, [l.people, folk(m.people)], [l.stock, say(m.trade === 'temple' ? 'Spellcasting prices from the 2024 rules, including costly components.' : 'Prices from the 2024 rules where they list them.', table([l.item, l.price, 'Notes'], m.stock.map(r => [cell(r.name), money(r.price), cell(r.note)])))], [l.features, bullets(m.features)], ['Troubles', bullets(m.troubles)]];
}

const rowsOf = (body?: string): string[][] => (body ?? '').split('\n').filter(l => l.startsWith('|')).map(cells).filter(c => !c.every(x => /^[-: ]*$/.test(x))).slice(1).filter(c => c[0]);
const folkOf = (body?: string): Person[] => (body ?? '').split('\n').flatMap(l => { const p = l.match(/^- \*\*(.+?)\*\*(?: \((.+?)\))?\s*[—–-]\s*(.*)$/); return p ? [{ name: p[1]!, role: p[2] ?? '', about: p[3]! }] : []; }), bulletsOf = (body?: string): string[] => (body ?? '').split('\n').filter(l => l.startsWith('- ')).map(l => l.slice(2));
const unlinked = (s?: string): string => unquote(s ?? '').replace(/\[\[|\]\]/g, '');
/** A place as its note tells it. */
export function read(name: string, text: string, trade: Trade): Made {
  const d = new NoteDoc(text), l = LABELS[trade], m = blank(trade, known(TOWNS, d.value('settlement')) ?? 'Town'), v = (k: string) => { const s = d.value(k); return s ? unquote(s) : undefined; }; m.name = name; m.intro = d.preamble.trim();
  let b = (d.section('Flavour') ?? d.section('Flavor') ?? '').trim(); if (/^\*[^*\n]+\*$/.test(b)) b = b.slice(1, -1); m.blurb = b;
  m.lead = v(l.key) ?? ''; const lead = d.section(l.lead)?.trim() ?? '', said = lead.match(/^\*\*(.+?)\*\*\s+is\s+([\s\S]*)$/); m.about = said ? said[2]! : lead; if (said) m.lead ||= said[1]!;
  m.people = l.people ? folkOf(d.section(l.people)) : []; m.troubles = l.troubles ? bulletsOf(d.section(l.troubles)) : []; m.features = l.features ? bulletsOf(d.section(l.features)) : [];
  const stock = rowsOf(d.section(l.stock));
  if (trade === 'shop') {
    m.style = known(SHOPS.map(s => s.label), v('shop_type')) ?? guess(`${d.preamble} ${name}`) ?? m.style; m.tech = known(TECH, v('tech')) ?? m.tech; m.magical = known(MAGIC, v('magic')) ?? m.magical; m.prices = known(PRICES, v('prices')) ?? m.prices;
    const p = d.section('Stock')?.match(/about (\d+)% (above|below)/); if (p) m.markup = 1 + (p[2] === 'above' ? 1 : -1) * +p[1]! / 100;
    m.stock = stock.filter(c => c.length > 2).map(c => row(c[0]!, goods.find(g => g.name === c[0])?.category ?? '', priceOf(c[2]!), c[3] ?? '', /^\d+$/.test(c[1]!) ? +c[1]! : 1)); m.magic = rowsOf(d.section('Magic Items')).filter(c => c.length > 2).map(c => row(c[0]!, c[1]!, priceOf(c[2]!), c[3] ?? ''));
  } else if (trade === 'tavern') {
    m.style = known(['Tavern', 'Inn'], v('tavern_kind')) ?? (d.value('type') === 'inn' || name.includes('Inn') ? 'Inn' : 'Tavern'); m.quality = known(QUALITY, v('quality')) ?? 'Modest'; m.tonight = d.section('Tonight')?.trim() ?? ''; m.patrons = folkOf(d.section('Patrons'));
    m.stock = stock.filter(c => c.length > 2).map(c => row(c[0]!, c[1]!, priceOf(c[2]!), c[3] ?? '')); m.rooms = rowsOf(d.section('Rooms')).filter(c => c.length > 2).map(c => row(c[0]!, '', priceOf(c[1]!), '', +c[2]! || 0));
  } else {
    m.stock = stock.filter(c => c.length > 1).map(c => row(c[0]!, '', priceOf(c[1]!), c[2] ?? '')); m.style = v(trade === 'farm' ? 'farm_type' : 'temple_size') || (trade === 'farm' ? 'Mixed' : 'Temple'); m.size = trade === 'farm' ? v('farm_size') || 'Farm' : m.style; m.religion = trade === 'temple' ? unlinked(d.value('religion')) : '';
  }
  return m;
}
const known = (list: string[], v?: string): string | undefined => list.find(x => x === v);
export const guess = (text: string): string | undefined => { const t = text.toLowerCase(), c = CLUES.find(([, words]) => words.some(w => t.includes(w))); return c && SHOPS.find(s => s.id === c[0])!.label; };

const an = (s: string): string => (/^[aeiou]/.test(s) ? 'an ' : 'a ') + s;
/** What a place is, in a few words. */
export const what = (m: Made): string => m.trade === 'shop' ? shopKind(m.style).trade.replace(/^an? /, '') : m.trade === 'tavern' ? `${['squalid', 'rough', 'modest', 'comfortable', 'well-to-do', 'lavish'][at(QUALITY, m.quality)]} ${m.style.toLowerCase()}` : m.trade === 'farm' ? (m.style === 'Mixed' ? '' : m.style.toLowerCase() + ' ') + m.size.toLowerCase() : m.style.toLowerCase();
/** Writes a place into its note, or a new one. Only the sections that aren't as they were are written, so the rest stays as the note has it. `today` is only for a new one. */
export function written(m: Made, place: string, today: string, text?: string): string {
  const d = new NoteDoc(text), old = text == null ? undefined : new Map(sections(read(m.name, text, m.trade))), l = LABELS[m.trade], set = (k: string, v: string) => d.set(k, v);
  set('type', m.trade); for (const k of ['start', 'end']) if (d.value(k) == null) d.front.push({ key: k, line: k + ':' });
  if (m.trade === 'shop') set('shop_type', m.style); else if (m.trade === 'tavern') { set('tavern_kind', m.style); set('quality', m.quality); } else if (m.trade === 'farm') { set('farm_type', m.style); set('farm_size', m.size); } else { set('temple_size', m.style); if (m.religion) set('religion', quote(`[[${m.religion}]]`)); }
  if (d.value('location') == null) set('location', quote(`[[${place}]]`)); if (m.lead) set(l.key, quote(m.lead)); set('settlement', m.town);
  if (m.trade === 'shop') { set('tech', m.tech); set('magic', m.magical); set('prices', m.prices); } if (d.value('created') == null) set('created', today);
  if (!d.preamble.trim()) d.preamble = `${m.name} is ${m.trade === 'shop' ? shopKind(m.style).trade : an(what(m))}${m.trade === 'temple' && m.religion ? ` of [[${m.religion}]]` : ''} ${m.trade === 'farm' ? 'near' : 'in'} [[${place}]]${m.lead ? { shop: `, run by ${m.lead}`, tavern: `, run by ${m.lead}`, farm: `, worked by ${m.lead} and family`, temple: `, led by ${m.lead}` }[m.trade] : ''}.`;
  const all = sections(m), flavour = d.section('Flavour') == null && d.section('Flavor') != null ? 'Flavor' : 'Flavour';
  all.forEach(([name, body], i) => {
    if (old?.get(name) === body) return; const h = name === 'Flavour' ? flavour : name; if (!body) { d.removeSection(h); return; }
    if (d.section(h) == null && name === 'Flavour') { d.sections.unshift({ heading: h, body }); return; }
    const before = [...all.slice(0, i).map(s => s[0].toLowerCase()), 'flavor']; d.setSection(h, body, d.sections.filter(s => before.includes(s.heading.toLowerCase())).pop()?.heading);
  });
  return d.text;
}
