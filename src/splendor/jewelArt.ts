import type { DuelCard } from './duelData';
import { repeat } from './orientArt';

// Sixteen pieces of jewelry for the Duel cards. Each card role has its own piece, so a key
// always steals and a watch always means another turn. Stones take the card's color.
const gold = '#f3cf86';
const deep = '#9c6a2c';
const light = '#fff3cd';

const cut = (x: number, y: number, r: number, spin = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${spin}) scale(${r / 10})"><path d="M0-10L7-7L10 0L7 7L0 10L-7 7L-10 0L-7-7Z" fill="var(--tone)" stroke="var(--edge)" stroke-width="1.300"/><path d="M0-10L7-7L10 0H0Z" fill="#fff" opacity=".5"/><path d="M0 10L-7 7L-10 0H0Z" fill="#050a14" opacity=".28"/><path d="M0-5.500L4-4L5.500 0L4 4L0 5.500L-4 4L-5.500 0L-4-4Z" fill="var(--tone)" opacity=".85"/><path d="M-6-4L-3-7" stroke="#fff" stroke-width="1.800" stroke-linecap="round"/></g>`;
const drop = (x: number, y: number, r: number) =>
  `<g transform="translate(${x} ${y}) scale(${r / 10})"><path d="M0-12Q9 1 9 5A9 9 0 0 1-9 5Q-9 1 0-12Z" fill="var(--tone)" stroke="var(--edge)" stroke-width="1.300"/><path d="M0-12Q9 1 9 5L0 5Z" fill="#fff" opacity=".4"/><path d="M-9 5A9 9 0 0 0 0 14V5Z" fill="#050a14" opacity=".25"/><path d="M-4 1Q-5 5-3 8" stroke="#fff" stroke-width="1.700" fill="none" stroke-linecap="round"/></g>`;
const bead = (x: number, y: number, r: number, fill = gold) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${deep}" stroke-width=".6"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.3}" fill="#fff" opacity=".9"/>`;
const pearl = (x: number, y: number, r: number) => bead(x, y, r, '#fff1f4');
// Metal is one shape stroked three times: shadow, body and shine.
const wire = (d: string, w = 4) =>
  `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d}" stroke="${deep}" stroke-width="${w + 1.6}"/><path d="${d}" stroke="${gold}" stroke-width="${w}"/><path d="${d}" stroke="${light}" stroke-width="${w * 0.28}" transform="translate(${-w * 0.14} ${-w * 0.2})" opacity=".9"/></g>`;
const plate = (d: string) =>
  `<path d="${d}" fill="${gold}" stroke="${deep}" stroke-width="1.200" stroke-linejoin="round"/>`;
const chain = (d: string) =>
  `<path d="${d}" fill="none" stroke="${deep}" stroke-width="2.600"/><path d="${d}" fill="none" stroke="${light}" stroke-width="1.700" stroke-dasharray="2.400 1.600" stroke-linecap="round"/>`;

