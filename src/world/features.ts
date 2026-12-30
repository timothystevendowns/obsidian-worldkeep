// The main things Worldkeep does, each of which can be turned off. What is off is neither shown nor asked for.
export const FEATURES = {
  world: { name: 'World', settings: 'World settings', says: 'A globe or flat map with your places on it. Without it, nothing asks for a place.' },
  timeline: { name: 'Calendars', settings: 'Calendar settings', says: 'Your own calendars and their timeline, and Days and Events, with all that happened on them. Without it, nothing asks for a day, such as when someone was born or died.' },
  characters: { name: 'Characters', settings: 'Character settings', says: 'Everyone in your world, with their portraits, tokens and character sheets.' },
  factions: { name: 'Factions', settings: 'Faction settings', says: 'Armies, guilds, houses, religions and their gods, and cultures, with your own types and what is part of what.' },
  items: { name: 'Items', settings: 'Item settings', says: 'Swords, ships and other things worth a note, with who carries them.' },
  lore: { name: 'Lore', settings: 'Lore settings', says: 'Histories, myths, magic and customs.' },
  sessions: { name: 'Campaigns and sessions', settings: 'Campaign settings', says: 'Campaigns, what you played, who was there and the XP they earned. Without it, nothing asks for campaigns or players.' },
  statistics: { name: 'Statistics', settings: 'Campaign settings', says: 'Graphs of your sessions.', needs: 'sessions' },
  beasts: { name: 'Beasts and goals', settings: 'Beast settings', says: 'Stat blocks, tokens and goals. Without it, characters have no stat blocks.' },
  places: { name: 'Places', settings: 'Place settings', says: 'Every place in your world and what lies in what, with your own types of places, and shops, taverns, farms and temples rolled from lists.', needs: 'world' },
} as const satisfies Record<string, { name: string; settings: string; says: string; needs?: string }>;
export type Feature = keyof typeof FEATURES;
export type On = Record<Feature, boolean>;
export const ALL_FEATURES = Object.keys(FEATURES) as Feature[];
export const needs = (f: Feature): Feature | undefined => (FEATURES[f] as { needs?: Feature }).needs;
/** Everything is on until it is turned off, and off if what it is made from is off. */
export function turned(saved: Partial<On> = {}): On { const on = (f: Feature): boolean => saved[f] !== false && (!needs(f) || on(needs(f)!)); return Object.fromEntries(ALL_FEATURES.map(f => [f, on(f)])) as On; }
