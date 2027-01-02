import { duel, type DuelCost, type DuelRoyal } from './duelData';
import type { GemColor } from './types';

// Splendor Duel: The Counterfeiters (2026). Ids are the archive's card numbers minus one and
// must match the FORGE_ constants in forgers.php. Price digits are white, blue, green, red,
// black, pearl, glass, gold. Every price was read from the archive's photos except the blue
// and black converters, which are inferred from the matching white, green and red cards.
export type ForgerCost = DuelCost & { glass: number; gold: number };
export type Conversion = {
  color?: GemColor | 'pearl';
  worth: number; // how far one use lowers that price
  glass: number; // glassware each use costs
  times: number; // uses per purchase
};
export type Forger = {
  id: number;
  name: string;
  when: string;
  power: string;
  cost: ForgerCost;
  convert?: Conversion;
};

const dye = (color: GemColor): Conversion => ({ color, worth: 2, glass: 1, times: 2 });
const BUYING = 'While buying';
const ENDING = 'End of turn';
const rows: [string, string, string, string, Conversion?][] = [
  ['White Dye', BUYING, 'Spend up to 2 glass. Each pays for 2 white.', '20000010', dye('diamond')],
  ['Blue Dye', BUYING, 'Spend up to 2 glass. Each pays for 2 blue.', '02000010', dye('sapphire')],
  ['Green Dye', BUYING, 'Spend up to 2 glass. Each pays for 2 green.', '00200010', dye('emerald')],
  ['Red Dye', BUYING, 'Spend up to 2 glass. Each pays for 2 red.', '00020010', dye('ruby')],
  ['Black Dye', BUYING, 'Spend up to 2 glass. Each pays for 2 black.', '00002010', dye('onyx')],
  [
    'Prism',
    BUYING,
    'Spend up to 2 glass. Each pays for 1 gem of any color.',
    '01001010',
    { worth: 1, glass: 1, times: 2 },
  ],
  [
    'Crucible',
    BUYING,
    'Spend 2 glass to pay for 3 gems of one color.',
    '00000120',
    { worth: 3, glass: 2, times: 1 },
  ],
  [
    'False Oyster',
    BUYING,
    'Spend 1 glass to pay for 1 pearl.',
    '00000110',
    { color: 'pearl', worth: 1, glass: 1, times: 1 },
  ],
  [
    'Forged Seal',
    'Using a privilege',
    'The first privilege you spend each turn takes 2 tokens.',
    '01100020',
  ],
  ['Stopped Clock', ENDING, 'Pay 1 glass and a privilege to take another turn.', '00011020'],
  ['Magpie', ENDING, 'Pay 1 glass and a privilege to steal a gem, pearl or glass.', '00000120'],
  ['Court Painter', ENDING, 'Pay 1 glass, plus 1 per Royal you own, to claim a Royal.', '00000031'],
  ['Hidden Lining', 'Always on', 'Glass does not count toward your 10-token limit.', '10000120'],
  [
    'Spyglass',
    ENDING,
    'Pay 2 glass to look at 3 cards from a deck and reserve one, without gold.',
    '00000020',
  ],
  ['Crown Mold', 'Once, when hired', 'Gain 2 crowns.', '00000021'],
  [
    'Smuggler’s Trunk',
    'Always on',
    'Hold 5 reservations, and reserve up to 2 jewels for one gold.',
    '00100110',
  ],
  [
    'Trick Mirror',
    'After a ⊕ jewel',
    'Take 2 matching tokens, or any 1 gem, pearl or glass.',
    '10010010',
  ],
];
const forgers: Forger[] = rows.map(([name, when, power, digits, convert], id) => {
  const [diamond, sapphire, emerald, ruby, onyx, pearl, glass, gold] = Array.from(digits, Number);
  return {
    id,
    name,
    when,
    power,
    cost: { diamond, sapphire, emerald, ruby, onyx, pearl, glass, gold },
    ...(convert && { convert }),
  };
});

// Eight more Royals join the original four.
const royals: DuelRoyal[] = [
  ...duel.royals,
  { id: 4, points: 2, effect: 'draft' },
  { id: 5, points: 1, effect: 'recruit' },
  { id: 6, points: 1, effect: 'gild' },
  { id: 7, points: 1, effect: 'bag' },
  { id: 8, points: 1, effect: 'set' },
  { id: 9, points: 0, effect: 'haul' },
  { id: 10, points: 1, effect: 'color9' },
  { id: 11, points: 1, effect: 'crowns9' },
];
export const forgery = { cards: duel.cards, royals, forgers };
