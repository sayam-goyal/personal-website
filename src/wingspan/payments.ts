export type Bird = {
  name: string;
  latin: string;
  set: string;
  swift: boolean;
  color: string;
  power: string;
  type: number;
  points: number;
  nest: string;
  limit: number;
  span: number | string;
  rows: number[];
  cost: string[];
  or: boolean;
  count: number;
  pred: boolean;
  flock: boolean;
  fact: string;
  box?: number[];
};
export type Payment = (string | number)[][];
// Match each printed symbol independently. Collapse assignments that spend the same tokens.
export function payments(b: Bird, supply: Record<string, number>, cards: number[]): Payment[] {
  const found = new Map<string, Payment>();
  const types = Object.keys(supply);
  const available = { ...supply };
  const substitute = b.power.startsWith('For each [rodent] in this bird');
  function solve(paid: Payment) {
    if (paid.length === b.count) {
      const key = paid.flat().sort().join(',');
      if (!found.has(key)) found.set(key, paid);
      return;
    }
    const cost = b.or ? b.cost : [b.cost[paid.length]];
    if (substitute && cost.includes('rodent')) {
      const last =
        paid
          .flat()
          .filter((x): x is number => typeof x === 'number')
          .at(-1) ?? 0;
      for (const id of cards) if (id > last) solve([...paid, [id]]);
    }
    for (const [j, f] of types.entries()) {
      if (!available[f]) continue;
      available[f]--;
      if (f === 'nectar' || cost.includes(f) || cost.includes('wild')) solve([...paid, [f]]);
      for (const g of types.slice(j)) {
        if (!available[g]) continue;
        available[g]--;
        solve([...paid, [f, g]]);
        available[g]++;
      }
      available[f]++;
    }
  }
  solve([]);
  return [...found.values()].sort((a, b) => a.flat().length - b.flat().length);
}
