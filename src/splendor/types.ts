export const gems = ['diamond', 'sapphire', 'emerald', 'ruby', 'onyx'] as const;
export const colors = [...gems, 'gold'] as const;
export type GemColor = (typeof gems)[number];
export type Color = (typeof colors)[number];
export type Tier = 1 | 2 | 3;
export type Cost = Record<GemColor, number>;
export type Tokens = Record<Color, number> & { pearl?: number };
export type Card = {
  name?: string;
  avengers?: number;
  time?: boolean;
  id: number;
  tier: Tier;
  bonus: GemColor;
  points: number;
  cost: Cost;
};
export type Noble = { id: number; name: string; points: number; requirement: Cost };

export interface Player {
  crowns?: number;
  privileges?: number;
  royals?: number[];
  prestige?: Cost;
  pairs?: Record<number, GemColor>;
  avengers?: number;
  time?: boolean;
  assemble?: boolean;
  name: string;
  tokens: Tokens;
  bonuses: Cost;
  cards: number[];
  nobles: number[];
  reserved: (number | null)[];
  score: number;
}

export type Move = { version: number; actor: number } & (
  | { action: 'take' | 'return'; pieces: Color[] }
  | { action: 'reserve'; card: number | null; tier: Tier; gold: boolean }
  | {
      action: 'buy';
      time?: boolean;
      assemble?: boolean;
      card: number;
      hand: boolean;
      pieces: Color[];
    }
  | { action: 'duel'; text: string }
  | { action: 'timeout' }
  | { action: 'noble'; noble: number }
);

export interface Room {
  board?: (Color | 'pearl' | null)[];
  bag?: number;
  replenished?: boolean;
  royals?: number[];
  extra?: boolean;
  match?: GemColor;
  variant: string;
  clock?: import('./clocks').Clock;
  serverNow?: number;
  id: string;
  version: number;
  me: number;
  players: Player[];
  phase: 'steal' | 'match' | 'royal' | 'lobby' | 'play' | 'return' | 'noble' | 'over';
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
