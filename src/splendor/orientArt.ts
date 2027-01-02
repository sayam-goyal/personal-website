import type { Card } from './types';

// Original scenes for the two base-game expansions. Like the classic landscapes, they take
// their palette from the card, so one drawing reads differently in every gem color.
export function repeat(n: number, paint: (i: number) => string) {
  return Array.from({ length: n }, (_, i) => paint(i)).join('');
}
const svg = (body: string, flip = false) =>
  `<svg class="landscape" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g ${flip ? 'transform="translate(160 0) scale(-1 1)"' : ''}>${body}</g></svg>`;
// The five gem colors, for cards that can become any of them.
const spectrum = ['#f4f0e6', '#5a9dfa', '#41cf9d', '#fb6a75', '#5d5b86'];

const eaves = (x: number, y: number, w: number) =>
  `<path d="M${x - w} ${y}q${w * 0.55} -2 ${w * 0.72} -${w * 0.42}h${w * 0.56}q${w * 0.17} ${w * 0.4} ${w * 0.72} ${w * 0.42}l-3 4H${x - w + 3}Z"/>`;

// Level I, no color: lanterns over a night market. Worth two wilds when given up.
function market() {
  const lantern = (x: number, y: number, r: number, lit: string) =>
    `<g transform="translate(${x} ${y}) scale(${r})"><path d="M0-15V-9" stroke="var(--shadow)"/>
     <ellipse rx="10" ry="9" fill="${lit}"/><path d="M-6-7.200Q-10.500 0-6 7.200M6-7.200Q10.500 0 6 7.200M0-9V9" stroke="var(--land)" stroke-width=".9" fill="none" opacity=".55"/>
     <path d="M-4-10.500H4V-8H-4ZM-4 8H4V10.500H-4Z" fill="var(--shadow)"/><path d="M0 10.500V18" stroke="var(--ridge)" stroke-width="1.600"/></g>`;
  return svg(`<circle cx="118" cy="30" r="15" fill="var(--light)" opacity=".5"/>
    <g fill="var(--land)">${eaves(24, 56, 30)}<path d="M4 58H44V100H4Z"/>${eaves(140, 50, 34)}<path d="M116 52H164V100H116Z"/></g>
    <g fill="var(--light)" opacity=".85">${repeat(3, (i) => `<path d="M${10 + i * 11} 66h6v9h-6z"/>`)}${repeat(3, (i) => `<path d="M${124 + i * 12} 62h6v11h-6z"/>`)}</g>
    <path d="M-4 16Q40 44 80 34T166 12" stroke="var(--shadow)" fill="none"/>
    ${lantern(22, 41, 0.9, '#ffd98a')}${lantern(50, 53, 1.15, '#ff9d5c')}${lantern(80, 49, 1.35, '#ffe7a6')}${lantern(110, 43, 1, '#ff8a63')}${lantern(136, 33, 0.8, '#ffd98a')}
    <g transform="translate(80 79)"><path d="M-35-4L-28-14H28L35-4Z" fill="var(--shadow)"/>
    ${repeat(5, (i) => `<path d="M${-35 + i * 14}-4h7q0 5-3.500 5t-3.500-5Z" fill="var(--light)"/>`)}
    <path d="M-29 1H29V24H-29Z" fill="var(--shadow)"/><path d="M-32 7H32V11H-32Z" fill="var(--ridge)"/>
    ${repeat(3, (i) => repeat(3 - (i % 2), (k) => `<ellipse cx="${-15 + i * 15}" cy="${5.5 - k * 2.6}" rx="5" ry="1.900" fill="#ffd269" stroke="#8a5a2a" stroke-width=".6"/>`))}</g>`);
}

