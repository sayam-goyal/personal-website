import { scene } from './scenery';
import { cardById, nobleById } from './data';
import { colors, gems, type Color, type Cost, type Tokens } from './types';

export const escape = (s: string) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const shapes = {
  diamond: '10,9 30,9 38,18 20,36 2,18',
  sapphire: '20,2 33,7 38,20 33,33 20,38 7,33 2,20 7,7',
  emerald: '11,3 29,3 34,9 34,31 29,37 11,37 6,31 6,9',
  ruby: '20,1 36,20 20,39 4,20',
  onyx: '20,2 36,11 36,29 20,38 4,29 4,11',
  gold: '20,2 25,14 38,15 28,24 31,37 20,30 9,37 12,24 2,15 15,14',
};

export function gem(c: Color) {
  const shape = shapes[c];
  const facets = shape
    .split(' ')
    .map(
      (point, i, all) =>
        `<polygon points="${point} ${all[(i + 1) % all.length]} 20,20" fill="${i % 3 === 0 ? 'white' : 'black'}" opacity="${[0.54, 0.1, 0.35, 0.24, 0.04, 0.2, 0.18, 0.1, 0.22, 0.3][i]}"/>`,
    )
    .join('');
  return `<svg class="jewel ${c}" role="img" aria-label="${c}" viewBox="0 0 40 40">
    <polygon points="${shape}" fill="var(--tone)" stroke="var(--edge)" stroke-width="1.5" stroke-linejoin="round"/>
    ${facets}<polygon points="${shape}" transform="translate(9 9) scale(.55)" fill="var(--tone)" opacity=".84"/>
    <path d="M14 8l1.2 4.8L20 14l-4.8 1.2L14 20l-1.2-4.8L8 14l4.8-1.2Z" fill="white" opacity=".9"/></svg>`;
}

export function crest() {
  return `<div class="crest" aria-hidden="true">
    <svg viewBox="0 0 300 134" fill="none" stroke="currentColor">
    <path d="M0 108H300 M40 108a110 95 0 0 1 220 0 M64 108a86 79 0 0 1 172 0" opacity=".45"/>
    ${Array.from({ length: 31 }, (_, i) => `<path d="M150 40V${i % 5 ? 33 : 20}" transform="rotate(${i * 6 - 90} 150 108)" opacity=".62"/>`).join('')}
    <path d="m150 1 3 9 9 3-9 3-3 9-3-9-9-3 9-3zM40 100l6 8-6 8-6-8zM260 100l6 8-6 8-6-8z" fill="currentColor"/></svg>
    ${gem('ruby')}${gem('emerald')}${gem('sapphire')}</div>`;
}

export function chip(c: Color, amount: number) {
  return `<span class="chip ${c}" aria-label="${amount} ${c}" title="${amount} ${c}">${amount}</span>`;
}

export const total = (t: Tokens) => colors.reduce((n, c) => n + t[c], 0);
export const costText = (cost: Cost) =>
  gems
    .filter((c) => cost[c])
    .map((c) => cost[c] + ' ' + c)
    .join(', ');
export const costs = (cost: Cost) =>
  gems
    .filter((c) => cost[c])
    .map((c) => chip(c, cost[c]))
    .join('');

export function card(id: number, affordable = false, preview = false) {
  const { points, bonus, cost, tier } = cardById(id);
  const tag = preview ? 'div' : 'button';
  return `<${tag} class="card ${bonus} ${affordable ? 'affordable' : ''}" data-card="${id}"
      aria-label="Level ${tier}, ${bonus} bonus, ${points} points. Costs ${costText(cost)}${affordable ? '. Affordable' : ''}">
    <span class="card-top"><b>${points || ''}</b>${gem(bonus)}</span>
    ${scene(id, tier)}
    <span class="costs">${costs(cost)}</span>
  </${tag}>`;
}

export function noble(id: number) {
  const { name, requirement } = nobleById(id);
  return `<button class="noble" data-noble="${id}" title="${name}" aria-label="${name}, 3 points, requires ${costText(requirement)}">
    <span class="crown">♛ <b>3</b></span><span class="costs">${costs(requirement)}</span></button>`;
}
