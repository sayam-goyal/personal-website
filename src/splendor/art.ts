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
  return `<svg class="jewel ${c}" role="img" aria-label="${toneName(c)}" viewBox="0 0 40 40">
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
  return `<span class="chip ${c}" aria-label="${amount} ${toneName(c)}" title="${amount} ${toneName(c)}">${amount}</span>`;
}

export const total = (t: Tokens) => colors.reduce((n, c) => n + t[c], 0);
export const costText = (cost: Cost) =>
  gems
    .filter((c) => cost[c])
    .map((c) => cost[c] + ' ' + toneName(c))
    .join(', ');
export const costs = (cost: Cost) =>
  gems
    .filter((c) => cost[c])
    .map((c) => chip(c, cost[c]))
    .join('');

export function card(id: number, affordable = false, preview = false) {
  const { points, bonus, cost, tier, name, avengers, time } = cardById(id);
  const tag = preview ? 'div' : 'button';
  return `<${tag} class="card ${bonus} ${affordable ? 'affordable' : ''}" data-card="${id}"
      aria-label="${name || ''} Level ${tier}, ${toneName(bonus)} bonus, ${points} points. Costs ${costText(cost)}${affordable ? '. Affordable' : ''}">
    <span class="card-top"><b>${points || ''}</b>${avengers ? '<em>' + avengers + 'A</em>' : ''}${time ? '<i title="Time stone">◆</i>' : ''}${gem(bonus)}</span>
    ${isMarvel() ? cosmos(id) + '<span class="hero-name">' + name + '</span>' : scene(id, tier)}
    <span class="costs">${costs(cost)}</span>
  </${tag}>`;
}

export function noble(id: number) {
  const { name, requirement } = nobleById(id);
  return `<button class="noble" data-noble="${id}" title="${name}" aria-label="${name}, 3 points, requires ${costText(requirement)}">
    <span class="crown">${isMarvel() ? '⌖' : '♛'} <b>3</b></span><span class="costs">${costs(requirement)}</span></button>`;
}

export const isMarvel = () => document.body.dataset.game === 'marvel';
export const toneName = (c: Color) =>
  isMarvel()
    ? {
        diamond: 'yellow',
        sapphire: 'blue',
        emerald: 'orange',
        ruby: 'red',
        onyx: 'purple',
        gold: 'wild',
      }[c]
    : c;

function cosmos(id: number) {
  const x = 24 + ((id * 17) % 52),
    y = 37 + ((id * 7) % 16);
  return `<svg class="cosmos" viewBox="0 0 120 106" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 ${Array.from({ length: 35 }, (_, i) => `<circle cx="${(id * 5 + i * 47) % 120}" cy="${(id + i * i * 17) % 85}" r="${i % 7 ? 0.5 : 1.2}" fill="#fff" opacity=".72"/>`).join('')}
 <g transform="translate(${x} ${y}) rotate(${id % 2 ? 22 : -25})">
 <circle r="28" fill="var(--tone)"/><path d="M-27 7Q-2 24 21-18A28 28 0 0 1-27 7" fill="#12112e" opacity=".7"/>
 <path d="M-26-8Q-78 10 0 11T26-8Q90 19 0 16T-26-8" fill="#feebc0"/>
 <path d="M-19-9Q-14-20 1-23" fill="none" stroke="#fff" stroke-width="3" opacity=".6"/></g>
 <path d="M0 94V63h7V52h4v9h6V45l7 8v17h6V59h11v6h8V51h4v-7h3v7h4v10h10v9h6V59h10v6h7V50h4V39h2v11h5v12h9V49h7v45" fill="#080e23"/>
 </svg>`;
}
