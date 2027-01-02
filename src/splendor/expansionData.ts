import type { Bonus, Card, City, Cost, GemColor, Noble, Post, Tier } from './types';

// Prices are digits in the order white, blue, green, red, black.
export function price(digits: string): Cost {
  const [diamond, sapphire, emerald, ruby, onyx] = Array.from(digits, Number);
  return { diamond, sapphire, emerald, ruby, onyx };
}

// The Orient (The Sun Never Sets, 2025): two card types of five per level, checked against the
// archive's photos. IDs continue from the 90 base cards.
//   none    no color; give it up during a purchase for two wilds
//   wild    permanently copies the color of a card already owned
//   quantity bonuses granted, although it still counts as one card for tiles
//   claim   take a free card from that level
//   toll    costs two owned cards of that color instead of gems
const orientRows: [Tier, Bonus, number, string, Pick<Card, 'quantity' | 'claim' | 'toll'>?][] = [
  [1, 'none', 0, '30000'],
  [1, 'none', 0, '03000'],
  [1, 'none', 0, '00300'],
  [1, 'none', 0, '00030'],
  [1, 'none', 0, '00003'],
  [1, 'wild', 0, '30020'],
  [1, 'wild', 0, '03200'],
  [1, 'wild', 0, '00302'],
  [1, 'wild', 0, '02030'],
  [1, 'wild', 0, '20003'],
  [2, 'diamond', 1, '00340', { quantity: 2 }],
  [2, 'sapphire', 1, '00034', { quantity: 2 }],
  [2, 'emerald', 1, '40003', { quantity: 2 }],
  [2, 'ruby', 1, '34000', { quantity: 2 }],
  [2, 'onyx', 1, '03400', { quantity: 2 }],
  [2, 'wild', 1, '43001', { claim: 1 }],
  [2, 'wild', 1, '04013', { claim: 1 }],
  [2, 'wild', 1, '31400', { claim: 1 }],
  [2, 'wild', 1, '10340', { claim: 1 }],
  [2, 'wild', 1, '00134', { claim: 1 }],
  [3, 'diamond', 1, '06310', { claim: 2 }],
  [3, 'sapphire', 1, '00631', { claim: 2 }],
  [3, 'emerald', 1, '10063', { claim: 2 }],
  [3, 'ruby', 1, '31006', { claim: 2 }],
  [3, 'onyx', 1, '63100', { claim: 2 }],
  [3, 'diamond', 3, '00000', { toll: 'emerald' }],
  [3, 'sapphire', 3, '00000', { toll: 'ruby' }],
  [3, 'emerald', 3, '00000', { toll: 'onyx' }],
  [3, 'ruby', 3, '00000', { toll: 'diamond' }],
  [3, 'onyx', 3, '00000', { toll: 'sapphire' }],
];
const orientNames = [
  'Lantern Market',
  'Silk Fan',
  'Twin Koi',
  'Treasure Ship',
  'Crane Terrace',
  'Pearl Dragon',
];
export const orient = (firstId: number): Card[] =>
  orientRows.map(([tier, bonus, points, digits, power], i) => ({
    id: firstId + i,
    name: orientNames[Math.floor(i / 5)],
    tier,
    bonus,
    points,
    cost: price(digits),
    orient: true,
    ...power,
  }));

// One noble ships with each expansion: first The Sun Never Sets, then The Silk Road.
export const guests = (firstId: number): Noble[] =>
  [
    { name: 'Hino Tomiko', requirement: price('40040') },
    { name: 'Rani Chennabhairadevi', requirement: price('03303') },
  ].map((noble, i) => ({ id: firstId + i, points: 3, ...noble }));

// Seven double-sided tiles, two faces each. "any" asks for that many cards of one more color.
// Timbuktu's second face follows the printed tile (4 white, 3 red), not the archive's table.
const cityRows: [string, number, string, number?][] = [
  ['Madrid', 12, '30333'],
  ['Madrid', 12, '03333'],
  ['Amboise', 13, '00304'],
  ['Amboise', 13, '00043'],
  ['Timbuktu', 13, '34000'],
  ['Timbuktu', 13, '40030'],
  ['Delhi', 13, '03400'],
  ['Delhi', 14, '22222'],
  ['Samarkand', 14, '40000', 4],
  ['Samarkand', 14, '00004', 4],
  ['Seoul', 15, '00000', 5],
  ['Seoul', 13, '00000', 6],
  ['Krakow', 16, '11111'],
  ['Krakow', 17, '00000'],
];
export const cities: City[] = cityRows.map(([name, points, digits, any = 0], id) => ({
  id,
  name,
  points,
  requirement: price(digits),
  any,
}));

export const posts: Post[] = [
  {
    name: 'Balkh',
    digits: '20000',
    short: '2 + 1',
    power: 'When you take a pair, add one gem of another color.',
  },
  {
    name: 'Alexandria',
    digits: '10030',
    short: 'Buy +1',
    power: 'After each purchase, take one gem. It can be one you just spent.',
  },
  {
    name: 'Lhasa',
    digits: '03001',
    short: 'Wild ×2',
    power: 'Each wild you spend covers two gems of one color.',
  },
  {
    name: 'Merv',
    digits: '00003',
    short: 'Draw 2',
    power: 'When you reserve from a deck, look at two cards and keep one.',
  },
  {
    name: 'Xi’an',
    digits: '00500',
    short: '+1 each',
    power: 'Worth one prestige for every trading post you own, including this one.',
  },
].map(({ digits, ...post }, id) => ({ id, ...post, requirement: price(digits) }));

// Cards of each color, the way nobles, cities and trading posts count them.
export function cardCounts(
  cards: Card[],
  pairs: Record<number, GemColor> | undefined,
): Record<GemColor, number> {
  const counts = price('00000');
  for (const card of cards) {
    const color = pairs?.[card.id] ?? card.bonus;
    if (color in counts) counts[color as GemColor]++;
  }
  return counts;
}