const pieces = {
  signet: () =>
    `${wire('M50 29a17 17 0 1 0 .1 0', 5)}${plate('M36 27L41 12H59L64 27L50 35Z')}${cut(50, 21, 10.5)}${bead(37, 31, 2)}${bead(63, 31, 2)}`,
  studs: () =>
    [32, 68]
      .map(
        (x, i) =>
          `${wire(`M${x} 6q${i ? 6 : -6} 0 ${i ? 6 : -6} 7`, 1.6)}${cut(x, 20, 8.5, i * 22)}${chain(`M${x} 29V38`)}${drop(x, 49, 9)}`,
      )
      .join(''),
  bangle: () =>
    `${wire('M22 34a28 17 0 0 1 56 0', 4)}${wire('M22 34a28 17 0 0 0 56 0', 7)}${repeat(5, (i) => bead(30 + i * 10, 46 + [0, 3.6, 5, 3.6, 0][i], 1.5, light))}${cut(40, 50, 8)}${cut(60, 50, 8, 22)}${bead(50, 51.5, 2.4)}`,
  watch: () =>
    `${chain('M58 9Q84 2 96 20')}${wire('M50 8a4.500 4.500 0 1 0 .1 0', 2)}<circle cx="50" cy="39" r="23" fill="${gold}" stroke="${deep}" stroke-width="1.500"/><circle cx="50" cy="39" r="18.500" fill="#fff8e6"/>${repeat(12, (i) => `<path transform="rotate(${i * 30} 50 39)" d="M50 23v${i % 3 ? 2 : 4}" stroke="#4a3520" stroke-width="1.500"/>`)}<path d="M50 39V27M50 39L59 44" stroke="#33221a" stroke-width="2.300" stroke-linecap="round"/>${cut(50, 39, 5)}${bead(50, 15.5, 3.2)}`,
  pendant: () =>
    `${chain('M6 0Q22 24 50 26Q78 24 94 0')}${plate('M50 20L66 30V46L50 60L34 46V30Z')}<path d="M50 24L62.500 32V44.500L50 55L37.500 44.500V32Z" fill="${deep}" opacity=".5"/>${cut(50, 40, 12.5)}${bead(50, 22, 2.6)}${bead(50, 60, 2.2)}`,
  chalice: () =>
    `${plate('M30 10H70Q70 34 54 37V50L66 58H34L46 50V37Q30 34 30 10Z')}<ellipse cx="50" cy="10.500" rx="20" ry="4" fill="#7a2c3d" stroke="${light}" stroke-width="1.300"/>${[36.5, 50, 63.5].map((x, i) => cut(x, i === 1 ? 25 : 22.5, i === 1 ? 6 : 4.5)).join('')}<path d="M36 55H64" stroke="${light}" stroke-width="1.400"/>${bead(50, 43, 3.4)}`,
  key: () =>
    `<g transform="rotate(-34 50 36)">${wire('M44 36H86M76 36V46M84 36V44', 4)}${wire('M28 22a14 14 0 1 0 .1 0', 4)}${cut(28, 36, 9)}${bead(45, 36, 3)}</g>${repeat(3, (i) => bead([20, 84, 78][i], [14, 52, 60][i], 1.3, light))}`,
  bow: () =>
    `${plate('M50 36Q30 8 12 16Q6 36 14 52Q32 58 50 36Q68 58 86 52Q94 36 88 16Q70 8 50 36Z')}<path d="M50 36Q32 16 18 21M50 36Q32 50 19 47M50 36Q68 16 82 21M50 36Q68 50 81 47" stroke="${deep}" stroke-width="1.200" fill="none"/>${cut(28, 34, 11)}${cut(72, 34, 11, 22)}${pearl(50, 36, 5)}${wire('M47 42L40 60M53 42L60 60', 2.4)}`,
  diadem: () =>
    `${wire('M14 50Q50 64 86 50', 5)}${wire('M18 48Q24 30 32 46Q40 14 50 44Q60 14 68 46Q76 30 82 48', 2.6)}${cut(50, 24, 8)}${cut(32, 34, 5.5)}${cut(68, 34, 5.5)}${repeat(5, (i) => pearl(26 + i * 12, [54.5, 56.8, 57.5, 56.8, 54.5][i], 2.4))}${bead(50, 12.5, 2.3)}`,
  medallion: () =>
    `${chain('M4 2Q20 22 36 26M96 2Q80 22 64 26')}${[16, 84].map((x) => cut(x, 15, 4.5)).join('')}<path d="M34 24L26 62L36 57L42 64L48 36M66 24L74 62L64 57L58 64L52 36" fill="#8f2f45" stroke="#d9708a" stroke-width=".8"/>${repeat(12, (i) => `<path transform="rotate(${i * 30} 50 36)" d="M50 14L54 24H46Z" fill="${gold}" stroke="${deep}" stroke-width=".7"/>`)}<circle cx="50" cy="36" r="14.500" fill="${gold}" stroke="${deep}"/>${cut(50, 36, 10.5)}`,
  butterfly: () =>
    `${[1, -1]
      .map(
        (s) =>
          `<g transform="translate(50 0) scale(${s} 1)">${plate('M3 34Q12 4 38 8Q48 22 30 36Q40 46 30 58Q12 60 3 40Z')}<path d="M7 33Q14 12 34 14Q38 24 24 33Z" fill="var(--tone)" stroke="var(--edge)"/><path d="M7 39Q18 36 27 42Q28 52 22 53Q11 52 7 39Z" fill="var(--tone)" opacity=".75" stroke="var(--edge)"/>${pearl(37, 13, 2.3)}${pearl(28, 55, 2)}</g>`,
      )
      .join(
        '',
      )}${wire('M50 26V54', 4)}${wire('M48 24Q44 12 38 12M52 24Q56 12 62 12', 1.3)}${cut(50, 25, 4.5)}`,
  casket: () =>
    `${plate('M18 32H82V60H18Z')}<path d="M18 32Q20 10 50 10T82 32Z" fill="#7a3a52" stroke="${gold}" stroke-width="2.500"/><path d="M26 30Q30 17 50 17T74 30" fill="none" stroke="${light}" stroke-width="1" opacity=".7"/><path d="M22 36H78V56H22Z" fill="#8f4560"/>${repeat(3, (i) => cut(32 + i * 18, 46, i === 1 ? 7.5 : 5.5))}${pearl(30, 31, 3.4)}${pearl(38, 31.5, 3)}${pearl(66, 31.5, 3.4)}${bead(50, 31, 3.6)}${repeat(2, (i) => bead(22 + i * 56, 61.5, 2.6))}`,
  crown: () =>
    `<path d="M20 46Q24 20 50 16T80 46Z" fill="#7d2540"/>${wire('M20 46Q20 18 50 12Q80 18 80 46M50 12V46M35 46Q34 24 50 12Q66 24 65 46', 2.8)}${plate('M15 44H85L82 60H18Z')}<path d="M17 47.500H83M19 57H81" stroke="${deep}" stroke-width="1"/>${cut(50, 52, 7)}${cut(32, 52, 5)}${cut(68, 52, 5)}${pearl(23, 52, 2.4)}${pearl(41, 52, 2)}${pearl(59, 52, 2)}${pearl(77, 52, 2.4)}${plate('M50 1L52.500 5H57V9H52.500L50 13L47.500 9H43V5H47.500Z')}`,
  collar: () =>
    `${chain('M8 2Q16 20 24 26M92 2Q84 20 76 26')}${wire('M14 10Q22 40 50 44T86 10', 2.4)}${wire('M10 20Q20 52 50 56T90 20', 2.4)}${[
      [20, 25, 6],
      [32.5, 38, 7.5],
      [50, 45, 10],
      [67.5, 38, 7.5],
      [80, 25, 6],
    ]
      .map(([x, y, r], i) => cut(x, y, r, i * 11))
      .join(
        '',
      )}${drop(50, 63, 5)}${pearl(25.5, 32.5, 2)}${pearl(40.5, 43.5, 2)}${pearl(59.5, 43.5, 2)}${pearl(74.5, 32.5, 2)}`,
  astrolabe: () =>
    `${wire('M50 11a25 25 0 1 0 .1 0', 3)}${wire('M50 11Q28 36 50 61Q72 36 50 11', 1.8)}${wire('M25 36Q50 22 75 36Q50 50 25 36', 1.8)}${wire('M31 18L69 54', 1.6)}${cut(50, 36, 9)}${bead(31, 18, 3)}${bead(69, 54, 3)}${bead(50, 8, 3.4)}${repeat(8, (i) => `<path transform="rotate(${i * 45 + 22} 50 36)" d="M50 10v4" stroke="${light}" stroke-width="1.300"/>`)}`,
  regalia: () =>
    `<g transform="rotate(38 50 36)">${wire('M50 4V72', 4)}${plate('M50-9L58 2L50 12L42 2Z')}${cut(50, 2, 6)}${bead(50, 15, 3.5)}${bead(50, 58, 3)}</g><circle cx="60" cy="42" r="17" fill="${gold}" stroke="${deep}" stroke-width="1.300"/><path d="M47 33Q52 26 60 26" stroke="${light}" stroke-width="2.600" fill="none" stroke-linecap="round"/>${wire('M43 42Q60 50 77 42M60 25V34', 2.6)}${cut(60, 46, 6)}${plate('M60 12L62 17H67V21H62L60 26L58 21H53V17H58Z')}`,
};

const first = ['signet', 'studs', 'bangle', 'watch', 'pendant'] as const;
const second = ['key', 'bow', 'diadem', 'medallion'] as const;
function pieceFor({ id, tier, bonus, crowns, effect }: DuelCard): keyof typeof pieces {
  if (bonus === 'none') return (['chalice', 'casket', 'regalia'] as const)[tier - 1];
  if (tier === 1) return bonus === 'wild' ? first[[0, 4, 1, 2][id - 25]] : first[id % 5];
  if (tier === 2)
    return bonus === 'wild' ? (crowns ? 'diadem' : 'butterfly') : second[(id - 30) % 4];
  return effect === 'extra' ? 'astrolabe' : crowns ? 'crown' : 'collar';
}
// Every piece rests on velvet under a soft lamp.
export const ornament = (card: DuelCard) =>
  `<svg class="duel-ornament" viewBox="0 0 100 74" aria-hidden="true"><ellipse cx="50" cy="62" rx="34" ry="6" fill="#03060c" opacity=".35"/>${pieces[pieceFor(card)]()}</svg>`;
