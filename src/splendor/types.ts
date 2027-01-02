export const gems = ['diamond', 'sapphire', 'emerald', 'ruby', 'onyx'] as const;
export const colors = [...gems, 'gold'] as const;
export type GemColor = (typeof gems)[number];
export type Color = (typeof colors)[number];
export type Bonus = GemColor | 'wild' | 'none';
export type Tier = 1 | 2 | 3 | 4 | 5;
export type Cost = Record<GemColor, number>;
export type Tokens = Record<Color, number> & { pearl?: number; glass?: number };
export type Card = {
  name?: string;
  avengers?: number;
  time?: boolean;
  id: number;
  tier: Tier;
  bonus: Bonus;
  points: number;
  cost: Cost & { gold?: number };
  quantity?: number;
  // The Orient
  orient?: boolean;
  claim?: 1 | 2;
  toll?: GemColor;
  // Glimmerwilds
  creature?: number;
  grows?: { into: number; color: GemColor; amount: number };
};
export type Noble = { id: number; name: string; points: number; requirement: Cost };
export type City = Noble & { any: number };
export type Post = { id: number; name: string; short: string; power: string; requirement: Cost };
export type Module = 'orient' | 'strongholds' | 'cities' | 'posts';

export interface Player {
  crowns?: number;
  privileges?: number;
  royals?: number[];
  prestige?: Cost;
  pairs?: Record<number, GemColor>;
  forgers?: number[];
  avengers?: number;
  time?: boolean;
  assemble?: boolean;
  posts?: number[];
  forts?: number;
  grown?: number[];
  name: string;
  tokens: Tokens;
  bonuses: Cost;
  cards: number[];
  nobles: number[];
  reserved: (number | null)[];
  score: number;
}

export type Move = { version: number; actor: number } & (
  | { action: 'take' | 'return' | 'gift'; pieces: Color[] }
  | { action: 'reserve'; card: number | null; tier: number; gold: boolean }
  | {
      action: 'buy';
      time?: boolean;
      assemble?: boolean;
      card: number;
      hand: boolean;
      pieces: Color[];
      spent?: number[];
      pair?: GemColor;
      conquest?: boolean;
    }
  | { action: 'claim'; card: number; pair?: GemColor }
  | { action: 'fort'; card: number; from: number | null; count: number }
  | { action: 'raze'; card: number; owner: number }
  | { action: 'grow'; card: number; into: number; hand: boolean }
  | { action: 'post'; post: number }
  | { action: 'duel'; text: string }
  | { action: 'timeout' | 'keep' | 'pass' }
  | { action: 'noble'; noble: number }
);

export type Phase =
  | 'lobby'
  | 'play'
  | 'return'
  | 'noble'
  | 'over'
  // Duel
  | 'steal'
  | 'match'
  | 'royal'
  // The Counterfeiters
  | 'second'
  | 'draft'
  | 'recruit'
  | 'gild'
  | 'bag'
  | 'set'
  | 'haul'
  | 'tricks'
  // The Sun Never Sets and The Silk Road
  | 'claim1'
  | 'claim2'
  | 'gift'
  | 'fort'
  | 'conquest'
  | 'post'
  | 'peek'
  // Glimmerwilds
  | 'grow';

export interface Room {
  board?: (Color | 'pearl' | 'glass' | null)[];
  bag?: number;
  replenished?: boolean;
  royals?: number[];
  royalDeck?: number;
  forgers?: (number | null)[];
  forgerDeck?: number;
  used?: number[];
  extra?: boolean;
  match?: GemColor;
  modules?: Module[];
  cities?: number[];
  forts?: Record<number, [owner: number, count: number]>;
  peek?: number[] | null;
  variant: string;
  clock?: import('./clocks').Clock;
  serverNow?: number;
  id: string;
  version: number;
  me: number;
  players: Player[];
  phase: Phase;
  first: number;
  turn: number;
  round: number;
  final: boolean;
  winners: number[];
  bank: Tokens;
  market: (number | null)[][];
  decks: number[];
  nobles: number[];
  log: (Move | string)[];
}
