import { steps } from './addon';
import { contraption } from './forgerArt';
import { forgery } from './forgersData';
import { gems, type GemColor, type Player, type Room } from './types';
import './forgers.css';

// Counterfeiters that change how the table behaves. The ids match the constants in forgers.php.
export const SCROLL = 8;
export const EXTRA = 9;
export const THEFT = 10;
export const BRIBE = 11;
export const LIMIT = 12;
export const SCOUT = 13;
export const HANDS = 15;
export const MATCH = 16;

export type Token = GemColor | 'pearl' | 'glass' | 'gold';
export type Price = Partial<Record<Token, number>>;
// One use of a counterfeiter's glassware. Some let you name the color.
export type Use = [forger: number, color?: GemColor];
export interface Plan {
  uses: Use[];
  swapped: Price; // tokens the player keeps by paying gold instead
}
// Gold covers any of these.
const covered = [...gems, 'pearl', 'glass'] as const;

export const owns = (p: Player, id: number) => !!p.forgers?.includes(id);
// Each counterfeiter works once per turn.
export const ready = (r: Room, p: Player, id: number) =>
  owns(p, id) && !(r.players[r.turn] === p && r.used?.includes(id));
export const hands = (p: Player) => (owns(p, HANDS) ? 5 : 3);
export const load = (p: Player) =>
  Object.values(p.tokens).reduce((n, x) => n + x, 0) - (owns(p, LIMIT) ? (p.tokens.glass ?? 0) : 0);
export const goal = (p: Player, what: 'color' | 'crowns') =>
  p.royals?.some((id) => forgery.royals[id].effect === what + '9') ? 9 : 10;
export const converters = (r: Room, p: Player) =>
  (p.forgers ?? []).filter((id) => forgery.forgers[id].convert && ready(r, p, id));

// What is still owed after bonuses and glassware. Nothing comes back if a use would be wasted.
function owed(p: Player, price: Price, uses: Use[]) {
  const due = { gold: price.gold ?? 0 } as Record<Token, number>;
  for (const c of covered) due[c] = Math.max(0, (price[c] ?? 0) - (p.bonuses[c as GemColor] ?? 0));
  const times: Record<number, number> = {};
  for (const [id, color] of uses) {
    const power = forgery.forgers[id].convert!;
    const c = power.color ?? color!;
    times[id] = (times[id] ?? 0) + 1;
    if (times[id] > power.times || !due[c]) return;
    due[c] = Math.max(0, due[c] - power.worth);
    due.glass += power.glass;
  }
  return due;
}
export function bill(p: Player, price: Price, { uses, swapped }: Plan) {
  const due = owed(p, price, uses)!;
  const pieces: Token[] = [];
  let gold = due.gold;
  for (const c of covered) {
    const own = Math.max(0, Math.min(due[c], p.tokens[c] ?? 0) - (swapped[c] ?? 0));
    pieces.push(...Array<Token>(own).fill(c));
    gold += due[c] - own;
  }
  pieces.push(...Array<Token>(gold).fill('gold'));
  return { due, pieces, gold, short: gold - p.tokens.gold };
}
// Pay with plain tokens, and bring in glassware only where it saves gold. Equal plans go to the
// one that spends the fewest tokens.
export function suggest(r: Room, p: Player, price: Price): Plan {
  const options: Use[] = converters(r, p).flatMap((id): Use[] =>
    forgery.forgers[id].convert!.color ? [[id]] : gems.map((c): Use => [id, c]),
  );
  let best: Use[] = [];
  const plain = bill(p, price, { uses: [], swapped: {} });
  let [least, fewest] = [plain.gold, Infinity];
  if (!least) return { uses: [], swapped: {} };
  let budget = 3000;
  const look = (uses: Use[], from: number) => {
    for (let i = from; i < options.length && budget-- > 0; i++) {
      const next = [...uses, options[i]];
      if (!owed(p, price, next)) continue;
      const { gold, pieces } = bill(p, price, { uses: next, swapped: {} });
      if (gold < least || (gold === least && pieces.length < fewest))
        [best, least, fewest] = [next, gold, pieces.length];
      look(next, i);
    }
  };
  look([], 0);
  return { uses: best, swapped: {} };
}

