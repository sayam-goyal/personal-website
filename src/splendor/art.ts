import { habitat } from './creatureArt';
import { scene } from './scenery';
import { orientScene } from './orientArt';
import { cardById, nobleById } from './data';
import {
  colors,
  gems,
  type Card,
  type Color,
  type Cost,
  type GemColor,
  type Tokens,
} from './types';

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

// Glimmerwilds trades in charms: a blossom, a drop, a sun, a flame, a night star and the moon.
const petals = (n: number, d: string, turn = 0) =>
  Array.from(
    { length: n },
    (_, i) => `<path transform="rotate(${(360 * i) / n + turn} 20 20)" d="${d}"/>`,
  ).join('');
const charms: Record<Color, string> = {
  diamond: `<g fill="var(--tone)" stroke="var(--edge)">${petals(5, 'M20 20Q9 15 13 6Q17 2 20 6Q23 2 27 6Q31 15 20 20Z')}</g><circle cx="20" cy="20" r="4.500" fill="#ffe27a"/>`,
  sapphire: `<path d="M20 2Q34 19 34 26A14 13 0 0 1 6 26Q6 19 20 2Z" fill="var(--tone)" stroke="var(--edge)" stroke-width="1.500"/><path d="M12 25Q12 32 19 34" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".85"/>`,
  emerald: `<g fill="var(--tone)" stroke="var(--edge)">${petals(10, 'M16.500 11L20 1L23.500 11Z')}</g><circle cx="20" cy="20" r="10.500" fill="var(--tone)" stroke="var(--edge)" stroke-width="1.500"/><circle cx="17" cy="17" r="3.500" fill="#fff" opacity=".8"/>`,
  ruby: `<path d="M21 2Q20 11 28 16Q35 22 32 30Q28 38 20 38T8 29Q6 20 13 14Q13 20 17 21Q14 10 21 2Z" fill="var(--tone)" stroke="var(--edge)" stroke-width="1.300"/><path d="M21 20Q27 26 25 31Q23 35 20 35T15 30Q15 26 21 20Z" fill="#ffd774"/>`,
  onyx: `<circle cx="20" cy="20" r="17" fill="var(--tone)" stroke="var(--edge)" stroke-width="1.500"/><path d="M20 6L23 17L34 20L23 23L20 34L17 23L6 20L17 17Z" fill="#fff3c9"/><circle cx="30" cy="11" r="1.300" fill="#fff"/><circle cx="10" cy="29" r="1" fill="#fff"/>`,
  gold: `<circle cx="20" cy="20" r="17" fill="var(--tone)" stroke="var(--edge)" stroke-width="1.500"/><circle cx="14" cy="15" r="4" fill="#b79be0" opacity=".55"/><circle cx="26" cy="23" r="5.500" fill="#b79be0" opacity=".5"/><circle cx="16" cy="29" r="2.500" fill="#b79be0" opacity=".5"/><path d="M8 15Q12 6 21 6" stroke="#fff" stroke-width="2.500" fill="none" stroke-linecap="round" opacity=".85"/>`,
};

