import { repeat } from './orientArt';

// Original emblems for the counterfeiters' guild: one contraption per card, drawn in the same
// violet glass and brass. Each sits in a 120 x 70 box with room for a price at the lower left.
const dyes: Record<string, [string, string]> = {
  diamond: ['#f4f0e6', '#b9b3a2'],
  sapphire: ['#5a9dfa', '#2b5fae'],
  emerald: ['#41cf9d', '#1e8266'],
  ruby: ['#fb6a75', '#a93246'],
  onyx: ['#5c5d78', '#2b2c40'],
  pearl: ['#ffd7e4', '#d28ca6'],
};
const glass = '#b07cf0';
const brass = '#e9bd6a';
const ink = '#1c1030';

const gemCut = (x: number, y: number, r: number, c: string, d: string) =>
  `<g transform="translate(${x} ${y}) scale(${r})"><path d="M-10-4L-5-10H5L10-4L0 10Z" fill="${c}" stroke="${ink}" stroke-width="1"/><path d="M-10-4H10L0 10Z" fill="${d}" opacity=".55"/><path d="M-10-4L-3-4L0 10M10-4L3-4L0 10M-3-4L-5-10M3-4L5-10" stroke="#fff" stroke-width=".7" opacity=".65" fill="none"/></g>`;
