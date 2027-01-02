// Each symbol has its own viewBox so outlines and details scale with the card slots.
const egg =
  '<path d="M20 2C12 2 5 18 5 26a15 13 0 0 0 30 0C35 18 28 2 20 2Z" fill="url(#shell)" stroke="#7a583b" stroke-width=".7"/><path d="M12 20Q14 11 19 8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>';
const die = `<path d="M3 11Q3 8 6 7L19 2Q20 1 23 2L35 7Q38 8 38 11V27Q38 30 35 32L23 38Q20 40 17 38L5 32Q2 30 2 27Z" fill="#fdf6e8" stroke="#7e634c" stroke-width="1"/>
<path d="M3 10L20 17V38L5 31Q3 30 3 27Z" fill="#ebdec4"/><path d="M37 10L20 17V38L35 31Q37 30 37 27Z" fill="#ccbea7"/>
<g fill="none" stroke="#fff9e5" stroke-width="1.4"><path d="M3 10L20 17 37 10M20 17V38"/></g>
<g fill="#ad3a45"><ellipse cx="17" cy="10" rx="3.7" ry="2.2"/><ellipse cx="25" cy="9" rx="3.4" ry="2.1"/></g>
<path d="M17 10L20 5 25 9" fill="none" stroke="#6a6734"/>
<path d="M7 16Q14 19 13 25Q8 23 7 16M7 22Q10 22 13 27L11 20 16 21 14 30Q9 28 7 22" fill="#c98921"/>
<path d="M25 21L28 23Q32 16 35 18Q35 25 29 26L25 31Z" fill="#306c83"/><circle cx="33" cy="20" r=".85" fill="white"/>`;
const card = `<rect x="7" y="1" width="26" height="38" rx="2" fill="#fff9e9" stroke="#685b46" stroke-width="1.1"/><path fill="#8bbcb7" d="M9 3H31V37H9Z"/>
<path fill="#cfe0ce" d="M9 3H31L20 14ZM9 15L20 26 9 37ZM31 4L20 15 31 26ZM31 37H10L20 27Z"/>
<path fill="#357973" d="M10 20Q15 17 18 19L16 11Q22 14 23 17Q28 14 30 17L27 18Q25 22 22 23L24 30Q19 27 18 23Z"/>`;
const wild = ['#27695f', '#d39431', '#287d96', '#b64451', '#897776']
  .map(
    (color, i) =>
      `<path d="M20 20V2A18 18 0 0 1 37.12 14.44Z" transform="rotate(${72 * i} 20 20)" fill="${color}"/>`,
  )
  .join('');

function diamond(fill: string, content: string) {
  return `<path d="M20 .5 39.5 20 20 39.5 .5 20Z" fill="${fill}" stroke="#fff9df" stroke-width=".75"/>${content}`;
}
const forest = diamond(
  '#246447',
  `<g fill="white" stroke="#246447" stroke-width=".5">
<path d="M15 21h3l.6 10h-4.2Z"/><path d="M10 16a4 4 0 0 1 4-5q2-3 5 0a4 4 0 0 1 5 4q4 4-1 7H12q-5-2-2-6"/>
<path d="M23 23h2.8l.6 8h-4z"/><path d="M19 19q0-5 4-4 3-3 5.5 1 4 1 2 5 0 4-5 4h-4q-6-1-2.5-6"/></g>`,
);
const grassland = diamond(
  '#f3b308',
  '<path fill="#fff" d="M18 34Q16 25 11 14Q18 20 20 29Q20 16 16 8Q25 16 22 33L20 35ZM23 32Q22 20 29 13Q26 19 26 29Z"/>',
);
const wetland = diamond(
  '#126d9a',
  `<path stroke="white" stroke-width="1.6" fill="none" stroke-linecap="round" d="M7 16q4 2 7-2 6 6 12 0 3 4 7 2M7 20q4 2 7-2 6 6 12 0 3 4 7 2M7 24q4 2 7-2 6 6 12 0 3 4 7 2"/>`,
);
const play_a_bird = diamond(
  '#785686',
  `<path d="M11 16H22a3 3 0 1 0-3-3M7 20H27a3 3 0 1 1-3 3M5 24H15a3 3 0 1 1-3 3" stroke="#fff" fill="none" stroke-linecap="round" stroke-width="1.8"/>`,
);

const symbols: Record<string, string> = {
  forest,
  grassland,
  wetland,
  play_a_bird,
  egg,
  card,
  die,
  wild,
  arrow:
    '<path d="M4 20H35M23 8L35 20 23 32" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.4"/>',
};
const token = (name: string) =>
  `<svg class="piece ${name}Piece" aria-hidden="true" viewBox="0 0 40 40"><use href="#piece-${name}"/></svg>`;
const goods = ['die', 'egg', 'card'];
const swap = ['card', 'wild', 'egg'];
const tradeText = ['a bird card for a die', 'one food for an egg', 'an egg for a card'];
const habitats = ['forest', 'grassland', 'wetland'];
const sources = ['From birdfeeder', 'On your birds', 'From tray or deck'];
const badge = (name: string) =>
  `<svg class="biome" viewBox="0 0 40 40" aria-hidden="true"><use href="#piece-${name}"/></svg>`;

export function boardHeader() {
  return `<svg class="definitions" width="0" height="0" aria-hidden="true"><defs>
 <radialGradient id="shell" cx=".34" cy=".29" r=".77"><stop stop-color="#fff"/><stop offset=".62" stop-color="#fffdf3"/><stop offset="1" stop-color="#d5c4ae"/></radialGradient>
 ${Object.entries(symbols)
   .map(([name, shape]) => `<g id="piece-${name}">${shape}</g>`)
   .join('')}
 </defs></svg>
 <div class="columnCosts">${[0, 1, 1, 2, 2].map((n, j) => `<span aria-label="Column ${j + 1} costs ${n} eggs">${token('egg').repeat(n)}</span>`).join('')}</div>`;
}
export const playLabel = `${badge('play_a_bird')}Play a bird`;
export function rowLabel(j: number, action: string) {
  return `<span class="habitatTitle">${badge(habitats[j])}<b>${action}</b></span>
 <span class="sourceText">${sources[j]}</span>
 <span class="powerStrip">Then activate brown<br>powers, right to left</span>`;
}
export function benefit(j: number, k: number, action: string) {
  const amount = Math.floor(k / 2) + (j === 1 ? 2 : 1);
  const trade = k % 2;
  const label = `${action} · ${amount} ${j === 0 ? (amount === 1 ? 'die' : 'dice') : goods[j] + (amount > 1 ? 's' : '')}${trade ? ', optionally trade ' + tradeText[j] : ''}`;
  return `<span class="slotContent" role="img" aria-label="${label}" title="${label}">
 ${k < 5 ? badge(habitats[j]) : ''}
 <span class="benefit">${token(goods[j]).repeat(amount)}</span>
 ${trade ? `<span class="exchange">${token(swap[j])}${token('arrow')}${token(goods[j])}</span>` : ''}
 </span>`;
}
