// What can stand inside a pin, each drawn on a square of 24 by 24 and filled in. The map draws the first eight itself.
export const ICONS: Record<string, { name: string; path: string }> = {
  city: { name: 'Crown', path: 'M2 6.5l5 4.5 5-8 5 8 5-4.5-2 11H4zM4 19h16v2.5H4z' },
  town: { name: 'House', path: 'M5.5 19v-8.5L12 5l6.5 5.5V19H14v-4.5h-4V19z' },
  fort: { name: 'Castle', path: 'M2 21V10h1.6v1.6h1.5V10h1.6v3H8V4h1.9v2h1.2V4h1.8v2h1.2V4H16v9h1.3v-3h1.6v1.6h1.5V10H22v11h-7.5v-3.5a2.5 2.5 0 0 0-5 0V21z' },
  temple: { name: 'Temple', path: 'M12 2.500 22 8v2.500H2V8zM4 11.500h3V18H4zM10.500 11.500h3V18h-3zM17 11.500h3V18h-3zM2 19h20v2.500H2z' },
  tower: { name: 'Tower', path: 'M12 .5 13.600 4.400 17.500 6 13.600 7.600 12 11.500 10.400 7.600 6.500 6 10.400 4.400zM6.500 12.500h11V15h-1.300l1.300 8H14v-3a2 2 0 0 0-4 0v3H6.500l1.300-8H6.500z' },
  circle: { name: 'Stone circle', path: 'M9 4.400a3 3 0 1 0 6 0 3 3 0 1 0-6 0zM16.228 9.651a3 3 0 1 0 6 0 3 3 0 1 0-6 0zM13.467 18.149a3 3 0 1 0 6 0 3 3 0 1 0-6 0zM4.533 18.149a3 3 0 1 0 6 0 3 3 0 1 0-6 0zM1.772 9.651a3 3 0 1 0 6 0 3 3 0 1 0-6 0z' },
  forge: { name: 'Gear', path: 'M9.89 4.39 10.21 1.55 13.79 1.55 14.11 4.39 15.89 5.13 18.12 3.34 20.66 5.88 18.87 8.11 19.61 9.89 22.45 10.21 22.45 13.79 19.61 14.11 18.87 15.89 20.66 18.12 18.12 20.66 15.89 18.87 14.11 19.61 13.79 22.45 10.21 22.45 9.89 19.61 8.11 18.87 5.88 20.66 3.34 18.12 5.13 15.89 4.39 14.11 1.55 13.79 1.55 10.21 4.39 9.89 5.13 8.11 3.34 5.88 5.88 3.34 8.11 5.13zM12 8.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 1 0 0-7.2z' },
  event: { name: 'Dot', path: 'M12 5.500a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13z' },
  shop: { name: 'Shop', path: 'M3 3h18l1.500 6a3 3 0 0 1-2.500 2.500V21h-6v-6h-4v6H4v-9.500A3 3 0 0 1 1.500 9z' },
  tavern: { name: 'Mug', path: 'M4 5h12v3h2.500A3.500 3.500 0 0 1 22 11.500v3A3.500 3.500 0 0 1 18.500 18H16v3H4zM16 10.500v5h2.500a1 1 0 0 0 1-1v-3a1 1 0 0 0-1-1z' },
  farm: { name: 'Barn', path: 'M12 2 21 7.500V21h-5.500v-7h-7v7H3V7.500z' },
  tree: { name: 'Tree', path: 'M12 1.500 19 10h-3l4.500 7H13.500v5h-3v-5H3.500L8 10H5z' },
  mountain: { name: 'Mountain', path: 'M1.500 20.500 9 5l4.200 8L15.500 9.500l7 11z' },
  cave: { name: 'Cave', path: 'M2 21C2 10 6 4 12 4s10 6 10 17h-5.500c0-6-1.500-9-4.500-9s-4.500 3-4.500 9z' },
  harbour: { name: 'Anchor', path: 'M12 1.500a3 3 0 0 1 1.500 5.600V9H17v2.800h-3.500v7c2.500-.5 4.300-2.200 4.900-4.600L16.500 15l3.300-4.500 2.700 5-1.600-.5c-1 4.300-4.500 7-8.900 7s-7.900-2.700-8.900-7l-1.600.5 2.700-5L7.500 15l-1.900-.8c.6 2.400 2.400 4.100 4.900 4.600v-7H7V9h3.500V7.100A3 3 0 0 1 12 1.500z' },
  ruin: { name: 'Ruin', path: 'M3 20h18v2H3zM5 19V6l3-2v15zM10.500 19v-8l3 2v6zM16 19V3h3v16z' },
  skull: { name: 'Skull', path: 'M12 2C6.500 2 3 5.800 3 10.500c0 3 1.500 5.200 3.500 6.500v4.500h11V17c2-1.300 3.500-3.500 3.500-6.500C21 5.800 17.500 2 12 2zM8.500 9a2.200 2.200 0 1 1 0 4.400 2.200 2.200 0 1 1 0-4.400zM15.500 9a2.200 2.200 0 1 1 0 4.400 2.200 2.200 0 1 1 0-4.400z' },
  tomb: { name: 'Tomb', path: 'M5 21V9a7 7 0 0 1 14 0v12zM10.900 8v2.200H8.700v2.200h2.200V18h2.200v-5.600h2.200v-2.200h-2.200V8z' },
  gate: { name: 'Gate', path: 'M3 21.500V11a9 9 0 0 1 18 0v10.500h-5V11a4 4 0 0 0-8 0v10.500z' },
  camp: { name: 'Tent', path: 'M12 3 23 21h-7.500L12 14.500 8.500 21H1z' },
  palace: { name: 'Palace', path: 'M12 1.500c2.800 2 4 3.800 4 6.500H8c0-2.700 1.200-4.500 4-6.500zM2.500 10h19v11.500h-7V18a2.500 2.500 0 0 0-5 0v3.500h-7z' },
  flag: { name: 'Flag', path: 'M5 2h2v1.500h12l-3 4.250 3 4.250H7V22H5z' },
  gem: { name: 'Gem', path: 'M6.500 3h11L22 9 12 21.500 2 9z' },
  moon: { name: 'Moon', path: 'M20.500 14.800A9.200 9.200 0 0 1 9.200 3.500 9.200 9.200 0 1 0 20.500 14.800z' },
  star: { name: 'Star', path: 'M12 1.500l3.100 6.900 7.500.8-5.600 5 1.600 7.400L12 17.800l-6.600 3.800L7 14.200l-5.600-5 7.500-.8z' },
};
export const svg = (icon: string): string => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${(ICONS[icon] ?? ICONS['town']!).path}" fill="currentColor"/></svg>`;
/** A whole pin as the map draws it, with its icon in it. `dot` is for the little dot of an event. */
export const pinSvg = (icon: string, dot = false): string => dot ? '<svg viewBox="0 0 12 16" aria-hidden="true"><circle cx="6" cy="8" r="3.4" fill="currentColor" stroke="#000" stroke-width="1"/></svg>' : `<svg viewBox="0 0 12 16" aria-hidden="true"><path d="M6 .8A5.2 5.2 0 0 0 .8 6C.8 9.8 6 15.4 6 15.4S11.2 9.8 11.2 6A5.2 5.2 0 0 0 6 .8Z" fill="currentColor" stroke="#1b1b1b" stroke-width=".7"/><path transform="translate(2.7 2.6) scale(.275)" d="${(ICONS[icon] ?? ICONS['town']!).path}" fill="#1b1b1b"/></svg>`;
