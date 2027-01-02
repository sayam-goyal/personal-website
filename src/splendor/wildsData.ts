import { price } from './expansionData';
import type { Card, GemColor } from './types';

// Glimmerwilds is an original set of creatures. Their costs, points, bonuses and growth needs
// follow the 90-card table in the reference archive (c) 2026 Leon (LeonJoeeee), MIT License.
// Price digits are pink, blue, yellow, red, black, then moon charms (the wild token).
type Stage = [name: string, points: number, ...prices: string[]];
type Family = [GemColor, [GemColor, number], [GemColor, number], Stage, Stage, Stage];
const families: Family[] = [
  // Sun
  [
    'emerald',
    ['diamond', 3],
    ['sapphire', 4],
    ['Wickling', 1, '000320', '004000'],
    ['Lumishell', 3, '410400', '006000'],
    ['Beaconback', 5, '300700'],
  ],
  [
    'emerald',
    ['sapphire', 2],
    ['sapphire', 4],
    ['Burrbit', 0, '100200', '022000', '000030'],
    ['Petalquill', 1, '230020', '203200'],
    ['Sunbristle', 3, '205200'],
  ],
  [
    'emerald',
    ['onyx', 3],
    ['ruby', 3],
    ['Pipwink', 0, '110110', '200110'],
    ['Gildwing', 2, '200140', '025000'],
    ['Solstrix', 4, '040060'],
  ],
  // Tide
  [
    'sapphire',
    ['emerald', 3],
    ['ruby', 4],
    ['Mizzlet', 1, '200030', '040000'],
    ['Nimbaleen', 3, '004140', '060000'],
    ['Stormbaleen', 5, '003070'],
  ],
  [
    'sapphire',
    ['ruby', 2],
    ['ruby', 4],
    ['Flitfin', 0, '002010', '020200', '300000'],
    ['Kiteray', 1, '202300', '230020'],
    ['Skymantle', 3, '052020'],
  ],
  [
    'sapphire',
    ['diamond', 3],
    ['onyx', 3],
    ['Frostkid', 0, '101110', '011200'],
    ['Rimehorn', 2, '402010', '050200'],
    ['Glaciram', 4, '600400'],
  ],
  // Ember
  [
    'ruby',
    ['onyx', 3],
    ['diamond', 4],
    ['Potclaw', 1, '320000', '000400'],
    ['Kilnclaw', 3, '140040', '000600'],
    ['Forgeback', 5, '070030'],
  ],
  [
    'ruby',
    ['diamond', 2],
    ['diamond', 4],
    ['Tinkercap', 0, '010020', '200200', '003000'],
    ['Chimebell', 1, '302020', '002320'],
    ['Carillon', 3, '020520'],
  ],
  [
    'ruby',
    ['emerald', 3],
    ['sapphire', 3],
    ['Twiglet', 0, '111010', '102010'],
    ['Maplefawn', 2, '014020', '200500'],
    ['Crimsonstag', 4, '406000'],
  ],
  // Blossom
  [
    'diamond',
    ['ruby', 3],
    ['onyx', 4],
    ['Frillip', 1, '032000', '400000'],
    ['Coralotl', 3, '004410', '600000'],
    ['Reefmother', 5, '007300'],
  ],
  [
    'diamond',
    ['onyx', 2],
    ['onyx', 4],
    ['Budbun', 0, '021000', '200020', '000300'],
    ['Petalhop', 1, '020230', '322000'],
    ['Blossomhare', 3, '502200'],
  ],
  [
    'diamond',
    ['sapphire', 3],
    ['emerald', 3],
    ['Bobbell', 0, '011110', '011020'],
    ['Parajel', 2, '041200', '500020'],
    ['Chandelia', 4, '060040'],
  ],
  // Dusk
  [
    'onyx',
    ['sapphire', 3],
    ['emerald', 4],
    ['Blotbeak', 1, '003200', '000040'],
    ['Quillcrow', 3, '000060', '441000'],
    ['Nocturnib', 5, '730000'],
  ],
  [
    'onyx',
    ['emerald', 2],
    ['emerald', 4],
    ['Pebblenose', 0, '200100', '002020', '030000'],
    ['Coalpaw', 1, '023200', '020230'],
    ['Obsidigger', 3, '220050'],
  ],
  [
    'onyx',
    ['ruby', 3],
    ['diamond', 3],
    ['Gloamlet', 0, '111100', '120100'],
    ['Lunamoth', 2, '120400', '002050'],
    ['Eclipsilk', 4, '004600'],
  ],
];

// Rare creatures (tier 4) and legends (tier 5) ask for a moon charm and grant a double bonus.
const loners: [4 | 5, string, GemColor, number, string][] = [
  [4, 'Cometail', 'ruby', 0, '020031'],
  [4, 'Bottlewisp', 'sapphire', 0, '302001'],
  [4, 'Starwhisk', 'onyx', 0, '003201'],
  [4, 'Gleamgecko', 'emerald', 0, '230001'],
  [4, 'Silkoi', 'diamond', 0, '000321'],
  [5, 'Auroryx', 'emerald', 2, '300331'],
  [5, 'Hearthwyrm', 'ruby', 2, '333001'],
  [5, 'Grandbloom', 'diamond', 2, '033031'],
  [5, 'Hollowcrown', 'onyx', 2, '330301'],
  [5, 'Moonwake', 'sapphire', 2, '003331'],
];

const cards: Card[] = [];
const add = (card: Omit<Card, 'id' | 'cost'>, digits: string) =>
  cards.push({ id: cards.length, ...card, cost: { ...price(digits), gold: Number(digits[5]) } });
families.forEach(([bonus, first, second, ...stages], family) =>
  stages.forEach(([name, points, ...prices], stage) => {
    const creature = family * 3 + stage;
    const need = [first, second][stage];
    for (const digits of prices) {
      add(
        {
          name,
          creature,
          bonus,
          points,
          tier: (stage + 1) as 1 | 2 | 3,
          ...(need && { grows: { into: creature + 1, color: need[0], amount: need[1] } }),
        },
        digits,
      );
    }
  }),
);
loners.forEach(([tier, name, bonus, points, digits], i) =>
  add({ tier, name, creature: families.length * 3 + i, bonus, points, quantity: 2 }, digits),
);
export const wilds = { cards, nobles: [] };
// One card per creature, for the journal.
export const creatures = cards.filter(
  (card, i) => cards.findIndex((c) => c.creature === card.creature) === i,
);