// Every way to adjust a payment, plus what each button does.
export function adjust(
  r: Room,
  p: Player,
  price: Price,
  plan: Plan,
  stone: (c: Token) => string,
  redraw: (plan: Plan) => void,
) {
  const now = bill(p, price, plan);
  const actions: Record<string, () => void> = {};
  // A use is on offer whenever its glass can be paid, even if the whole bill is not covered yet.
  const works = (uses: Use[]) => {
    const due = owed(p, price, uses);
    return !!due && due.glass <= (p.tokens.glass ?? 0) + p.tokens.gold;
  };
  const rows = covered.flatMap((c) => {
    const most = Math.min(now.due[c], p.tokens[c] ?? 0);
    const kept = Math.min(plan.swapped[c] ?? 0, most);
    const less = most > kept && now.short < 0;
    if (!less && !kept) return [];
    const change = (by: number) => () =>
      redraw({ ...plan, swapped: { ...plan.swapped, [c]: kept + by } });
    actions['-' + c] = change(1);
    actions['+' + c] = change(-1);
    return [steps(stone(c) + '<span>Tokens used</span>', `${most - kept}`, c, less, kept > 0)];
  });
  for (const id of converters(r, p)) {
    const { name, convert } = forgery.forgers[id];
    const used = plan.uses.filter(([x]) => x === id);
    const without = plan.uses.filter((u) => u !== used[used.length - 1]);
    const label = `<span class="guild-icon">${contraption(id)}</span><span><strong>${name}</strong>${convert!.glass} glass → ${convert!.worth} ${convert!.color ? stone(convert!.color) : 'of a color'}</span>`;
    actions['-' + id] = () => redraw({ uses: without, swapped: {} });
    const less = used.length > 0;
    if (convert!.color) {
      const next: Use[] = [...plan.uses, [id]];
      if (!used.length && !works(next)) continue;
      actions['+' + id] = () => redraw({ uses: next, swapped: {} });
      rows.push(steps(label, `${used.length}`, `${id}`, less, works(next)));
      continue;
    }
    const choices = gems.filter((c) => works([...plan.uses, [id, c]]));
    if (!used.length && !choices.length) continue;
    for (const c of choices)
      actions[id + c] = () => redraw({ uses: [...plan.uses, [id, c]], swapped: {} });
    rows.push(
      `<div class="step convert">${label}<div>${choices.map((c) => `<button data-do="${id}${c}" aria-label="Use on ${c}">${stone(c)}</button>`).join('')}${used.length ? `<button data-do="-${id}" aria-label="Undo" ${less ? '' : 'disabled'}>↶</button>` : ''}</div></div>`,
    );
  }
  return { ...now, html: rows.length ? `<div class="steps">${rows.join('')}</div>` : '', actions };
}

// What can still be bought with glass once the main action is done.
export function offers(r: Room) {
  const me = r.players[r.turn];
  const rival = r.players[1 - r.turn].tokens;
  const funds = (me.tokens.glass ?? 0) + me.tokens.gold;
  const spare = funds >= 1 && !!me.privileges;
  const open: [number, boolean][] = [
    [EXTRA, spare && !r.extra],
    [THEFT, spare && Object.entries(rival).some(([c, n]) => c !== 'gold' && n > 0)],
    [BRIBE, !!r.royals?.length && funds >= fee(me, BRIBE)],
    [SCOUT, funds >= 2 && me.reserved.length < hands(me) && r.decks.some((n) => n > 0)],
  ];
  return open.filter(([id, can]) => can && ready(r, me, id)).map(([id]) => id);
}
export const fee = (p: Player, id: number) =>
  id === BRIBE ? 1 + (p.royals?.length ?? 0) : id === SCOUT ? 2 : 1;

export function forgerCard(
  id: number,
  price: string,
  { affordable = false, cls = '', preview = false } = {},
) {
  const { name, when, power } = forgery.forgers[id];
  const tag = preview ? 'div' : 'button';
  return `<${tag} class="forger ${affordable ? 'can-buy' : ''} ${cls}" ${preview ? '' : `data-forger="${id}"`} aria-label="${name}. ${when}: ${power}${price && ` Costs ${[...price.matchAll(/aria-label="([^"]+)"/g)].map((m) => m[1]).join(', ')}`}">
    ${contraption(id)}<span class="forger-text"><strong>${name}</strong><em>${when}</em><small>${power}</small></span>
    <span class="forger-price">${price}</span></${tag}>`;
}
export const guildIcon = (id: number, spent: boolean) =>
  `<button class="guild-icon ${spent ? 'spent' : ''}" data-hired="${id}" title="${forgery.forgers[id].name}. ${forgery.forgers[id].power}" aria-label="${forgery.forgers[id].name}${spent ? ', used this turn' : ''}">${contraption(id)}</button>`;