// Level I, copies a color: a folding fan with a leaf for every gem.
function fan(id: number) {
  const leaves = 11;
  const at = (i: number, r: number) => {
    const a = Math.PI + (Math.PI * i) / leaves;
    return `${(80 + Math.cos(a) * r).toFixed(1)} ${(82 + Math.sin(a) * r).toFixed(1)}`;
  };
  return svg(
    `${repeat(5, (row) => repeat(10, (i) => `<g transform="translate(${i * 20 - 10 + (row % 2) * 10} ${66 + row * 8})" fill="none" stroke="var(--light)" opacity=".26"><circle r="10"/><circle r="6.500"/><circle r="3"/></g>`))}
    <circle cx="80" cy="82" r="66" fill="var(--light)" opacity=".16"/>
    ${repeat(leaves, (i) => `<path d="M${at(i, 24)}L${at(i, 60)}A60 60 0 0 1 ${at(i + 1, 60)}L${at(i + 1, 24)}Z" fill="${spectrum[(i + id) % 5]}"/><path d="M${at(i + 0.5, 24)}L${at(i + 0.5, 60)}L${at(i + 1, 60)}L${at(i + 1, 24)}Z" fill="#1c1838" opacity=".2"/>`)}
    ${repeat(leaves + 1, (i) => `<path d="M80 82L${at(i, 60)}" stroke="#f9e3b4" stroke-width="1.100"/>`)}
    <path d="M${at(0, 52)}A52 52 0 0 1 ${at(leaves, 52)}" stroke="#fff3cf" stroke-width="1.400" fill="none" opacity=".8"/>
    <circle cx="80" cy="82" r="4.500" fill="#f9e3b4"/><path d="M80 86q-7 7-3 15M80 86q6 8 2 15" stroke="#f9a9a0" stroke-width="1.800" fill="none"/>`,
    id % 2 === 1,
  );
}

// Level II, double bonus: two koi circling one pond.
function koi(id: number) {
  const fish = (a: number) => `<g transform="rotate(${a} 80 52) translate(80 24)">
    <path d="M-26 9Q-10-10 14-3Q25 0 31 8Q20 14 8 14Q-10 16-26 9Z" fill="var(--light)"/>
    <path d="M-26 9Q-38 5-43-5Q-38 9-46 17Q-35 17-26 9Z" fill="var(--light)" opacity=".8"/>
    <path d="M-12-1Q-3-8 7-4Q10 2 3 6Q-8 8-12-1ZM14-1Q23 1 26 7Q19 8 14 5Z" fill="var(--tone)"/>
    <path d="M-22 7Q-17 3-13 7Q-17 12-22 10Z" fill="var(--tone)"/>
    <path d="M4 13Q4 23-6 25Q-4 17-5 14ZM1-4Q-3-14-13-15Q-9-8-9-2Z" fill="var(--light)" opacity=".7"/>
    <circle cx="24" cy="5.500" r="1.500" fill="var(--shadow)"/></g>`;
  const pad = (x: number, y: number, s: number, a: number) =>
    `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M0 0L11-7A13 11 0 1 0 12 4Z" fill="var(--land)"/><path d="M0 0L-11-3M0 0L-6 8M0 0L4 10" stroke="var(--ridge)" opacity=".7"/></g>`;
  return svg(
    `<path d="M0 0H160V100H0Z" fill="var(--ridge)" opacity=".5"/>
    ${repeat(4, (i) => `<ellipse cx="80" cy="52" rx="${26 + i * 17}" ry="${19 + i * 12}" fill="none" stroke="var(--light)" opacity="${0.42 - i * 0.08}"/>`)}
    ${fish(id * 21)}${fish(id * 21 + 180)}
    ${pad(16, 82, 1.25, 12)}${pad(146, 22, 1, 150)}${pad(140, 90, 0.85, 220)}${pad(28, 20, 0.7, 80)}
    <g transform="translate(18 74)">${repeat(5, (i) => `<path transform="rotate(${i * 36 - 72})" d="M0 0Q-4-7 0-13Q4-7 0 0" fill="var(--light)"/>`)}</g>`,
    id % 2 === 1,
  );
}