export function gem(c: Color) {
  if (isWilds())
    return `<svg class="jewel ${c}" role="img" aria-label="${toneName(c)}" viewBox="0 0 40 40">${charms[c]}</svg>`;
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

// A stone that can become any color, cut from all five.
export const anyGem = `<svg class="jewel any" role="img" aria-label="any color you own" viewBox="0 0 40 40">${[
  '#f4f0e6',
  '#5a9dfa',
  '#41cf9d',
  '#fb6a75',
  '#55567a',
]
  .map(
    (fill, i) =>
      `<path transform="rotate(${i * 72} 20 20)" d="M20 20L9 5Q20-2 31 5Z" fill="${fill}" stroke="#fff" stroke-width=".8"/>`,
  )
  .join('')}<circle cx="20" cy="20" r="6" fill="#fff8df"/></svg>`;

// The stones in a card's corner. Once paired, a copied color shows as that color.
export function bonusIcons({ bonus, quantity = 1 }: Card, pair?: GemColor) {
  if (pair) return gem(pair);
  if (bonus === 'wild') return anyGem;
  return gem(bonus === 'none' ? 'gold' : bonus).repeat(bonus === 'none' ? 2 : quantity);
}
const level = (n: number) => 'I'.repeat(n);
export function bonusText({ bonus, quantity = 1 }: Card) {
  if (bonus === 'wild') return 'Copies a color you own';
  if (bonus === 'none') return 'Two one-time wilds';
  return `+${quantity} ${toneName(bonus)}`;
}
// What a special card does, in a sentence. Ordinary cards have nothing to add.
export function power(c: Card) {
  if (c.bonus === 'none')
    return 'It has no color. Give it up during a later purchase to spend two extra wilds.';
  if (c.toll) return `Costs two of your ${toneName(c.toll)} cards instead of gems.`;
  if (c.quantity && c.orient)
    return 'A double discount that still counts as one card for nobles, cities and posts.';
  if (c.orient && c.claim)
    return `${c.bonus === 'wild' ? 'Pair it with a color you own, then take' : 'Take'} a face-up level ${level(c.claim)} card for free.`;
  if (c.bonus === 'wild') return 'Pair it with a color you own. It keeps that color for good.';
  return '';
}

function face(c: Card, wide: boolean) {
  if (c.creature !== undefined) return habitat(c.creature, wide);
  if (c.orient) return orientScene(c);
  return isMarvel() ? cosmos(c.id) : scene(c.id, c.tier);
}

export function card(
  id: number,
  affordable = false,
  preview = false,
  { extra = '', cls = '', pair }: { extra?: string; cls?: string; pair?: GemColor } = {},
) {
  const c = cardById(id);
  const { points, bonus, cost, tier, name, avengers, time, grows, toll } = c;
  const tag = preview ? 'div' : 'button';
  const price = toll
    ? `<i class="give ${toll}" title="Give up two ${toneName(toll)} cards"></i>`.repeat(2)
    : costs(cost) + (cost.gold ? chip('gold', cost.gold) : '');
  const special = tier > 3 || !!toll;
  return `<${tag} class="card ${pair ?? bonus} ${affordable ? 'affordable' : ''} ${cls}" data-card="${id}"
      aria-label="${name ? name + '. ' : ''}Level ${tier}, ${bonusText(c)}, ${points} points. ${toll ? power(c) : 'Costs ' + costText(cost) + (cost.gold ? `, ${cost.gold} ${toneName('gold')}` : '')}${affordable ? '. Affordable' : ''}">
    <span class="card-top"><b>${points || ''}</b>${avengers ? '<em>' + avengers + 'A</em>' : ''}${time ? '<i title="Time stone">◆</i>' : ''}${grows ? `<span class="grows ${grows.color}" title="Grows with ${grows.amount} ${toneName(grows.color)} bonuses">▲${grows.amount}</span>` : ''}<span class="stones">${bonusIcons(c, pair)}</span></span>
    ${face(c, cls.includes('wide'))}${special ? '<span class="foil"></span>' : ''}
    ${isMarvel() ? `<span class="hero-name">${name}</span>` : c.creature !== undefined ? `<span class="creature-name">${name}</span>` : ''}
    ${c.claim ? `<span class="perk" title="${power(c)}">+${level(c.claim)}</span>` : ''}
    <span class="costs">${price}</span>${extra}
  </${tag}>`;
}

export function noble(id: number) {
  const { name, requirement } = nobleById(id);
  return `<button class="noble" data-noble="${id}" title="${name}" aria-label="${name}, 3 points, requires ${costText(requirement)}">
    <span class="crown">${isMarvel() ? '⌖' : '♛'} <b>3</b></span><span class="costs">${costs(requirement)}</span></button>`;
}

const game = () => document.body.dataset.game;
export const isMarvel = () => game() === 'marvel';
export const isWilds = () => game() === 'wilds';
const marvelTones: Record<Color, string> = {
  diamond: 'yellow',
  sapphire: 'blue',
  emerald: 'orange',
  ruby: 'red',
  onyx: 'purple',
  gold: 'wild',
};
const wildsTones: Record<Color, string> = {
  diamond: 'blossom',
  sapphire: 'tide',
  emerald: 'sun',
  ruby: 'ember',
  onyx: 'dusk',
  gold: 'moon',
};
export const toneName = (c: Color) => (isMarvel() ? marvelTones[c] : isWilds() ? wildsTones[c] : c);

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
