import type { Cost, GemColor, Tier } from './types';

export type DuelEffect =
  | 'extra'
  | 'match'
  | 'steal'
  | 'privilege'
  // Royals from The Counterfeiters
  | 'draft'
  | 'recruit'
  | 'gild'
  | 'bag'
  | 'set'
  | 'haul'
  | 'color9'
  | 'crowns9'
  | '';
export type DuelCost = Cost & { pearl: number };
export type DuelRoyal = { id: number; points: number; effect: DuelEffect };
export type DuelCard = {
  id: number;
  tier: Tier;
  bonus: GemColor | 'none' | 'wild';
  quantity: number;
  points: number;
  crowns: number;
  effect: DuelEffect;
  cost: DuelCost;
};

// Jewel IDs follow the supplied sheets in reading order. A wild can also grant an extra turn.
const rows: [Tier, DuelCard['bonus'], number, number, number, DuelEffect, string][] = [
  // Tier, bonus, quantity, points, crowns, ability, price (white, blue, green, red, black, pearl)
  [1, 'diamond', 1, 0, 1, '', '030000'],
  [1, 'diamond', 1, 0, 0, '', '011110'],
  [1, 'diamond', 1, 0, 0, 'match', '000220'],
  [1, 'diamond', 1, 0, 0, 'extra', '022001'],
  [1, 'diamond', 1, 1, 0, '', '002300'],
  [1, 'sapphire', 1, 0, 1, '', '003000'],
  [1, 'sapphire', 1, 0, 0, '', '101110'],
  [1, 'sapphire', 1, 0, 0, 'match', '200020'],
  [1, 'sapphire', 1, 0, 0, 'extra', '002201'],
  [1, 'sapphire', 1, 1, 0, '', '000230'],
  [1, 'emerald', 1, 0, 1, '', '000300'],
  [1, 'emerald', 1, 0, 0, '', '110110'],
  [1, 'emerald', 1, 0, 0, 'match', '220000'],
  [1, 'emerald', 1, 0, 0, 'extra', '000221'],
  [1, 'emerald', 1, 1, 0, '', '300020'],
  [1, 'ruby', 1, 0, 1, '', '000030'],
  [1, 'ruby', 1, 0, 0, '', '111010'],
  [1, 'ruby', 1, 0, 0, 'match', '022000'],
  [1, 'ruby', 1, 0, 0, 'extra', '200021'],
  [1, 'ruby', 1, 1, 0, '', '230000'],
  [1, 'onyx', 1, 0, 1, '', '300000'],
  [1, 'onyx', 1, 0, 0, '', '111100'],
  [1, 'onyx', 1, 0, 0, 'match', '002200'],
  [1, 'onyx', 1, 0, 0, 'extra', '220001'],
  [1, 'onyx', 1, 1, 0, '', '023000'],
  [1, 'wild', 1, 0, 1, '', '400001'],
  [1, 'wild', 1, 1, 0, '', '000041'],
  [1, 'wild', 1, 1, 0, '', '020211'],
  [1, 'wild', 1, 1, 0, '', '202011'],
  [1, 'none', 0, 3, 0, '', '000401'],
  [2, 'diamond', 1, 1, 0, 'steal', '040300'],
  [2, 'diamond', 2, 1, 0, '', '052000'],
  [2, 'diamond', 1, 2, 1, '', '002221'],
  [2, 'diamond', 1, 2, 0, 'privilege', '400021'],
  [2, 'sapphire', 1, 1, 0, 'steal', '004030'],
  [2, 'sapphire', 2, 1, 0, '', '005200'],
  [2, 'sapphire', 1, 2, 1, '', '200221'],
  [2, 'sapphire', 1, 2, 0, 'privilege', '240001'],
  [2, 'emerald', 1, 1, 0, 'steal', '300400'],
  [2, 'emerald', 2, 1, 0, '', '000520'],
  [2, 'emerald', 1, 2, 1, '', '220021'],
  [2, 'emerald', 1, 2, 0, 'privilege', '024001'],
  [2, 'ruby', 1, 1, 0, 'steal', '030040'],
  [2, 'ruby', 2, 1, 0, '', '200050'],
  [2, 'ruby', 1, 2, 1, '', '222001'],
  [2, 'ruby', 1, 2, 0, 'privilege', '002401'],
  [2, 'onyx', 1, 1, 0, 'steal', '403000'],
  [2, 'onyx', 2, 1, 0, '', '520000'],
  [2, 'onyx', 1, 2, 1, '', '022201'],
  [2, 'onyx', 1, 2, 0, 'privilege', '000241'],
  [2, 'wild', 1, 0, 2, '', '060001'],
  [2, 'wild', 1, 0, 2, '', '006001'],
  [2, 'wild', 1, 2, 0, '', '006001'],
  [2, 'none', 0, 5, 0, '', '060001'],
  [3, 'diamond', 1, 3, 2, '', '030531'],
  [3, 'sapphire', 1, 3, 2, '', '303051'],
  [3, 'emerald', 1, 3, 2, '', '530301'],
  [3, 'ruby', 1, 3, 2, '', '053031'],
  [3, 'onyx', 1, 3, 2, '', '305301'],
  [3, 'diamond', 1, 4, 0, '', '620020'],
  [3, 'sapphire', 1, 4, 0, '', '262000'],
  [3, 'emerald', 1, 4, 0, '', '026200'],
  [3, 'ruby', 1, 4, 0, '', '002620'],
  [3, 'onyx', 1, 4, 0, '', '200260'],
  [3, 'wild', 1, 0, 3, '', '000080'],
  [3, 'wild', 1, 3, 0, 'extra', '000800'],
  [3, 'none', 0, 6, 0, '', '800000'],
];
const cards: DuelCard[] = rows.map(([tier, bonus, quantity, points, crowns, effect, price], id) => {
  const [diamond, sapphire, emerald, ruby, onyx, pearl] = Array.from(price, Number);
  return {
    id,
    tier,
    bonus,
    quantity,
    points,
    crowns,
    effect,
    cost: { diamond, sapphire, emerald, ruby, onyx, pearl },
  };
});

const royals: DuelRoyal[] = [
  { id: 0, points: 3, effect: '' },
  { id: 1, points: 2, effect: 'extra' },
  { id: 2, points: 2, effect: 'privilege' },
  { id: 3, points: 2, effect: 'steal' },
];
export const duel = { cards, royals };