// Level II, copies a color and brings a free card: a treasure ship under patchwork sails.
function ship(id: number) {
  const sail = (x: number, y: number, w: number, h: number, k: number) =>
    `<g transform="translate(${x} ${y})"><path d="M0 ${h + 8}V-5" stroke="var(--shadow)" stroke-width="2"/>
    ${repeat(5, (i) => `<path d="M${-w * (0.62 + i * 0.07)} ${(h / 5) * i}Q${w * 0.3} ${(h / 5) * i - 3} ${w * (0.66 + i * 0.1)} ${(h / 5) * i + 1}L${w * (0.76 + i * 0.1)} ${(h / 5) * (i + 1) + 1}Q${w * 0.3} ${(h / 5) * (i + 1) - 3} ${-w * (0.69 + i * 0.07)} ${(h / 5) * (i + 1)}Z" fill="${spectrum[(i + k + id) % 5]}" stroke="var(--shadow)" stroke-width=".8"/>`)}</g>`;
  return svg(
    `<circle cx="122" cy="34" r="17" fill="var(--light)" opacity=".85"/>
    <path d="M0 62Q26 48 52 59T112 54T160 60V100H0Z" fill="var(--ridge)" opacity=".7"/>
    ${sail(48, 33, 17, 33, 0)}${sail(84, 16, 24, 50, 2)}${sail(116, 36, 14, 28, 4)}
    <path d="M26 66Q34 72 46 71H112Q126 70 138 57L134 78Q128 88 112 89H52Q34 88 26 66Z" fill="var(--shadow)"/>
    <path d="M31 73Q40 77 52 76H112Q124 75 135 67" stroke="var(--light)" fill="none" stroke-width="1.400" opacity=".7"/>
    ${repeat(3, (i) => `<path d="M${58 + i * 14} 62h11v9h-11z" fill="${spectrum[(i * 2 + id) % 5]}" stroke="var(--shadow)"/><path d="M${63.5 + i * 14} 62v9" stroke="var(--shadow)" stroke-width=".8"/>`)}
    ${repeat(3, (r) => `<path d="M-6 ${86 + r * 6}${repeat(12, () => 'q7-5 14 0')}" fill="none" stroke="var(--light)" opacity="${0.5 - r * 0.12}"/>`)}`,
    id % 2 === 0,
  );
}

// Level III with a free level II card: a crane above flooded terraces.
function crane(id: number) {
  const wing = `<path d="M0 0Q-16-24-46-27Q-36-20-34-17Q-44-17-50-13Q-40-11-35-8Q-43-6-46-1Q-24 1-8 8Z" fill="#fffaf0"/>
    <path d="M-46-27Q-36-20-34-17Q-44-17-50-13Q-40-11-35-8Q-43-6-46-1L-37-3Q-31-8-28-13Q-32-21-46-27Z" fill="var(--shadow)"/>`;
  return svg(
    `<circle cx="80" cy="34" r="25" fill="var(--light)" opacity=".92"/>
    <path d="M0 46L24 34 44 43 70 30 98 44 122 33 160 48V100H0Z" fill="var(--ridge)" opacity=".8"/>
    ${repeat(5, (i) => `<path d="M${-20 - i * 6} ${62 + i * 9}Q${30 + i * 9} ${46 + i * 9} ${84 + (i % 2) * 20} ${60 + i * 8.5}T${180} ${56 + i * 9}V110H-20Z" fill="${i % 2 ? 'var(--shadow)' : 'var(--land)'}"/><path d="M${-20 - i * 6} ${62 + i * 9}Q${30 + i * 9} ${46 + i * 9} ${84 + (i % 2) * 20} ${60 + i * 8.5}T180 ${56 + i * 9}" fill="none" stroke="var(--light)" stroke-width="1.500" opacity=".65"/>`)}
    <g transform="translate(82 44) rotate(${-8 + (id % 3) * 7})">${wing}<g transform="scale(-.9 1) rotate(-10)">${wing}</g>
    <path d="M-7 5Q0-3 8 3Q20-4 27-15L31-16Q26 1 12 11Q2 15-7 5Z" fill="#fffaf0"/>
    <path d="M26-15Q30-20 34-16L43-14L33-13Z" fill="var(--shadow)"/><circle cx="30.500" cy="-17" r="2.300" fill="#e8505b"/>
    <path d="M-6 8L-27 21M-3 11L-22 25" stroke="var(--shadow)" stroke-width="1.700"/></g>`,
    id % 2 === 1,
  );
}

