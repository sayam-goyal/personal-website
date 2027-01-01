export const gems = ['diamond', 'sapphire', 'emerald', 'ruby', 'onyx'] as const;
export const colors = [...gems, 'gold'] as const;
export type GemColor = (typeof gems)[number];
export type Color = (typeof colors)[number];
export type Tier = 1 | 2 | 3;
export type Cost = Record<GemColor, number>;
export type Tokens = Record<Color, number>;
export type Card = { id: number; tier: Tier; bonus: GemColor; points: number; cost: Cost };
export type Noble = { id: number; name: string; points: number; requirement: Cost };

export interface Player {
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
  | { action: 'buy'; card: number; hand: boolean; pieces: Color[] }
  | { action: 'noble'; noble: number }
);

export interface Room {
  id: string;
  version: number;
  me: number;
  players: Player[];
  phase: 'lobby' | 'play' | 'return' | 'noble' | 'over';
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