const shard = (x: number, y: number, r: number, a = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${a}) scale(${r})"><path d="M-4 9L-6-4 0-11 6-3 4 9Z" fill="${glass}" stroke="#f0e0ff" stroke-width=".9"/><path d="M0-11L-1 9H4L6-3Z" fill="#6c3bb5" opacity=".55"/><path d="M-4-3L-2 5" stroke="#fff" stroke-width="1.200" opacity=".8"/></g>`;
const glow = (x: number, y: number, r: number, c: string) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity=".2"/><circle cx="${x}" cy="${y}" r="${r * 0.68}" fill="${c}" opacity=".22"/>`;

// A retort drips dye over a pane of glass.
const dye = (color: string) => {
  const [c, d] = dyes[color];
  return `${glow(74, 46, 25, c)}<path d="M36 12H50V24Q62 30 62 42Q62 56 46 56T30 42Q30 30 42 24" fill="#fff" opacity=".14"/><path d="M32 41Q39 36 46 41T60 41Q61 54 46 54T32 41Z" fill="${c}"/>
  <path d="M40 10V23Q30 29 30 42Q30 56 46 56T62 42Q62 34 56 29L76 24Q80 24 80 29V31" fill="none" stroke="#f0e0ff" stroke-width="2" stroke-linejoin="round"/><path d="M38 10H52" stroke="${brass}" stroke-width="3.500" stroke-linecap="round"/><path d="M52 11V21L75 18Q86 18 86 30V31" fill="none" stroke="#f0e0ff" stroke-width="2"/>
  <path d="M83 34q-4 6 0 8q4-2 0-8" fill="${c}" stroke="${d}" stroke-width=".8"/>${gemCut(83, 54, 1.15, c, d)}<path d="M34 60L39 53M58 60L53 53M31 61H61" stroke="${brass}" stroke-width="2.500" stroke-linecap="round"/>`;
};

const contraptions: (() => string)[] = [
  ...['diamond', 'sapphire', 'emerald', 'ruby', 'onyx'].map((c) => () => dye(c)),
  // Prism: one beam in, five colors out
  () =>
    `<path d="M0 30L46 36" stroke="#fff" stroke-width="3.500" opacity=".9"/>${['diamond', 'sapphire', 'emerald', 'ruby', 'onyx'].map((c, i) => `<path d="M66 35L122 ${10 + i * 12}V${22 + i * 12}Z" fill="${dyes[c][0]}" opacity=".9"/>`).join('')}<path d="M56 10L80 54H32Z" fill="${glass}" opacity=".9" stroke="#f0e0ff" stroke-width="2" stroke-linejoin="round"/><path d="M56 10L63 54H80Z" fill="#6c3bb5" opacity=".5"/><path d="M50 27L42 42" stroke="#fff" stroke-width="2.500" opacity=".7" stroke-linecap="round"/>`,
  // Crucible: three casts from one pour
  () =>
    `${glow(44, 26, 24, '#ff9c5b')}<path d="M26 14H62L56 36Q44 43 32 36Z" fill="#54406a" stroke="${brass}" stroke-width="2"/><ellipse cx="44" cy="15" rx="17" ry="4.500" fill="${glass}"/><ellipse cx="44" cy="15" rx="11" ry="2.600" fill="#f4e2ff"/><path d="M62 14L70 18Q66 30 68 44" stroke="${glass}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M38 64H114V54H38Z" fill="#3a2b4d"/>${[50, 76, 102].map((x, i) => gemCut(x, 50, 1, dyes[['ruby', 'ruby', 'ruby'][i]][0], dyes.ruby[1])).join('')}<path d="M36 6q4 4 0 8M46 3q4 5 0 9M56 6q4 4 0 8" stroke="#fff" opacity=".45" fill="none"/>`,
  // False Oyster: a shell with a glass bead
  () =>
    `${glow(68, 38, 26, '#ffd7e4')}<path d="M36 40Q40 8 68 8T100 40Q84 48 68 48T36 40Z" fill="#8fa2c9"/>${repeat(7, (i) => `<path d="M68 48L${42 + i * 8.7} ${i === 0 || i === 6 ? 24 : 12}" stroke="#5f719c" stroke-width="1.700"/>`)}<path d="M36 42Q68 30 100 42Q96 62 68 62T36 42Z" fill="#e9d9ef"/><path d="M36 42Q68 30 100 42Q68 54 36 42Z" fill="#b9a5cf"/><circle cx="68" cy="42" r="9.500" fill="#ffeaf2"/><circle cx="68" cy="42" r="9.500" fill="none" stroke="${glass}" stroke-width="1.500"/><circle cx="64.500" cy="38.500" r="3" fill="#fff"/>`,
  // Forged Seal: one stamp, two impressions
  () =>
    `<path d="M26 20Q66 12 108 22V60Q66 52 26 60Z" fill="#f1dcb0"/><path d="M36 30h44M36 37h34M36 44h40" stroke="#b08e5c" stroke-width="1.700"/><circle cx="88" cy="40" r="11" fill="#c0395a"/><circle cx="88" cy="40" r="7" fill="none" stroke="#f0a6b4" stroke-width="1.300"/><circle cx="72" cy="50" r="11" fill="#8f2c9c"/><circle cx="72" cy="50" r="7" fill="none" stroke="#e5b1f2" stroke-width="1.300"/><path d="M69 50h6M72 47v6M85 40h6M88 37v6" stroke="#fff" stroke-width="1.500"/><g transform="translate(98 14) rotate(28)"><path d="M-5 0H5L7 14H-7Z" fill="${brass}"/><circle cy="-4" r="6.500" fill="#7a4a2c"/></g>`,
  // Stopped Clock: a pick through the works
  () =>
    `${glow(66, 35, 30, glass)}<circle cx="66" cy="36" r="24" fill="${brass}"/><circle cx="66" cy="36" r="20" fill="#fbf1da"/>${repeat(12, (i) => `<path transform="rotate(${i * 30} 66 36)" d="M66 18v${i % 3 ? 2.5 : 5}" stroke="${ink}" stroke-width="1.700"/>`)}<path d="M66 36L58 25M66 36L79 33" stroke="${ink}" stroke-width="2.800" stroke-linecap="round"/><path d="M61 6h10v6H61z" fill="${brass}"/><path d="M92 58L62 30" stroke="#c7c9dd" stroke-width="3.500" stroke-linecap="round"/><path d="M104 69L89 55" stroke="#7a3f9a" stroke-width="7" stroke-linecap="round"/><path d="M36 20A34 34 0 0 1 48 8M36 20l-1-8M36 20l8-2" stroke="${glass}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  // Magpie: off with a stone in its beak
  () =>
    `<path d="M18 62Q60 54 114 62" stroke="#5a3d2b" stroke-width="4" fill="none"/><path d="M40 56L10 66L36 46Z" fill="#26325c"/><path d="M36 48Q46 22 70 24Q84 26 84 40Q80 56 58 57Q42 57 36 48Z" fill="#f4f1ff"/><path d="M34 50Q46 26 72 32Q66 48 44 52Z" fill="#26325c"/><path d="M40 48Q52 36 66 36M44 50Q56 42 64 42" stroke="#6c82d8" stroke-width="1.700" fill="none"/><circle cx="80" cy="25" r="11.500" fill="#1c2240"/><circle cx="83" cy="22" r="3.200" fill="#fff"/><circle cx="84" cy="22" r="1.700" fill="${ink}"/><path d="M90 22L104 26L90 30Z" fill="#33364d"/>${gemCut(106, 31, 0.72, glass, '#6c3bb5')}<path d="M58 57v6m8-7v6" stroke="${brass}" stroke-width="2.200"/>`,
  // Court Painter: a crown taking shape on the canvas
  () =>
    `<path d="M46 66L60 10H64L78 66M62 12V4" stroke="#7a5230" stroke-width="3" fill="none"/><path d="M34 12H92V52H34Z" fill="#fbf1da" stroke="${brass}" stroke-width="3"/><circle cx="63" cy="35" r="9" fill="#e2a98a"/><path d="M50 52Q50 42 63 42T76 52Z" fill="#8f2c9c"/><path d="M53 28L51 16L58 22L63 14L68 22L75 16L73 28Z" fill="${brass}" stroke="#a5742c"/><path d="M60 36h1m5 0h1" stroke="${ink}" stroke-width="2" stroke-linecap="round"/><path d="M96 40L80 22" stroke="#b98248" stroke-width="3" stroke-linecap="round"/><path d="M80 22l-5-5 7 1z" fill="${glass}"/><ellipse cx="100" cy="54" rx="13" ry="9" fill="#a8763f"/>${[
      ['#fb6a75', 93, 51],
      ['#5a9dfa', 100, 48],
      ['#41cf9d', 107, 52],
      [glass, 103, 58],
    ]
      .map(([c, x, y]) => `<circle cx="${x}" cy="${y}" r="2.600" fill="${c}"/>`)
      .join('')}`,
  // Hidden Lining: a cloak with pockets nobody counts
  () =>
    `<path d="M30 66Q34 24 54 10H78Q98 24 102 66Z" fill="#3b2a5c"/><path d="M54 10H78Q92 24 95 66H37Q40 24 54 10Z" fill="#7d4bb0"/><path d="M66 10V66" stroke="#3b2a5c" stroke-width="1.500"/><path d="M54 10Q66 22 78 10L74 4H58Z" fill="${brass}"/>${[
      [44, 32],
      [74, 32],
      [42, 50],
      [74, 50],
    ]
      .map(
        ([x, y]) =>
          `<path d="M${x} ${y}h15v10q-7 5-15 0z" fill="#532f80" stroke="#c9a0f0" stroke-dasharray="2 1.500"/>`,
      )
      .join(
        '',
      )}${shard(51, 30, 0.75, -10)}${shard(82, 30, 0.75, 14)}${shard(49, 48, 0.75, 8)}${shard(81, 48, 0.75, -12)}`,
  // Spyglass: three cards, one in focus
  () =>
    `${[
      [56, -14, '#5a4a8c'],
      [84, 12, '#5a4a8c'],
    ]
      .map(
        ([x, a, c]) =>
          `<path transform="rotate(${a} ${x} 34)" d="M${+x - 11} 18h22v32h-22z" fill="${c}" stroke="#d8c6f5" stroke-width="1.300"/>`,
      )
      .join(
        '',
      )}<path d="M59 12H83V48H59Z" fill="#fbf1da" stroke="${brass}" stroke-width="1.700"/>${gemCut(71, 30, 0.95, glass, '#6c3bb5')}<g transform="translate(38 46) rotate(-32)"><path d="M-26-6H0V6H-26Z" fill="#7a4a2c"/><path d="M0-8H18V8H0Z" fill="${brass}"/><path d="M18-10H24V10H18Z" fill="#c99640"/><path d="M24-9L58-20V20L24 9Z" fill="#fff6cf" opacity=".28"/></g>`,
  // Crown Mold: two crowns cast at once
  () =>
    `<path d="M16 58H110V66H16Z" fill="#3a2b4d"/>${[40, 84].map((x, i) => `<g transform="translate(${x} 40)">${glow(0, 2, 20, brass)}<path d="M-16 16L-19-10L-8 0L0-15L8 0L19-10L16 16Z" fill="${brass}" stroke="#a5742c" stroke-width="1.500" stroke-linejoin="round"/><path d="M-16 10H16" stroke="#a5742c" stroke-width="2"/><circle cx="0" cy="3" r="3.300" fill="${i ? '#5a9dfa' : glass}"/><circle cx="-10" cy="5" r="2" fill="#fb6a75"/><circle cx="10" cy="5" r="2" fill="#41cf9d"/><circle cy="-15" r="2.200" fill="#fff6cf"/></g>`).join('')}<path d="M58 8Q62 24 62 40" stroke="#ffd98a" stroke-width="3" stroke-dasharray="5 3" fill="none"/>`,
  // Smuggler's Trunk: five cards under a false bottom
  () =>
    `${repeat(5, (i) => `<path transform="rotate(${-34 + i * 17} 66 62)" d="M57 8H75V36H57Z" fill="${['#5a9dfa', '#41cf9d', '#fbf1da', '#fb6a75', glass][i]}" stroke="${ink}" stroke-width="1.300"/>`)}<path d="M28 36H104V64H28Z" fill="#8a5630"/><path d="M28 36H104V44H28Z" fill="#a8703f"/><path d="M40 36V64M92 36V64" stroke="${brass}" stroke-width="4"/><path d="M60 40H72V52H60Z" fill="${brass}"/><circle cx="66" cy="45" r="2" fill="${ink}"/><path d="M66 46v4" stroke="${ink}" stroke-width="1.700"/><path d="M28 58H104" stroke="#5c3519" stroke-width="1.500" stroke-dasharray="4 3"/>`,
  // Trick Mirror: one stone, two reflections
  () =>
    `${glow(78, 32, 28, '#bfe6ff')}<path d="M78 4Q104 6 104 32T78 60T52 32T78 4Z" fill="${brass}"/><path d="M78 9Q99 11 99 32T78 55T57 32T78 9Z" fill="#cfe9f7"/><path d="M78 9Q99 11 99 32T78 55Z" fill="#a9cfe6"/>${gemCut(70, 33, 0.8, dyes.emerald[0], dyes.emerald[1])}${gemCut(87, 33, 0.8, dyes.emerald[0], dyes.emerald[1])}<path d="M75 60h6l2 8h-10z" fill="#c99640"/><path d="M66 18L62 28" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>${gemCut(32, 48, 1.05, dyes.emerald[0], dyes.emerald[1])}`,
];
export const contraption = (id: number) =>
  `<svg class="contraption" viewBox="0 0 120 70" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${contraptions[id]()}</svg>`;