// Level III paid for with cards: a river dragon guarding its pearl.
function dragon(id: number) {
  const body = 'M150 92Q126 98 122 78T96 62Q74 64 74 80T50 92Q26 92 26 70T48 42Q60 36 60 26T76 15';
  return svg(
    `<circle cx="108" cy="34" r="19" fill="var(--light)" opacity=".28"/>
    ${repeat(3, (i) => `<path d="M${[6, 112, 64][i]} ${[26, 62, 98][i]}q2-9 11-8q5-9 15-4q11-3 13 7q8 0 8 7H${[2, 108, 60][i]}q0-3 4-2Z" fill="var(--light)" opacity=".3"/>`)}
    <path d="${body}" fill="none" stroke="var(--shadow)" stroke-width="20" stroke-linecap="round"/>
    <path d="${body}" fill="none" stroke="var(--land)" stroke-width="16" stroke-linecap="round"/>
    <path d="${body}" fill="none" stroke="var(--tone)" stroke-width="15" stroke-dasharray="3.200 3.400" opacity=".75"/>
    <path d="${body}" fill="none" stroke="var(--light)" stroke-width="3" stroke-dasharray="2 5" transform="translate(-4 1)" opacity=".8"/>
    <g transform="translate(78 16)"><path d="M-12-7Q0-17 16-10Q33-9 36 0Q31 6 19 5Q14 13 1 12Q-11 9-12-7Z" fill="var(--land)" stroke="var(--shadow)" stroke-width="1.500"/>
    <path d="M14 5Q24 9 33 4L30 10Q20 13 11 10Z" fill="var(--light)"/>
    <path d="M-5-10Q-14-17-25-14M1-13Q-5-24-17-25" stroke="var(--light)" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M-10-3Q-22-2-25 7Q-15 4-9 6Q-16 11-14 18Q-6 11 1 12Z" fill="var(--light)" opacity=".85"/>
    <path d="M33-2Q46-5 50 4M31 3Q43 6 43 15" stroke="var(--light)" stroke-width="1.500" fill="none"/>
    <circle cx="14" cy="-3" r="3.600" fill="#fff6d5"/><circle cx="15" cy="-3" r="1.700" fill="#1a1428"/><circle cx="32" cy="-3" r="1" fill="#1a1428"/></g>
    <g transform="translate(124 44)"><circle r="9.500" fill="var(--tone)"/><circle r="9.500" fill="none" stroke="var(--edge)" stroke-width="1.500"/><circle cx="-3" cy="-3" r="3" fill="#fff" opacity=".85"/>
    ${repeat(6, (i) => `<path transform="rotate(${i * 60 + 15})" d="M0-13Q3-17 0-21Q-3-17 0-13" fill="var(--light)"/>`)}</g>`,
    id % 2 === 1,
  );
}

export function orientScene(card: Card) {
  if (card.bonus === 'none') return market();
  if (card.toll) return dragon(card.id);
  if (card.quantity) return koi(card.id);
  if (card.claim === 2) return crane(card.id);
  return card.claim ? ship(card.id) : fan(card.id);
}

// --- Cities: one skyline per tile, each with its own light ---------------------------------
type Skyline = [sky: string, glow: string, far: string, near: string, lit: string, body: string];
const windows = (x: number, y: number, n: number, gap: number, h = 5) =>
  repeat(n, (i) => `<path d="M${x + i * gap} ${y}v-${h}q1.500-3 3 0v${h}z"/>`);
const skylines: Record<string, Skyline> = {
  Madrid: [
    '#a8404a',
    '#ffc178',
    '#8a3144',
    '#471e36',
    '#ffe3a1',
    `<g fill="var(--near)"><path d="M28 80V44H172V80ZM24 44L30 38H170L176 44Z"/>${[44, 156].map((x) => `<path d="M${x - 9} 44V22H${x + 9}V44ZM${x - 11} 22L${x} 6L${x + 11} 22Z"/><path d="M${x - 0.7} 7V-2h1.400V7z"/>`).join('')}
    <path d="M84 38V28H116V38ZM82 28Q84 11 100 11T118 28Z"/><path d="M99 12V2h2v10z"/></g>
    <g fill="var(--lit)">${windows(34, 56, 12, 11.2)}${windows(38, 34, 2, 7, 4)}${windows(150, 34, 2, 7, 4)}<path d="M92 80V66q8-9 16 0v14Z"/></g>
    <path d="M28 62H172" stroke="var(--far)" stroke-width="2"/><g fill="var(--far)">${repeat(11, (i) => `<path d="M${33 + i * 13} 80v-9q4-5 8 0v9z"/>`)}</g>`,
  ],
  Amboise: [
    '#3f7ea3',
    '#fbe6c0',
    '#6a9db0',
    '#2c4a63',
    '#fff5d6',
    `<path d="M0 66Q50 60 100 66T200 64V84H0Z" fill="var(--far)"/>
    <g fill="#e9ddc4"><path d="M40 66V36H160V66Z"/>${[34, 66, 134, 168].map((x, i) => `<path d="M${x - 9} 68V${i % 3 ? 26 : 32}H${x + 9}V68Z"/>`).join('')}</g>
    <g fill="var(--near)">${[34, 66, 134, 168].map((x, i) => `<path d="M${x - 11} ${i % 3 ? 26 : 32}L${x} ${i % 3 ? 2 : 11}L${x + 11} ${i % 3 ? 26 : 32}Z"/>`).join('')}<path d="M76 36L84 22H116L124 36Z"/>${windows(38 - 5, 48, 1, 9)}${windows(64, 42, 1, 9)}${windows(132, 42, 1, 9)}${windows(166, 48, 1, 9)}${windows(82, 50, 4, 11)}${windows(82, 62, 4, 11)}</g>
    <path d="M0 72Q40 68 80 72T160 71T200 72V84H0Z" fill="var(--near)" opacity=".7"/><path d="M20 77h34m30-3h40m16 4h34" stroke="var(--lit)" opacity=".7"/>`,
  ],
  Timbuktu: [
    '#d98a45',
    '#ffe2a0',
    '#c77a3e',
    '#7a4427',
    '#ffdf9a',
    `<path d="M0 62Q50 50 100 60T200 56V84H0Z" fill="var(--far)"/>
    <g fill="#a9663a"><path d="M26 80V50H174V80Z"/>${[46, 100, 154].map((x, i) => `<path d="M${x - 15} 80L${x - 10} ${i === 1 ? 14 : 28}Q${x} ${i === 1 ? 4 : 18} ${x + 10} ${i === 1 ? 14 : 28}L${x + 15} 80Z"/>`).join('')}
    ${repeat(13, (i) => `<path d="M${29 + i * 11.7} 51q2.500-9 5 0z"/>`)}</g>
    <g stroke="var(--near)" stroke-width="1.700">${[46, 100, 154].map((x, i) => repeat(i === 1 ? 6 : 4, (k) => `<path d="M${x - 8 - k} ${(i === 1 ? 24 : 36) + k * 9}h-5M${x + 8 + k} ${(i === 1 ? 24 : 36) + k * 9}h5M${x - 2} ${(i === 1 ? 24 : 36) + k * 9}h4"/>`)).join('')}</g>
    <path d="M94 80V68q6-7 12 0v12Z" fill="var(--near)"/>
    <g fill="var(--near)"><path d="M14 80Q16 60 12 46l3-1Q20 62 18 80Z"/>${repeat(6, (i) => `<path transform="translate(13 46) rotate(${i * 36 - 92})" d="M0 0Q10-7 19 1Q9-2 0 0"/>`)}</g>`,
  ],
  Delhi: [
    '#3d8c80',
    '#fbe2b6',
    '#4f9a7f',
    '#6f2f33',
    '#ffeccb',
    `<path d="M0 64Q24 50 44 62T92 58T150 60T200 58V84H0Z" fill="var(--far)"/>
    <g fill="#b9544a"><path d="M36 80V46H164V80Z"/><path d="M30 80H170V84H30Z"/></g>
    <g fill="#f6e8d5"><path d="M72 46V38H128V46ZM74 38Q70 18 100 9Q130 18 126 38Z"/><path d="M99 10V-1h2v11z"/>${[46, 154].map((x) => `<path d="M${x - 9} 46v-7h18v7ZM${x - 9} 39q2-12 9-13q7 1 9 13z"/>`).join('')}</g>
    <g fill="var(--near)"><path d="M90 80V60q10-13 20 0v20Z"/>${[46, 66, 126, 146].map((x) => `<path d="M${x} 62V54q4.500-6 9 0v8ZM${x} 78V70q4.500-6 9 0v8Z"/>`).join('')}</g>
    <path d="M36 49H164M84 80V53H116V80" stroke="#f6e8d5" stroke-width="1.500" fill="none"/>`,
  ],
  Samarkand: [
    '#274a86',
    '#f9cf98',
    '#4a6ba3',
    '#1c2c55',
    '#ffe9b8',
    `<path d="M0 66L30 52 64 62 120 50 168 62 200 54V84H0Z" fill="var(--far)"/>
    <g fill="#d9b178"><path d="M62 80V14H118V80Z"/>${[40, 140].map((x) => `<path d="M${x - 4} 80L${x - 3} 18H${x + 3}L${x + 4} 80ZM${x - 6} 18V13H${x + 6}V18Z"/>`).join('')}<path d="M140 80V52H186V80Z"/></g>
    <path d="M143 52Q138 28 163 20Q188 28 183 52Z" fill="#37b3b6"/><g stroke="#1f7f8f" fill="none">${repeat(4, (i) => `<path d="M${150 + i * 9} 52Q${150 + i * 9} 30 163 21"/>`)}</g><path d="M162 21V11h2v10z" fill="#d9b178"/>
    <path d="M70 80V44Q90 18 110 44V80Z" fill="var(--near)"/><path d="M78 80V52Q90 36 102 52V80Z" fill="#37b3b6"/>
    <path d="M65 17H115V76M65 17V76" stroke="#2c8fa3" stroke-width="2.500" stroke-dasharray="3 2" fill="none"/>
    <g fill="var(--lit)">${[40, 140].map((x) => repeat(5, (i) => `<path d="M${x - 2.5} ${26 + i * 11}l2.500-3 2.500 3-2.500 3z"/>`)).join('')}</g>`,
  ],
  Seoul: [
    '#1c2a57',
    '#c98aa6',
    '#3a4a80',
    '#171a38',
    '#ffd98f',
    `<circle cx="152" cy="20" r="11" fill="#fff2cf"/><path d="M0 60L34 28 58 48 92 20 128 50 164 34 200 58V84H0Z" fill="var(--far)"/><path d="M92 20l-11 9 6 1 5-4 7 6 3-4zM34 28l-8 8 7-2 8 4z" fill="#dfe6f5"/>
    <g fill="var(--near)"><path d="M38 84V68H162V84Z"/><path d="M28 50Q50 47 56 36H144Q150 47 172 50L168 56H32ZM44 28Q64 25 70 14H130Q136 25 156 28L152 33H48Z"/></g>
    <path d="M52 56H148V68H52ZM62 33H138V37H62Z" fill="#a33a46"/><path d="M52 60H148" stroke="#3fa58a" stroke-width="2.500"/>
    <g fill="var(--lit)">${repeat(3, (i) => `<path d="M${64 + i * 28} 84V76q8-7 16 0v8Z"/>`)}${repeat(7, (i) => `<path d="M${59 + i * 12.5} 62h6v6h-6z"/>`)}</g>
    <path d="M28 50Q50 47 56 36H144Q150 47 172 50M44 28Q64 25 70 14H130Q136 25 156 28" stroke="#6d7bb3" stroke-width="1.500" fill="none"/>`,
  ],
  Krakow: [
    '#3b6a9c',
    '#f4dccf',
    '#7d9cbf',
    '#5b2b2b',
    '#ffe8b0',
    `<path d="M0 62L26 54 50 60 84 50 130 58 200 50V84H0Z" fill="var(--far)"/>
    <g fill="#b5573f"><path d="M70 80V22H92V80ZM108 80V34H130V80ZM88 80V46H112V80Z"/></g>
    <g fill="var(--near)"><path d="M68 22L74 14H88L94 22ZM76 14L81-6 86 14ZM106 34L112 26H126L132 34ZM113 26Q113 17 119 15Q125 17 125 26ZM88 46L100 30 112 46Z"/>${[72, 90].map((x) => `<path d="M${x - 1} 14l1-9 1 9z"/>`).join('')}</g>
    <g fill="var(--lit)">${windows(75, 38, 2, 8, 8)}${windows(75, 56, 2, 8, 8)}${windows(113, 50, 2, 8, 8)}${windows(113, 66, 2, 8, 8)}<path d="M96 80V62q4-8 8 0v18Z"/></g>
    <g fill="#e6d3bd"><path d="M134 80V60H198V80ZM6 80V62H62V80Z"/></g><g fill="var(--near)">${repeat(5, (i) => `<path d="M${138 + i * 12} 80V70q4-5 8 0v10zM${10 + i * 11} 80V70q3.500-5 7 0v10z"/>`)}<path d="M131 60L140 50H192L200 60ZM2 62L10 52H58L65 62Z"/></g>
    <g fill="#fff">${repeat(16, (i) => `<circle cx="${(i * 37 + 9) % 200}" cy="${(i * 23 + 5) % 62}" r="${i % 3 ? 0.8 : 1.3}"/>`)}</g>`,
  ],
};
export function skyline(name: string) {
  const [sky, glow, far, near, lit, body] = skylines[name];
  return `<svg class="skyline" viewBox="0 0 200 84" preserveAspectRatio="xMidYMax slice" aria-hidden="true" style="--far:${far};--near:${near};--lit:${lit};background:linear-gradient(${sky},${glow} 78%)"><circle cx="100" cy="46" r="34" fill="${glow}" opacity=".5"/>${body}</svg>`;
}