// The glassware token.
export const glassToken = `<svg class="jewel glass" role="img" aria-label="glass" viewBox="0 0 40 40"><path d="M7 36L4 19 11 12 14 21 17 4 25 9 26 20 31 14 37 22 33 36Z" fill="#a66bf0" stroke="#efdcff" stroke-width="1.500" stroke-linejoin="round"/><path d="M17 4L19 36H26L26 20 25 9ZM31 14L30 36H33L37 22Z" fill="#5f2fa8" opacity=".6"/><path d="M4 19L11 12 13 36H7Z" fill="#d2b0ff" opacity=".65"/><path d="M14 8l1.200 4.800L20 14l-4.800 1.200L14 20l-1.200-4.800L8 14l4.800-1.200Z" fill="#fff" opacity=".92"/></svg>`;

// Royals as carved cameos: a pale profile on colored stone, told apart by what they wear.
type Cameo = [stone: string, wear: string];
const profile =
  'M50 92Q46 78 38 74Q24 72 22 88L20 96H78V90Q66 84 64 74Q70 74 72 69Q71 66 73 64Q72 62 74 60Q72 57 76 54Q74 49 71 44Q72 34 64 27Q52 18 40 24Q28 31 30 47Q30 60 38 68Q42 76 40 80Z';
const cameos: Cameo[] = [
  // The original four
  ['#a8414a', '<path d="M30 30L26 10L38 19L48 6L56 18L68 9L68 30Q48 20 30 30Z"/>'],
  [
    '#2f6f9a',
    '<path d="M28 40Q22 14 50 12Q74 12 72 32Q50 22 40 32Q34 40 36 58Q24 56 28 40Z"/><circle cx="62" cy="16" r="5"/>',
  ],
  [
    '#3c8a68',
    '<path d="M26 36Q30 16 52 16Q70 18 72 34L66 32Q50 24 34 36Z"/><path d="M34 20Q20 10 14 22Q26 20 30 28ZM44 15Q34 2 24 8Q36 10 40 18Z"/>',
  ],
  [
    '#7b4a9c',
    '<path d="M24 38Q40 26 74 34L72 26Q62 8 44 12Q26 18 24 38Z"/><path d="M70 30Q88 20 84 4Q72 10 66 24Z"/>',
  ],
  // Drawn by The Counterfeiters
  [
    '#b5533c',
    '<path d="M30 34Q34 16 52 17Q70 20 72 36Q54 26 42 36Q36 52 42 70Q44 82 24 96H10Q16 60 30 34Z"/><path d="M40 25q14-8 30 4" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="1 4" stroke-linecap="round"/><circle cx="39" cy="62" r="3.500"/>',
  ],
  [
    '#4b4a86',
    '<path d="M12 96Q10 40 32 20Q50 6 70 20L76 40Q62 24 48 30Q36 38 40 62Q44 80 36 96Z"/>',
  ],
  [
    '#c07d2c',
    '<path d="M24 42Q16 22 36 12Q58 4 74 18Q78 28 72 36Q50 28 34 44Z"/><path d="M26 34Q46 16 74 24M28 42Q46 24 73 31" stroke="var(--stone)" stroke-width="2" fill="none"/><path d="M26 40Q16 56 22 78Q30 62 34 44Z"/>',
  ],
  [
    '#2c7a80',
    '<path d="M30 34Q32 18 50 17Q66 17 72 32Q54 26 40 36Z"/><path d="M44 18Q36 6 48 0Q64-2 62 8Q60 18 52 18Z"/><path d="M62 74Q70 82 66 92Q56 86 56 74Z"/>',
  ],
  [
    '#8a5a34',
    '<path d="M22 60Q12 28 38 16Q62 8 74 28L74 38Q58 26 44 36Q38 50 44 66Q56 78 70 76L66 92Q40 96 26 82Z"/><path d="M28 54Q28 32 50 22M34 72Q46 84 64 82" stroke="var(--stone)" stroke-width="1.700" fill="none"/>',
  ],
  [
    '#4c6fae',
    '<path d="M22 44Q6 18 36 8Q66 0 80 18Q84 34 72 38Q50 26 32 46Z"/><path d="M26 34Q40 12 72 16M28 42Q48 22 76 28" stroke="var(--stone)" stroke-width="2" fill="none"/><path d="M52 72Q62 76 70 72Q74 88 62 98Q48 92 48 78Z"/>',
  ],
  [
    '#b03a5e',
    '<path d="M28 44Q20 26 34 18Q36 4 52 4Q68 6 66 18Q74 24 72 36Q52 24 40 38Q34 52 34 60Q22 56 28 44Z"/><path d="M30 12L18 2M66 12L80 2" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="18" cy="2" r="3"/><circle cx="80" cy="2" r="3"/>',
  ],
  [
    '#9a7a1f',
    '<path d="M30 36L32 24H70L72 36Q50 28 30 36ZM34 22L37 12H65L68 22ZM40 10L44 1H58L62 10ZM47-1L51-10 55-1Z"/>',
  ],
];
export function cameo(id: number) {
  const [stone, wear] = cameos[id];
  return `<svg class="cameo" viewBox="0 0 100 112" aria-hidden="true" style="--stone:${stone}"><defs><clipPath id="cameo${id}"><ellipse cx="50" cy="56" rx="42" ry="50"/></clipPath></defs>
  <ellipse cx="50" cy="56" rx="48" ry="55" fill="#d9a84f"/><ellipse cx="50" cy="56" rx="48" ry="55" fill="none" stroke="#fff0c2" stroke-width="2" stroke-dasharray="1 5" stroke-linecap="round"/><ellipse cx="50" cy="56" rx="42" ry="50" fill="${stone}"/><ellipse cx="42" cy="40" rx="30" ry="34" fill="#fff" opacity=".1"/>
  <g clip-path="url(#cameo${id})" transform="translate(4 16) scale(.92)"><path d="${profile}" fill="#fdf3e2"/><path d="M62 47q4-2 7 0" stroke="${stone}" stroke-width="2" fill="none" opacity=".75"/><path d="M66 66q3 1 6 0" stroke="${stone}" stroke-width="1.500" opacity=".6"/><g fill="#ffe0ae" color="#ffe0ae">${wear}</g></g></svg>`;
}