// --- Trading posts: small emblems that stay readable at 20px ---------------------------------
const emblems = [
  // Balkh: three blue domes
  [
    '#2b7c9c',
    '<path d="M6 36V25h8v11zM18 36V21h12v15zM34 36V25h8v11z" fill="#e8d6ae"/><path d="M5 25q1-9 5-11q4 2 5 11zM16 21Q17 8 24 5Q31 8 32 21ZM33 25q1-9 5-11q4 2 5 11z" fill="#7fe0ea"/><path d="M22 36v-7q2-3 4 0v7z" fill="#1b4358"/>',
  ],
  // Alexandria: a lighthouse throwing its beam
  [
    '#2f5fa8',
    '<path d="M24 11L44 5V17Z" fill="#ffe9a0" opacity=".75"/><path d="M18 36L20 18h8l2 18zM19 16h10v-5H19zM18 10L24 5l6 5z" fill="#f4e5c8"/><path d="M19.500 23h9l.5 4H19z" fill="#d85b52"/><path d="M4 38q5-5 10 0t10 0t10 0t10 0v6H4z" fill="#9fd4f5"/>',
  ],
  // Lhasa: a palace on a ridge with prayer flags
  [
    '#7a4a86',
    '<path d="M2 40L16 24 22 29 33 17 46 38V44H2Z" fill="#4c2c5c"/><path d="M12 28l2-9h20l2 9z" fill="#fff5e6"/><path d="M19 19v-8h10v8z" fill="#b8434a"/><path d="M17 11h14l-3-4h-8z" fill="#f2c14e"/><path d="M4 12Q24 20 44 8" stroke="#fff" stroke-width=".8" fill="none"/><path d="M8 13.500l3 .9-1 3.500zM38 11l3-1.400-.6 4z" fill="#6ad0a5"/><path d="M15 23h3v3h-3zM22 23h4v3h-4zM30 23h3v3h-3z" fill="#4c2c5c"/>',
  ],
  // Merv: a camel crossing the dunes
  [
    '#c07a35',
    '<circle cx="35" cy="13" r="6" fill="#ffe6a3"/><path d="M0 38q12-9 24-3t24-4v17H0z" fill="#8a4c22"/><path d="M10 36l1-11q-3-2-2-6q3 1 5 1q3-8 7-1q2 1 3 0q3-8 7 0q1 2 1 5l4-2-1-5q0-3 4-3l4 1-1 2-3 .5q0 7-5 9l-1 9h-2l-1-8H16l-2 8.500z" fill="#4a2513"/>',
  ],
  // Xi'an: a gate tower flying a pennant
  [
    '#a33b46',
    '<path d="M7 38V28h34v10zM12 24v-4h24v4z" fill="#f0d9ae"/><path d="M4 28q6-1 8-5h24q2 4 8 5zM9 20q5-1 7-5h16q2 4 7 5z" fill="#3c1c2c"/><path d="M20 38v-5q4-4 8 0v5z" fill="#3c1c2c"/><path d="M24 15V4l10 3-9 3v5z" fill="#ffd25e"/>',
  ],
];
export function emblem(post: number) {
  const [fill, body] = emblems[post];
  return `<svg class="emblem" viewBox="0 0 48 48" aria-hidden="true"><defs><clipPath id="post${post}"><circle cx="24" cy="24" r="21"/></clipPath></defs><circle cx="24" cy="24" r="22.500" fill="#f6ddb0"/><g clip-path="url(#post${post})"><path d="M0 0H48V48H0Z" fill="${fill}"/>${body}</g><circle cx="24" cy="24" r="21" fill="none" stroke="#7a5630"/></svg>`;
}

export const fort = `<svg class="fort" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 22V10H3.500V5H7v2h3V5h4v2h3V5h3.500v5H19v12h-5v-5q-2-2.500-4 0v5Z" fill="var(--seat)" stroke="#0b151c" stroke-width="1.300" stroke-linejoin="round"/><path d="M5.500 10.700h13" stroke="#0b151c" opacity=".5"/></svg>`;
