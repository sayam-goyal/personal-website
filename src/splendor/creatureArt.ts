import { repeat } from './orientArt';

// Glimmerwilds creatures, all original. Fifteen families are each drawn by one function that
// takes a stage from 0 to 2, so a creature visibly grows up. Ten loners stand alone.
// Every body sits in a 120 x 100 box with its feet near y = 86.
type Hue = { body: string; dark: string; pale: string; pop: string; line: string };
const hues: Record<string, Hue> = {
  sun: { body: '#f7b733', dark: '#c77a1c', pale: '#fff0bd', pop: '#ff7f4d', line: '#6a3b12' },
  tide: { body: '#4fa8ee', dark: '#2767b4', pale: '#dcf3ff', pop: '#ffd76b', line: '#12345f' },
  ember: { body: '#ee5b49', dark: '#a92f35', pale: '#ffe2c6', pop: '#ffc24a', line: '#571522' },
  blossom: { body: '#f78db4', dark: '#c9507f', pale: '#ffe6f0', pop: '#8be0c4', line: '#6d1f45' },
  dusk: { body: '#5d5690', dark: '#35305f', pale: '#d9cdf7', pop: '#ffcf70', line: '#1a1634' },
};
const order = ['sun', 'tide', 'ember', 'blossom', 'dusk'] as const;

const eye = (x: number, y: number, r = 3.4, lid = false) =>
  lid
    ? `<path d="M${x - r} ${y}q${r} ${r * 1.1} ${r * 2} 0" fill="none" stroke="#1b1530" stroke-width="1.700" stroke-linecap="round"/>`
    : `<circle cx="${x}" cy="${y}" r="${r}" fill="#1b1530"/><circle cx="${x + r * 0.32}" cy="${y - r * 0.36}" r="${r * 0.38}" fill="#fff"/><circle cx="${x - r * 0.35}" cy="${y + r * 0.4}" r="${r * 0.18}" fill="#fff" opacity=".8"/>`;
const blush = (x: number, y: number, c = '#ff8d8d') =>
  `<ellipse cx="${x}" cy="${y}" rx="3.400" ry="2" fill="${c}" opacity=".55"/>`;
const smile = (x: number, y: number, w = 3) =>
  `<path d="M${x - w} ${y}q${w} ${w * 0.9} ${w * 2} 0" fill="none" stroke="#1b1530" stroke-width="1.300" stroke-linecap="round"/>`;
const ground = (w: number, y = 87) =>
  `<ellipse cx="60" cy="${y}" rx="${w}" ry="4" fill="#0b1020" opacity=".3"/>`;
const spark = (x: number, y: number, s: number, c: string) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M0-5Q.8-.8 5 0Q.8 .8 0 5Q-.8 .8-5 0Q-.8-.8 0-5" fill="${c}"/>`;
const petal = (x: number, y: number, a: number, l: number, w: number, c: string, extra = '') =>
  `<path transform="translate(${x} ${y}) rotate(${a})" d="M0 0Q${-w} ${-l * 0.55} 0 ${-l}Q${w} ${-l * 0.55} 0 0" fill="${c}" ${extra}/>`;

type Paint = (stage: number, h: Hue) => string;
const families: Paint[] = [
  // Lantern snail: the shell becomes a lighthouse lamp.
  (s, h) => {
    const r = [17, 23, 28][s];
    const cy = 84 - r - s * 3;
    return `${ground(28 + s * 7)}<path d="M${32 - s * 6} 86Q${30 - s * 5} 78 42 77H74Q86 76 88 ${60 - s * 7}Q90 ${50 - s * 8} 97 ${51 - s * 8}Q106 ${54 - s * 7} 104 ${65 - s * 6}Q102 86 80 86Z" fill="${h.pale}"/>
    <path d="M${32 - s * 6} 86Q60 80 100 78Q96 86 80 86Z" fill="${h.body}" opacity=".5"/>
    <path d="M94 ${54 - s * 8}L91 ${40 - s * 10}M100 ${54 - s * 8}L104 ${41 - s * 10}" stroke="${h.pale}" stroke-width="2.600" stroke-linecap="round"/><circle cx="91" cy="${39 - s * 10}" r="2.800" fill="${h.pop}"/><circle cx="104" cy="${40 - s * 10}" r="2.800" fill="${h.pop}"/>
    ${s ? `<path d="M${52 - r * 0.5} ${cy - r * 0.8}H${52 + r * 0.5}L${52 + r * 0.32} ${cy - r * 1.25}H${52 - r * 0.32}Z" fill="${h.dark}"/><circle cx="52" cy="${cy - r * 1.32}" r="3" fill="${h.pop}"/>` : ''}
    <circle cx="52" cy="${cy}" r="${r + 5}" fill="#fff3b0" opacity=".35"/><circle cx="52" cy="${cy}" r="${r}" fill="${h.body}"/><circle cx="52" cy="${cy}" r="${r * 0.72}" fill="#ffe27a"/><circle cx="52" cy="${cy}" r="${r * 0.4}" fill="#fffbe0"/>
    ${repeat(6, (i) => `<path transform="rotate(${i * 60 + 12} 52 ${cy})" d="M52 ${cy - r}Q${52 + r * 0.45} ${cy - r * 0.5} 52 ${cy}" stroke="${h.dark}" stroke-width="2" fill="none"/>`)}<circle cx="52" cy="${cy}" r="${r}" fill="none" stroke="${h.dark}" stroke-width="2.500"/>
    ${s === 2 ? `${repeat(3, (i) => `<path d="M${52 - r * 0.2} ${cy - 4 + i * 4}L${-4} ${cy - 22 + i * 20}" stroke="#fff3b0" stroke-width="3" opacity=".28"/>`)}` : ''}
    ${eye(97, 62 - s * 7, 3)}${blush(91, 68 - s * 7)}${smile(97, 68 - s * 7, 2.4)}`;
  },
  // Sunflower hedgehog: quills open into petals.
  (s, h) => {
    const r = [19, 24, 29][s];
    const cy = 86 - r * 0.86;
    const n = [9, 13, 17][s];
    return `${ground(24 + s * 6)}${repeat(n, (i) => petal(56, cy, -140 + (i * 230) / n, r * (1.32 + s * 0.12), r * 0.3, i % 2 ? h.body : h.dark))}
    ${s === 2 ? repeat(n - 1, (i) => petal(56, cy, -132 + (i * 230) / n, r * 1.16, r * 0.24, h.pop)) : ''}
    <ellipse cx="58" cy="${cy}" rx="${r}" ry="${r * 0.9}" fill="#8b5a2b"/>${repeat(9, (i) => `<circle cx="${58 + Math.cos(i * 2.4) * r * 0.2 * Math.sqrt(i + 1)}" cy="${cy + Math.sin(i * 2.4) * r * 0.2 * Math.sqrt(i + 1)}" r="1.500" fill="#5e3a19"/>`)}
    <path d="M${62} ${cy + r * 0.85}Q${60} ${cy - r * 0.35} ${74} ${cy - r * 0.3}Q${62 + r * 1.3} ${cy - r * 0.1} ${62 + r * 1.55} ${cy + r * 0.45}Q${62 + r * 1.2} ${cy + r * 0.95} ${62} ${cy + r * 0.85}Z" fill="${h.pale}"/>
    <circle cx="${62 + r * 1.5}" cy="${cy + r * 0.4}" r="3" fill="${h.line}"/>${eye(62 + r * 0.82, cy + r * 0.16, 3 + s * 0.3)}${blush(62 + r * 0.6, cy + r * 0.52)}${smile(62 + r * 1.05, cy + r * 0.6, 2.5)}
    <path d="M${48 - s * 2} 86a5 4 0 0 1 10 0ZM${66} 86a5 4 0 0 1 10 0Z" fill="${h.pale}"/>`;
  },
  // Dawn owl: a sun-disc face that earns its rays.
  (s, h) => {
    const k = [0.78, 1, 1.14][s];
    return `${ground(18 + s * 5)}<g transform="translate(60 86) scale(${k})">
    ${s === 2 ? repeat(12, (i) => `<path transform="rotate(${i * 30} 0 -46)" d="M-3.500-68L0-${i % 2 ? 80 : 75} 3.500-68Z" fill="${h.pop}"/>`) : ''}
    <path d="M-22-32Q-24 0 0 0T22-32Z" fill="${h.body}"/><path d="M-22-34Q-${34 + s * 7}-16-${26 + s * 8} 1Q-18-4-15-16Z" fill="${h.dark}"/><path d="M22-34Q${34 + s * 7}-16 ${26 + s * 8} 1Q18-4 15-16Z" fill="${h.dark}"/>
    ${repeat(3, (r) => repeat(4 - (r % 2), (i) => `<path d="M${-13.5 + i * 7 + (r % 2) * 3.5}-${19 - r * 6}q3.500 5 7 0" fill="none" stroke="${h.pale}" stroke-width="1.600"/>`))}
    <path d="M-20-58L-25-${72 + s * 2} -9-65ZM20-58L25-${72 + s * 2} 9-65Z" fill="${h.dark}"/><circle cy="-46" r="23" fill="${h.body}"/>
    <circle cy="-45" r="18.500" fill="${h.pale}"/><path d="M0-63V-52" stroke="${h.body}" stroke-width="3" stroke-linecap="round"/>
    ${eye(-8, -46, 5.2)}${eye(8, -46, 5.2)}<path d="M-3.500-39H3.500L0-33Z" fill="${h.pop}"/>${blush(-14, -38)}${blush(14, -38)}
    <path d="M-9 0v-4m4 4v-4M5 0v-4m4 4v-4" stroke="${h.pop}" stroke-width="2.400" stroke-linecap="round"/></g>`;
  },
  // Cloud whale: drizzle, then rain, then a thunderhead.
  (s, h) => {
    const k = [0.66, 0.9, 1.08][s];
    return `<g transform="translate(58 ${50 - s}) scale(${k})">
    ${repeat([3, 5, 6][s], (i) => `<path d="M${-28 + i * 11} ${26 + (i % 2) * 8}q-3 5 0 7q3-2 0-7" fill="${h.pale}" opacity=".85"/>`)}
    ${s === 2 ? `<path d="M-6 22L-13 36H-6L-11 50L6 32H-2L4 22Z" fill="${h.pop}"/>` : ''}
    <path d="M34-2Q48-6 52-22Q56-14 64-18Q62-2 50 4Q44 10 34 10Z" fill="${h.dark}"/>
    <path d="M-46 4Q-48-20-20-22Q8-26 28-10Q44 2 36 14Q24 26-8 25Q-44 24-46 4Z" fill="${h.body}"/>
    <path d="M-45 8Q-30 16-8 15T34 15Q24 26-8 25Q-40 24-45 8Z" fill="${h.pale}"/>${repeat(5, (i) => `<path d="M${-30 + i * 12} 16q2 5 0 8" stroke="${h.body}" opacity=".5" fill="none"/>`)}
    <g fill="#fff">${repeat(5 + s * 2, (i) => `<circle cx="${-26 + i * (52 / (4 + s * 2))}" cy="${-22 - Math.sin((i / (4 + s * 2)) * Math.PI) * (7 + s * 5)}" r="${7 + s * 2 + (i % 2) * 2}"/>`)}<path d="M-30-22H28L24-13H-26Z"/></g>
    <path d="M-10 18Q-16 34-30 34Q-26 24-24 18Z" fill="${h.dark}"/>${eye(-31, 1, 3.8)}${blush(-36, 8)}${smile(-40, 7, 3)}</g>`;
  },
  // Kite ray: a paper kite with a growing tail of bows.
  (s, h) => {
    const w = [26, 36, 48][s];
    return `<g transform="translate(60 ${46 + s}) rotate(-12)">
    <path d="M0 ${w * 0.5}Q-10 ${w * 0.5 + 14} 4 ${w * 0.5 + 20 + s * 3}T-4 ${w * 0.5 + 34 + s * 4}" fill="none" stroke="${h.line}" stroke-width="1.700"/>
    ${repeat(s + 1, (i) => `<path transform="translate(${i % 2 ? 2 : -4} ${w * 0.5 + 9 + i * 10}) rotate(${i % 2 ? 18 : -18})" d="M0 0L-7-4V4ZM0 0L7-4V4Z" fill="${[h.pop, '#ff8fa8', '#7fe0c0'][i]}"/>`)}
    <path d="M0-${w * 0.56}Q${w * 0.5}-${w * 0.42} ${w}-4Q${w * 0.5} 2 ${w * 0.3} ${w * 0.3}L0 ${w * 0.56}L-${w * 0.3} ${w * 0.3}Q-${w * 0.5} 2-${w}-4Q-${w * 0.5}-${w * 0.42} 0-${w * 0.56}Z" fill="${h.body}"/>
    <path d="M0-${w * 0.56}Q-${w * 0.5}-${w * 0.42}-${w}-4Q-${w * 0.4}-3 0 0Z" fill="${h.pale}" opacity=".75"/><path d="M0 0Q${w * 0.3} 0 ${w * 0.3} ${w * 0.3}L0 ${w * 0.56}Z" fill="${h.dark}" opacity=".6"/>
    <path d="M0-${w * 0.56}V${w * 0.56}M-${w}-4Q0 4 ${w}-4" stroke="${h.line}" stroke-width="1.200" opacity=".55" fill="none"/>
    ${s ? `<circle cx="-${w * 0.55}" cy="-6" r="${3 + s}" fill="${h.pop}"/><circle cx="${w * 0.55}" cy="-6" r="${3 + s}" fill="${h.pop}"/>` : ''}
    ${s === 2 ? `<path d="M-9-${w * 0.5}Q-14-${w * 0.72}-22-${w * 0.7}M9-${w * 0.5}Q14-${w * 0.72} 22-${w * 0.7}" stroke="${h.pop}" stroke-width="2.500" fill="none" stroke-linecap="round"/>` : ''}
    ${eye(-7, -w * 0.2, 3.3)}${eye(7, -w * 0.2, 3.3)}${smile(0, -w * 0.06, 3)}${blush(-13, -w * 0.08)}${blush(13, -w * 0.08)}</g>`;
  },
  // Glacier ram: ice horns curl further with age.
  (s, h) => {
    const k = [0.74, 0.96, 1.12][s];
    const horn = [
      'M0 0Q-9-9-14-2',
      'M0 0Q-12-17-22-5Q-24 6-15 8',
      'M0 0Q-15-24-29-9Q-33 9-19 13Q-8 12-11 3',
    ][s];
    return `${ground(24 + s * 6)}<g transform="translate(60 86) scale(${k})">
    <path d="M-25-16V0h7V-14M-12-14V0h7V-14M8-14V0h7V-14M20-16V0h7V-16" fill="${h.dark}"/>
    <g fill="${h.pale}">${[
      [-22, -28, 11],
      [-10, -36, 12],
      [6, -36, 12],
      [18, -28, 11],
      [-16, -19, 11],
      [0, -18, 12],
      [14, -19, 11],
      [0, -28, 15],
    ]
      .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`)
      .join('')}</g>
    ${s ? repeat(4 + s * 2, (i) => `<path d="M${-22 + i * (44 / (3 + s * 2))}-${9 - (i % 2) * 2}l3.500 0-1.700 ${8 + s * 2}z" fill="#a9e2ff"/>`) : ''}
    <path d="M14-52Q34-54 37-38Q38-26 27-23Q14-23 12-36Z" fill="${h.body}"/><path d="M27-35Q38-36 37-28Q33-22 26-25Z" fill="${h.pale}"/>
    <g transform="translate(18 -48)" fill="none" stroke-linecap="round"><path d="${horn}" stroke="#7fc8f2" stroke-width="${6 + s * 1.5}"/><path d="${horn}" stroke="#e6f8ff" stroke-width="${2.5 + s * 0.6}" stroke-dasharray="2 4"/></g>
    <path d="M14-44Q4-46 2-39Q8-36 15-39Z" fill="${h.dark}"/>${eye(26, -41, 3.4)}<circle cx="34.500" cy="-31" r="1.100" fill="${h.line}"/>${blush(22, -33)}${s === 2 ? spark(24, -66, 1.1, '#e6f8ff') : ''}</g>`;
  },
  // Kiln crab: a clay pot, then an oven, then a working forge.
  (s, h) => {
    const k = [0.78, 0.96, 1.1][s];
    const claw = (d: number) =>
      `<g transform="scale(${d} 1)"><path d="M20-12Q33-16 ${34 + s * 3}-27" stroke="${h.dark}" stroke-width="5" fill="none"/><path d="M${35 + s * 3}-25Q${24 + s * 2}-40 ${37 + s * 3}-${47 + s * 3}Q${36 + s * 3}-38 ${41 + s * 3}-35Q${44 + s * 3}-40 ${50 + s * 4}-${42 + s * 2}Q${54 + s * 4}-26 ${35 + s * 3}-25Z" fill="${h.body}"/></g>`;
    return `${ground(30 + s * 5)}<g transform="translate(60 86) scale(${k})">
    ${[-1, 1].map((d) => repeat(3, (i) => `<path d="M${d * (12 + i * 5)}-9Q${d * (24 + i * 6)}-15 ${d * (26 + i * 7)} 0" stroke="${h.dark}" stroke-width="3.600" fill="none" stroke-linecap="round"/>`)).join('')}
    ${[
      ['M-17-14Q-22-38-12-43H12Q22-38 17-14Z', 'M-13-46H13V-41H-13Z'],
      ['M-23-14Q-26-48 0-51T23-14Z', 'M-6-60H6L8-48H-8Z'],
      ['M-28-14V-44L-18-54H18L28-44V-14Z', 'M8-72H20V-48H8ZM-21-62H-11V-48H-21Z'],
    ][s]
      .map((d, i) => `<path d="${d}" fill="${i ? '#8a4a32' : '#c9744a'}"/>`)
      .join('')}
    <path d="M${[-10, -13, -17][s]}-15V-${[24, 28, 30][s]}Q0-${[38, 44, 46][s]} ${[10, 13, 17][s]}-${[24, 28, 30][s]}V-15Z" fill="#3a1218"/><path d="M${[-7, -9, -13][s]}-15Q${[-8, -11, -15][s]}-26-2-${[28, 33, 36][s]}Q0-25 5-${[26, 30, 33][s]}Q${[9, 11, 15][s]}-22 ${[7, 9, 13][s]}-15Z" fill="${h.pop}"/><path d="M-4-15Q-5-22 0-26Q5-21 4-15Z" fill="#fff2b3"/>
    ${s === 2 ? `<path d="M14-74q-5-7 1-12t0-10" stroke="#fff" stroke-width="3" opacity=".5" fill="none"/>${repeat(4, (i) => `<circle cx="${-18 + i * 9}" cy="${-66 - ((i * 7) % 13)}" r="1.600" fill="${h.pop}"/>`)}` : ''}
    <ellipse cy="-10" rx="${24 + s * 3}" ry="11" fill="${h.body}"/><path d="M-20-7Q0 4 20-7Q14 1 0 1T-20-7Z" fill="${h.pale}"/>${claw(1)}${claw(-1)}
    <path d="M-7-17V-21M7-17V-21" stroke="${h.body}" stroke-width="3"/>${eye(-8, -13, 3.6)}${eye(8, -13, 3.6)}${smile(0, -7, 3)}${blush(-15, -8, '#ffd2a8')}${blush(15, -8, '#ffd2a8')}</g>`;
  },
  // Bell-cap folk: fluted lantern mushrooms that ring taller and brighter.
  (s, h) => {
    const bell = (x: number, y: number, w: number, t: number, flutes: number) =>
      `<path d="M${x - w} ${y}Q${x - w * 0.82} ${y - t * 0.62} ${x - w * 0.3} ${y - t * 0.84}Q${x} ${y - t * 1.16} ${x + w * 0.3} ${y - t * 0.84}Q${x + w * 0.82} ${y - t * 0.62} ${x + w} ${y}Z" fill="${h.body}"/>
      ${repeat(flutes, (i) => {
        const u = -1 + (2 * (i + 0.5)) / flutes;
        return `<path d="M${x + u * w} ${y}Q${x + u * w * 0.8} ${y - t * 0.6} ${x + u * w * 0.16} ${y - t * 0.95}" stroke="${i % 2 ? h.dark : h.pop}" stroke-width="${w * 0.1}" fill="none" opacity=".8"/>`;
      })}
      ${repeat(flutes, (i) => `<path d="M${x - w + (i * 2 * w) / flutes} ${y - 0.5}h${(2 * w) / flutes}q-${w / flutes} ${w * 0.3}-${(2 * w) / flutes} 0z" fill="${i % 2 ? h.dark : h.pop}"/>`)}`;
    const y = [62, 55, 50][s];
    const w = [17, 25, 31][s];
    return `${ground(18 + s * 9)}${s === 2 ? `<path d="M24 86q0-12 4-18h3q3 8 2 18zM89 86q0-10 3-14h3q3 6 2 14z" fill="${h.pale}"/>${bell(29, 70, 11, 21, 4)}${bell(94, 73, 9, 17, 4)}` : ''}
    <ellipse cx="60" cy="${y + 5}" rx="${w + 4}" ry="9" fill="#ffd98a" opacity=".35"/>
    <path d="M${50 - s * 2} 86Q${46 - s} ${y + 8} 53 ${y - 3}H67Q${74 + s} ${y + 8} ${70 + s * 2} 86Z" fill="${h.pale}"/><path d="M${52 - s * 2} 83q8 4 ${16 + s * 4} 0" stroke="${h.body}" stroke-width="1.500" fill="none" opacity=".5"/>
    ${bell(60, y, w, [34, 42, 46][s], [6, 8, 10][s])}<path d="M60 ${y - [37, 46, 51][s]}q-6-7 1-11q5 4-1 11" fill="${h.pop}"/>
    ${s ? `<path d="M${60 - w * 0.9} ${y + 3}q-3 7 0 11M${60 + w * 0.9} ${y + 3}q3 7 0 11" stroke="${h.pale}" stroke-width="1.300" fill="none"/><circle cx="${60 - w * 0.9}" cy="${y + 16}" r="${2.2 + s * 0.5}" fill="#ffe9a6"/><circle cx="${60 + w * 0.9}" cy="${y + 16}" r="${2.2 + s * 0.5}" fill="#ffe9a6"/>` : ''}
    ${s === 2 ? `${spark(20, 34, 1, '#ffe9a6')}${spark(102, 28, 1.2, '#ffe9a6')}${spark(92, 46, 0.7, h.pop)}` : ''}
    ${eye(55, y + 14 + s, 2.8, s === 2)}${eye(65, y + 14 + s, 2.8, s === 2)}${smile(60, y + 18.5 + s, 2.2)}${blush(50.5, y + 18.5 + s)}${blush(69.5, y + 18.5 + s)}`;
  },
  // Maple deer: twigs become a crown of leaves.
  (s, h) => {
    const k = [0.76, 0.95, 1.08][s];
    const leaf = (x: number, y: number, r: number, c: string) =>
      `<path transform="translate(${x} ${y}) scale(${r})" d="M0 5V1L-5 3-3.500 0-6-2-2.800-2.600-3-6-.8-4 0-8 .8-4 3-6 2.800-2.600 6-2 3.500 0 5 3 0 1Z" fill="${c}"/>`;
    const antler = (d: number) =>
      `<g transform="scale(${d} 1)" stroke="#8a5a3a" stroke-width="2.600" fill="none" stroke-linecap="round"><path d="M4-55Q${8 + s * 3}-${60 + s * 3} ${9 + s * 6}-${64 + s * 6}"/>${s ? `<path d="M9-62Q17-63 ${20 + s * 4}-${60 + s * 2}"/>` : ''}${s === 2 ? '<path d="M15-69Q11-76 13-82"/>' : ''}</g>`;
    return `${ground(22 + s * 6)}<g transform="translate(54 86) scale(${k})">
    <path d="M-20-20L-22 0H-17L-13-16M-8-16L-9 0H-4L-2-16M8-18L9 0H14L14-20M17-22L22 0H26L23-24" fill="${h.dark}"/><path d="M-26-26Q-32-36-27-38Q-24-32-18-32Z" fill="${h.pale}"/>
    <path d="M-25-24Q-24-37-6-35Q10-36 16-44L28-34Q28-16 12-14H-14Q-26-14-25-24Z" fill="${h.body}"/>${repeat(5, (i) => `<circle cx="${-17 + i * 6}" cy="${-28 + (i % 2) * 5}" r="1.700" fill="${h.pale}"/>`)}<path d="M14-34Q22-28 26-16Q18-14 12-15Z" fill="${h.pale}" opacity=".7"/>
    <g transform="translate(23 4)">${antler(1)}${antler(-1)}<path d="M-10-50L-20-54Q-17-45-9-45ZM10-50L20-54Q17-45 9-45Z" fill="${h.dark}"/><path d="M-11-50Q-9-58 0-58T11-50Q11-37 0-33Q-11-37-11-50Z" fill="${h.body}"/><path d="M-5-41Q0-45 5-41Q4-34 0-33Q-4-34-5-41Z" fill="${h.pale}"/><ellipse cy="-39" rx="2.400" ry="1.700" fill="${h.line}"/>${eye(-6, -47, 2.8)}${eye(6, -47, 2.8)}
    ${
      s
        ? [
            [-17, -62, 1.2],
            [17, -63, 1.2],
            [-9, -66, 1],
            [9, -66, 1],
          ]
            .map(([x, y, r], i) => leaf(x * (1 + s * 0.1), y - s * 2, r, i % 2 ? h.pop : h.body))
            .join('')
        : leaf(8, -66, 0.9, h.pop) + leaf(-8, -65, 0.8, h.body)
    }
    ${
      s === 2
        ? [
            [-26, -66, 1.3],
            [26, -66, 1.3],
            [-14, -82, 1.3],
            [14, -82, 1.3],
            [0, -72, 1.1],
            [-24, -76, 1],
            [24, -77, 1],
          ]
            .map(([x, y, r], i) => leaf(x, y, r, i % 3 ? h.body : h.pop))
            .join('')
        : ''
    }</g></g>`;
  },
  // Coral axolotl: frills branch into a reef.
  (s, h) => {
    const k = [0.8, 1, 1.12][s];
    const frill = (d: number) =>
      repeat(3, (i) => {
        const a = d * (48 + i * 26);
        const l = 17 + s * 6 - i * 2;
        return `<g transform="translate(${d * 19} ${-36 + i * 4}) rotate(${a})"><path d="M0 0Q${d * 3}-${l * 0.5} 0-${l}" stroke="${h.dark}" stroke-width="3.400" fill="none" stroke-linecap="round"/>${repeat(2 + s, (j) => `<path d="M0-${6 + j * 5}l-5-4M0-${6 + j * 5}l5-4" stroke="${j % 2 ? h.pop : h.dark}" stroke-width="2.400" stroke-linecap="round"/>`)}</g>`;
      });
    return `${ground(26 + s * 6)}<g transform="translate(58 86) scale(${k})">
    <path d="M12-8Q34-4 40-${22 + s * 5}Q${46 + s * 2}-${14 + s * 3} ${44 + s * 2}-4Q34 6 10 2Z" fill="${h.body}"/><path d="M28-5Q38-8 40-${22 + s * 5}Q${46 + s * 2}-${14 + s * 3} ${44 + s * 2}-4Z" fill="${h.pop}" opacity=".7"/>
    <ellipse cy="-9" rx="19" ry="11" fill="${h.body}"/><ellipse cy="-5" rx="12" ry="7" fill="${h.pale}"/><path d="M-17-3l-7 3M-14 0l-4 3M15-1l6 3" stroke="${h.body}" stroke-width="5" stroke-linecap="round"/>
    ${frill(-1)}${frill(1)}<ellipse cy="-31" rx="${23 + s}" ry="${17 + s * 0.5}" fill="${h.body}"/><ellipse cy="-25" rx="15" ry="9" fill="${h.pale}" opacity=".7"/>
    ${s === 2 ? `<path d="M-12-46L-14-56L-6-51L0-61L6-51L14-56L12-46Q0-50-12-46Z" fill="${h.pop}"/><circle cy="-52" r="2" fill="#fff"/>` : ''}
    ${eye(-12, -33, 3.6)}${eye(12, -33, 3.6)}${smile(0, -27, 5)}${blush(-16, -26, '#ff6f9c')}${blush(16, -26, '#ff6f9c')}${s ? `<circle cx="-30" cy="-58" r="2.500" fill="none" stroke="${h.pale}"/><circle cx="33" cy="-64" r="3.500" fill="none" stroke="${h.pale}"/>` : ''}</g>`;
  },
  // Blossom rabbit: bud-tipped ears bloom.
  (s, h) => {
    const k = [0.78, 0.98, 1.1][s];
    const bloom = (x: number, y: number, r: number) =>
      `${repeat(5, (i) => petal(x, y, i * 72, r, r * 0.62, i % 2 ? '#ffd3e3' : '#fff'))}<circle cx="${x}" cy="${y}" r="${r * 0.28}" fill="#ffd45e"/>`;
    return `${ground(22 + s * 4)}<g transform="translate(60 86) scale(${k})">
    <circle cx="20" cy="-10" r="${7 + s * 2}" fill="${h.pale}"/>${s === 2 ? bloom(23, -13, 10) : ''}
    <path d="M-17 0Q-21-26 0-27T18 0Z" fill="${h.body}"/><path d="M-9 0Q-10-17 0-17T10 0Z" fill="${h.pale}"/><path d="M-19 0a7 5 0 0 1 14 0ZM5 0a7 5 0 0 1 14 0Z" fill="${h.pale}"/>
    <path d="M-7-48Q-${20 + s * 3}-${64 + s * 4}-${14 + s * 4}-${80 + s * 3}Q-3-72-2-50ZM7-48Q${20 + s * 3}-${64 + s * 4} ${14 + s * 4}-${80 + s * 3}Q3-72 2-50Z" fill="${h.body}"/><path d="M-7-50Q-15-62-12-74Q-5-66-4-52ZM7-50Q15-62 12-74Q5-66 4-52Z" fill="${h.pale}"/>
    <ellipse cy="-38" rx="18" ry="15.500" fill="${h.body}"/><ellipse cy="-32" rx="9" ry="7" fill="${h.pale}"/>
    ${s ? bloom(-14 - s * 4, -80 - s * 3, 7 + s * 2.5) + bloom(14 + s * 4, -80 - s * 3, 7 + s * 2.5) : `<path d="M-14-80q-5-6 0-10q5 4 0 10M14-80q-5-6 0-10q5 4 0 10" fill="${h.dark}"/><path d="M-17-79q3 3 6 0M11-79q3 3 6 0" stroke="#6cc39a" stroke-width="2.500" fill="none"/>`}
    ${s === 2 ? repeat(7, (i) => bloom(-15 + i * 5, -25 + Math.abs(3 - i) * -1.5 + 4, 4.6)) : ''}
    ${eye(-8, -40, 3.8)}${eye(8, -40, 3.8)}<path d="M-2-34.500h4L0-32Z" fill="${h.dark}"/>${smile(0, -31, 2.6)}${blush(-14, -33, '#ff5f92')}${blush(14, -33, '#ff5f92')}</g>`;
  },
  // Chandelier jelly: crystal drops and candles.
  (s, h) => {
    const w = [22, 30, 38][s];
    const y = [52, 48, 46][s];
    return `<circle cx="60" cy="${y - 4}" r="${w + 9}" fill="${h.pale}" opacity=".18"/>
    ${repeat([4, 6, 7][s], (i) => {
      const n = [4, 6, 7][s];
      const x = 60 - w * 0.78 + (i * w * 1.56) / (n - 1);
      const l = 14 + s * 6 + (i % 2) * 8;
      return `<path d="M${x} ${y}q${i % 2 ? 5 : -5} ${l * 0.5} 0 ${l}" stroke="${i % 2 ? h.pale : h.body}" stroke-width="2.600" fill="none" stroke-linecap="round"/>${s ? `<path transform="translate(${x} ${y + l})" d="M0-2L3.500 3 0 9-3.500 3Z" fill="${i % 2 ? h.pop : '#fff'}"/>` : ''}`;
    })}
    <path d="M${60 - w} ${y + 2}Q${60 - w} ${y - w * 0.98} 60 ${y - w * 0.98}T${60 + w} ${y + 2}Q${60 + w * 0.75} ${y + 9} ${60 + w * 0.5} ${y + 2}Q${60 + w * 0.25} ${y + 9} 60 ${y + 2}Q${60 - w * 0.25} ${y + 9} ${60 - w * 0.5} ${y + 2}Q${60 - w * 0.75} ${y + 9} ${60 - w} ${y + 2}Z" fill="${h.body}" opacity=".93"/>
    <path d="M${60 - w * 0.72} ${y - w * 0.3}Q${60 - w * 0.55} ${y - w * 0.82} ${60 - w * 0.05} ${y - w * 0.84}" stroke="#fff" stroke-width="3.500" opacity=".65" fill="none" stroke-linecap="round"/>
    ${
      s === 2
        ? repeat(5, (i) => {
            const x = 60 - 28 + i * 14;
            const c = y - w * 0.98 * Math.sqrt(1 - ((x - 60) / (w * 1.04)) ** 2) - 1;
            return `<path d="M${x - 2.2} ${c + 3}V${c - 7}h4.400V${c + 3}z" fill="${h.pale}"/><path d="M${x} ${c - 15}q4 5 0 8q-4-3 0-8" fill="#ffc94d"/>`;
          })
        : ''
    }
    ${eye(52, y - 7, 3.4)}${eye(68, y - 7, 3.4)}${smile(60, y - 2, 3)}${blush(46, y - 2, '#ff5f92')}${blush(74, y - 2, '#ff5f92')}`;
  },
  // Ink raven: quill feathers and a dripping tail.
  (s, h) => {
    const k = [0.8, 0.98, 1.1][s];
    return `${ground(20 + s * 5)}<g transform="translate(56 86) scale(${k})">
    ${repeat(2 + s, (i) => `<path transform="translate(-13 -18) rotate(${-112 - i * 17})" d="M0 0Q-${5 + s}-${14 + s * 4} 0-${24 + s * 9}Q${5 + s}-${14 + s * 4} 0 0M0 0V-${20 + s * 9}" fill="${i % 2 ? h.dark : h.body}" stroke="${h.pale}" stroke-width=".8"/>`)}
    <path d="M-9 0v-9m-4 9h7M6 0v-9m-3 9h7" stroke="${h.pop}" stroke-width="2.400" stroke-linecap="round"/>
    <path d="M-19-22Q-16-44 4-44Q22-42 20-22Q16-6-2-7T-19-22Z" fill="${h.dark}"/><path d="M4-10Q17-14 17-27Q8-30 2-22Z" fill="${h.body}"/>
    <path d="M-14-30Q4-34 8-18Q${-6 - s * 4}-${4 - s * 2}-${22 + s * 6}-8Q-16-16-14-30Z" fill="${h.body}"/>${repeat(3, (i) => `<path d="M${-9 - i * 3}-${25 - i * 5}q8 2 12 7" stroke="${h.pale}" fill="none" opacity=".7"/>`)}
    <circle cx="13" cy="-50" r="${14.5}" fill="${h.dark}"/>${repeat(1 + s, (i) => petal(7 - i * 4, -62 + i * 2, -18 - i * 24, 15 + s * 4, 3.6, i % 2 ? h.body : h.pale))}
    <path d="M25-54L${41 + s * 2}-47L25-44Z" fill="${h.pop}"/><path d="M${34 + s * 2}-50L${41 + s * 2}-47L${34 + s * 2}-46Z" fill="${h.line}"/>
    <circle cx="17" cy="-52" r="5.500" fill="${h.pale}"/>${eye(18, -52, 3.4)}${s ? `<circle cx="17" cy="-52" r="7" fill="none" stroke="${h.pop}" stroke-width="1.700"/><path d="M10-50Q4-44 6-36" stroke="${h.pop}" fill="none"/>` : ''}
    ${s === 2 ? `<path d="M${42}-40q-3 5 0 8q3-3 0-8M38-26q-2 3 0 5q2-2 0-5" fill="${h.body}"/>${spark(-20, -62, 1, h.pop)}${spark(-34, -46, 0.7, h.pale)}` : ''}</g>`;
  },
  // Geode mole: pebbles, coal, then a back full of crystal.
  (s, h) => {
    const k = [0.8, 1, 1.12][s];
    return `${ground(24 + s * 6)}<g transform="translate(58 86) scale(${k})">
    ${
      s === 2
        ? [
            [-22, -26, -42, 20],
            [-10, -36, -20, 27],
            [4, -39, 2, 30],
            [17, -33, 24, 22],
          ]
            .map(
              ([x, y, a, l], i) =>
                `<path transform="translate(${x} ${y}) rotate(${a})" d="M-6 4L-5-${l * 0.7} 0-${l} 5-${l * 0.7} 6 4Z" fill="${i % 2 ? '#a98bf5' : '#7fd8ef'}"/><path transform="translate(${x} ${y}) rotate(${a})" d="M0 4V-${l}L5-${l * 0.7} 6 4Z" fill="#fff" opacity=".35"/>`,
            )
            .join('')
        : s
          ? [
              [-18, -28, 7],
              [-5, -35, 8],
              [9, -33, 7],
            ]
              .map(
                ([x, y, r]) =>
                  `<path d="M${x - r} ${y + 3}L${x - r * 0.5} ${y - r}L${x + r * 0.6} ${y - r * 0.8}L${x + r} ${y + 4}Z" fill="${h.line}"/>`,
              )
              .join('')
          : ''
    }
    <path d="M-32 0Q-35-36 0-38Q34-36 34 0Z" fill="${h.body}"/><path d="M-4 0Q-2-22 16-22T33 0Z" fill="${h.pale}"/>
    <path d="M33-17Q46-20 45-10Q40-5 32-8Z" fill="#ff9fb0"/>${repeat(3, (i) => `<path transform="translate(44 -12) rotate(${i * 36 - 36})" d="M0 0h7" stroke="#ff9fb0" stroke-width="2.600" stroke-linecap="round"/>`)}
    ${[
      [-20, 0],
      [14, 0],
    ]
      .map(
        ([x]) =>
          `<path d="M${x - 9} 1Q${x - 11}-11 ${x}-12T${x + 9} 1Z" fill="${h.dark}"/>${repeat(3, (i) => `<path d="M${x - 7 + i * 5.5} 1l2 ${5 + s} 2-${5 + s}z" fill="${s === 2 ? '#a7e6f5' : h.pale}"/>`)}`,
      )
      .join('')}
    ${s ? `<path d="M6-29Q18-42 31-27L29-22H8Z" fill="${h.pop}"/><circle cx="26" cy="-30" r="5" fill="#fff6cf"/><circle cx="26" cy="-30" r="3" fill="#ffe27a"/>` : ''}${eye(23, -16, 2.8)}${blush(17, -10)}${smile(30, -7, 2.4)}</g>`;
  },
  // Moon moth: the wings wax from crescent to eclipse.
  (s, h) => {
    const w = [25, 36, 46][s];
    const wing = (d: number) =>
      `<g transform="scale(${d} 1)"><path d="M3-4Q${w * 0.45}-${w * 0.95} ${w}-${w * 0.62}Q${w * 1.05}-${w * 0.05} 4 4Z" fill="${h.body}"/><path d="M3 2Q${w * 0.85} 2 ${w * 0.72} ${w * 0.5}Q${w * 0.62} ${w * (0.66 + s * 0.14)} ${w * 0.45} ${w * (0.6 + s * 0.16)}Q${w * 0.18} ${w * 0.5} 3 8Z" fill="${h.dark}"/>
      <circle cx="${w * 0.62}" cy="-${w * 0.38}" r="${w * 0.2}" fill="${h.pop}"/>${s < 2 ? `<circle cx="${w * (0.68 + s * 0.05)}" cy="-${w * 0.42}" r="${w * 0.17}" fill="${h.body}"/>` : `<circle cx="${w * 0.62}" cy="-${w * 0.38}" r="${w * 0.14}" fill="${h.line}"/>`}<circle cx="${w * 0.46}" cy="${w * 0.3}" r="${w * 0.09}" fill="${h.pale}"/>
      <path d="M4-3Q${w * 0.45}-${w * 0.95} ${w}-${w * 0.62}" stroke="${h.pale}" stroke-width="1.500" fill="none" opacity=".7"/></g>`;
    return `<g transform="translate(60 52)">${s === 2 ? `<circle r="42" fill="${h.pop}" opacity=".16"/>` : ''}${wing(1)}${wing(-1)}
    <ellipse cy="5" rx="7" ry="${13 + s * 2}" fill="${h.pale}"/><path d="M-7 4h14M-6.500 10h13" stroke="${h.body}" stroke-width="2" opacity=".6"/><circle cy="-10" r="9.500" fill="${h.pale}"/>
    <path d="M-4-18Q-9-28-${16 + s * 2}-29M4-18Q9-28 ${16 + s * 2}-29" stroke="${h.pale}" stroke-width="1.800" fill="none"/>${repeat(3, (i) => `<path d="M-${7 + i * 3}-${23 + i * 2}l-1-5M${7 + i * 3}-${23 + i * 2}l1-5" stroke="${h.pale}" stroke-width="1.400"/>`)}
    ${eye(-4, -10, 3)}${eye(4, -10, 3)}${blush(-7, -5)}${blush(7, -5)}${s ? spark(-w * 0.9, w * 0.55, 0.7, h.pop) + spark(w * 0.95, w * 0.4, 0.9, h.pale) : ''}</g>`;
  },
];

const loners: Paint[] = [
  // Cometail, a fox with a comet for a tail
  (
    _,
    h,
  ) => `${ground(32)}<path d="M50 66Q20 74 9 50Q2 30 16 12Q17 24 27 26Q24 14 34 6Q33 22 42 30Q56 42 56 58Z" fill="${h.pop}"/><path d="M52 62Q28 66 20 48Q16 36 21 27Q29 44 44 46Z" fill="#fff3c2"/>${spark(12, 8, 1, '#fff3c2')}${spark(38, 2, 0.7, h.pop)}
    <path d="M46 86Q42 60 62 56Q82 54 84 86Z" fill="${h.body}"/><path d="M60 86Q58 68 70 66Q80 70 78 86Z" fill="${h.pale}"/><path d="M60 46L58 22L72 34ZM98 46L102 23L87 34Z" fill="${h.dark}"/><path d="M63 40L62 29L70 35ZM95 40L98 29L89 35Z" fill="${h.pale}"/>
    <path d="M56 46Q58 32 79 32T102 46Q98 60 79 66Q60 60 56 46Z" fill="${h.body}"/><path d="M57 49Q68 48 79 58Q90 48 101 49Q96 60 79 66Q62 60 57 49Z" fill="${h.pale}"/><ellipse cx="79" cy="61" rx="3" ry="2.200" fill="${h.line}"/>${eye(69, 47, 3.6)}${eye(89, 47, 3.6)}${spark(79, 38, 0.9, '#fff3c2')}`,
  // Bottlewisp, a tide spirit living in a bottle
  (
    _,
    h,
  ) => `${ground(28)}<path d="M50 30H70V40Q90 46 90 66Q90 86 60 86T30 66Q30 46 50 40Z" fill="${h.pale}" opacity=".35"/><path d="M33 62Q46 55 60 62T87 62Q88 83 60 83T33 62Z" fill="${h.body}"/><path d="M33 62Q46 55 60 62T87 62" stroke="#fff" stroke-width="2" fill="none" opacity=".8"/>
    <path d="M60 28Q52 14 66 6Q62 14 72 18Q78 26 68 34Q82 44 76 58Q70 70 60 70T44 58Q40 42 54 36Z" fill="${h.pale}"/><path d="M60 28Q52 14 66 6Q62 14 72 18Q74 24 66 28Z" fill="${h.pop}"/>${eye(54, 52, 3.8)}${eye(67, 52, 3.8)}${smile(60.5, 59, 3)}${blush(49, 58, '#7db9ff')}${blush(72, 58, '#7db9ff')}
    <path d="M50 30H70V40Q90 46 90 66Q90 86 60 86T30 66Q30 46 50 40Z" fill="none" stroke="#fff" stroke-width="2.500" opacity=".85"/><path d="M47 26H73V32H47Z" fill="#c98d56"/><path d="M38 56Q36 66 41 74" stroke="#fff" stroke-width="3" fill="none" opacity=".8" stroke-linecap="round"/><circle cx="80" cy="74" r="2" fill="#fff"/><circle cx="76" cy="67" r="1.300" fill="#fff"/>`,
  // Starwhisk, a cat cut from the night sky
  (
    _,
    h,
  ) => `${ground(28)}<path d="M84 76Q108 74 104 50Q102 38 92 40Q100 48 94 60Q90 66 80 66Z" fill="${h.dark}"/><path d="M34 86Q30 54 56 50H70Q90 56 86 86Z" fill="${h.dark}"/><path d="M36 42L34 14L52 28ZM82 42L86 14L68 28Z" fill="${h.dark}"/><path d="M40 34L39 23L48 30ZM78 34L81 23L72 30Z" fill="${h.pop}" opacity=".8"/><path d="M33 44Q34 26 59 26T86 44Q86 64 59 64T33 44Z" fill="${h.dark}"/>
    ${[
      [45, 72],
      [56, 80],
      [70, 74],
      [78, 82],
      [62, 66],
      [98, 52],
      [50, 34],
      [70, 33],
      [40, 58],
    ]
      .map(([x, y], i) => spark(x, y, 0.35 + (i % 3) * 0.16, i % 2 ? h.pale : h.pop))
      .join(
        '',
      )}<path d="M45 72L56 80L70 74L78 82" stroke="${h.pale}" stroke-width=".7" opacity=".6" fill="none"/>
    <circle cx="48" cy="46" r="6.500" fill="${h.pop}"/><circle cx="71" cy="46" r="6.500" fill="${h.pop}"/><ellipse cx="48" cy="46" rx="2.200" ry="5" fill="${h.line}"/><ellipse cx="71" cy="46" rx="2.200" ry="5" fill="${h.line}"/><circle cx="49.500" cy="43.500" r="1.500" fill="#fff"/><circle cx="72.500" cy="43.500" r="1.500" fill="#fff"/><path d="M57.500 53h4L59.500 55.500Z" fill="#ff9fb0"/><path d="M42 54L26 51M42 57L27 60M77 54L93 51M77 57L92 60" stroke="${h.pale}" stroke-width="1" opacity=".8"/>`,
  // Gleamgecko, with a stained-glass frill
  (
    _,
    h,
  ) => `${ground(32)}<path d="M36 78Q8 84 10 60Q12 46 24 50Q16 56 22 66Q28 74 42 68Z" fill="${h.body}"/><path d="M34 80Q36 58 60 60Q82 60 84 80Z" fill="${h.body}"/>${repeat(4, (i) => `<circle cx="${44 + i * 10}" cy="${70 - (i % 2) * 4}" r="2.500" fill="${h.pop}"/>`)}<path d="M40 86q0-10 6-12M76 86q2-8-2-12" stroke="${h.dark}" stroke-width="6" stroke-linecap="round" fill="none"/>
    ${repeat(9, (i) => `<path transform="translate(76 42) rotate(${i * 30 - 120})" d="M-7-15L0-33 7-15Z" fill="${['#ff8a5c', '#5ad0c0', '#ffd45e', '#a98bf5'][i % 4]}" stroke="${h.line}" stroke-width="1.200"/>`)}<circle cx="76" cy="42" r="18" fill="${h.body}"/><path d="M62 48Q76 62 92 47Q88 60 76 60T62 48Z" fill="${h.pale}"/>${eye(69, 39, 4.6)}${eye(85, 39, 4.6)}${smile(77, 50, 4)}${blush(64, 48)}${blush(90, 47)}`,
  // Silkoi, a koi trailing ribbons through the air
  (
    _,
    h,
  ) => `<path d="M32 50Q10 34 2 48Q14 50 12 62Q20 56 32 58ZM30 54Q12 72 20 88Q26 76 36 78Q34 66 38 60Z" fill="${h.pale}"/><path d="M34 46Q20 22 30 8Q36 22 46 22Q44 34 46 42ZM52 72Q52 90 66 94Q64 82 68 72Z" fill="${h.pop}" opacity=".85"/>
    <path d="M28 54Q44 32 74 36Q100 40 106 56Q96 74 70 74Q42 74 28 54Z" fill="${h.pale}"/><path d="M46 44Q58 34 72 39Q74 50 60 54Q48 54 46 44ZM80 38Q92 40 98 48Q88 52 80 46ZM58 64Q68 60 78 66Q72 74 62 73Z" fill="${h.body}"/>${repeat(5, (i) => `<path d="M${42 + i * 7} ${56 + (i % 2) * 5}q4 4 7 0" stroke="${h.dark}" opacity=".5" fill="none"/>`)}
    ${eye(93, 55, 3.8)}${blush(87, 62)}<path d="M104 58Q112 62 110 70M102 61Q106 68 102 74" stroke="${h.dark}" stroke-width="1.600" fill="none" stroke-linecap="round"/>${spark(104, 24, 1, h.pale)}${spark(16, 24, 0.8, h.body)}`,
  // Auroryx, whose horns hold the northern lights
  (
    _,
    h,
  ) => `${ground(36)}<path d="M62 30Q50 10 20 6Q38 18 42 34ZM72 28Q66 6 42-6Q58 12 60 30Z" fill="#8ff0c8" opacity=".55"/><path d="M34 62V86h7V66M50 62V86h7V64M74 62V86h7V60M88 58V86h6V54" fill="${h.dark}"/><path d="M28 50Q28 40 50 42Q72 42 78 30L96 42Q100 68 82 68H42Q28 68 28 50Z" fill="${h.body}"/><path d="M40 68Q60 58 86 68Z" fill="${h.pale}"/><path d="M28 50Q16 54 18 70Q24 66 30 62Z" fill="${h.pale}"/>
    <path d="M76 20Q62 2 44-4M84 18Q78-4 62-12" stroke="${h.line}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M76 20Q62 2 44-4M84 18Q78-4 62-12" stroke="#b8ffe2" stroke-width="1.700" stroke-dasharray="4 4" fill="none"/>
    <path d="M70 24Q74 14 86 16Q100 18 106 36Q108 44 100 44Q86 44 78 38Q70 34 70 24Z" fill="${h.body}"/><path d="M90 28Q102 30 106 38Q107 44 100 44Q92 43 88 38Z" fill="${h.pale}"/><path d="M84 17L96 36" stroke="${h.line}" stroke-width="3" opacity=".7"/>${eye(87, 27, 3.3)}<circle cx="103" cy="37" r="1.400" fill="${h.line}"/><path d="M72 24L60 26Q64 32 72 31Z" fill="${h.dark}"/>${spark(30, 24, 1, '#b8ffe2')}${spark(108, 12, 0.9, h.pop)}`,
  // Hearthwyrm, curled around its own fire
  (
    _,
    h,
  ) => `${ground(38)}<path d="M60 76Q46 60 58 44Q60 54 66 54Q66 42 62 34Q80 46 78 64Q76 76 60 76Z" fill="${h.pop}"/><path d="M62 76Q54 66 62 56Q64 62 70 62Q74 72 62 76Z" fill="#fff2b3"/>
    <path d="M30 40Q12 60 28 76Q44 90 74 86Q104 82 104 58Q104 44 92 42" stroke="${h.dark}" stroke-width="17" fill="none" stroke-linecap="round"/><path d="M30 40Q12 60 28 76Q44 90 74 86Q104 82 104 58Q104 44 92 42" stroke="${h.body}" stroke-width="13" fill="none" stroke-linecap="round"/><path d="M28 46Q17 62 31 74Q46 86 74 82Q98 79 100 58" stroke="${h.pale}" stroke-width="3" stroke-dasharray="2 6" fill="none"/>
    ${repeat(8, (i) => `<path transform="translate(${[17, 19, 30, 46, 62, 78, 93, 106][i]} ${[58, 72, 84, 92, 94, 92, 84, 68][i]}) rotate(${[-80, -115, -140, -165, 180, 165, 140, 105][i]})" d="M-4 2L0-8 4 2Z" fill="${h.pop}"/>`)}
    <path d="M14 34L4 18Q16 20 22 28ZM38 30L44 14Q48 26 44 34Z" fill="${h.pale}"/><path d="M12 38Q16 26 32 27Q46 30 56 42Q52 52 38 52Q16 54 12 38Z" fill="${h.body}"/><path d="M36 42Q46 40 56 42Q52 52 38 52Z" fill="${h.pale}"/><circle cx="52" cy="41" r="1.300" fill="${h.line}"/>${eye(30, 37, 3.8)}${blush(25, 45, '#ffd2a8')}<path d="M90 38L102 30L100 44Z" fill="${h.pop}"/>`,
  // Grandbloom, an ancient tree in flower
  (
    _,
    h,
  ) => `${ground(36)}<path d="M36 87Q46 78 45 62Q44 50 34 42M84 87Q74 78 75 62Q76 50 88 42M45 62Q60 74 75 62V87H45Z" fill="#8b5a4a" stroke="#8b5a4a" stroke-width="7" stroke-linejoin="round"/>
    <g fill="${h.dark}">${[
      [24, 38, 15],
      [96, 38, 15],
      [42, 22, 17],
      [78, 22, 17],
      [60, 16, 17],
    ]
      .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`)
      .join('')}</g><g fill="${h.body}">${[
      [28, 34, 15],
      [92, 34, 15],
      [44, 20, 15],
      [76, 20, 15],
      [60, 30, 18],
      [60, 12, 14],
      [40, 40, 11],
      [80, 40, 11],
    ]
      .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`)
      .join('')}</g>
    ${[
      [24, 28],
      [40, 14],
      [60, 8],
      [80, 14],
      [96, 30],
      [50, 30],
      [72, 32],
      [34, 42],
      [88, 44],
      [60, 22],
    ]
      .map(
        ([x, y], i) =>
          repeat(5, (k) => petal(x, y, k * 72 + i * 9, 5, 3, i % 2 ? '#fff' : h.pale)) +
          `<circle cx="${x}" cy="${y}" r="1.300" fill="#ffd45e"/>`,
      )
      .join('')}
    ${eye(53, 66, 3.4)}${eye(67, 66, 3.4)}${smile(60, 74, 4)}${blush(48, 73)}${blush(72, 73)}<path d="M50 59q3-2 6 0M64 59q3-2 6 0" stroke="#5f382d" stroke-width="2" fill="none"/>${repeat(5, (i) => petal(18 + i * 21, 64 + ((i * 13) % 18), i * 50, 6, 2.6, h.body))}`,
  // Hollowcrown, a cloak of night beneath a floating crown
  (
    _,
    h,
  ) => `<ellipse cx="60" cy="90" rx="30" ry="4" fill="#0b1020" opacity=".35"/><path d="M60 24Q84 26 88 54Q92 78 104 86Q92 84 86 90Q78 82 70 91Q60 82 50 91Q42 82 34 90Q28 84 16 86Q28 78 32 54Q36 26 60 24Z" fill="${h.dark}"/><path d="M60 32Q76 34 77 50Q74 62 60 62T43 50Q44 34 60 32Z" fill="${h.line}"/>
    ${[
      [40, 70],
      [52, 78],
      [66, 72],
      [80, 78],
      [74, 66],
      [46, 62],
      [88, 84],
    ]
      .map(([x, y], i) => spark(x, y, 0.4 + (i % 3) * 0.2, i % 2 ? h.pale : h.pop))
      .join(
        '',
      )}<path d="M40 70L52 78L66 72L80 78" stroke="${h.pale}" stroke-width=".7" opacity=".6" fill="none"/>
    <ellipse cx="53" cy="48" rx="4" ry="5.500" fill="${h.pop}"/><ellipse cx="68" cy="48" rx="4" ry="5.500" fill="${h.pop}"/><circle cx="54.500" cy="45.500" r="1.600" fill="#fff"/><circle cx="69.500" cy="45.500" r="1.600" fill="#fff"/>
    <path d="M42 18L38 0L50 8L60-6L70 8L82 0L78 18Q60 12 42 18Z" fill="${h.pop}"/><path d="M42 18Q60 12 78 18V22Q60 16 42 22Z" fill="#d99a35"/><circle cx="60" cy="10" r="2.600" fill="#ff8f9f"/><circle cx="48" cy="13" r="1.800" fill="#8fd8ff"/><circle cx="72" cy="13" r="1.800" fill="#8fd8ff"/>`,
  // Moonwake, a sea serpent rising under the moon
  (
    _,
    h,
  ) => `<circle cx="84" cy="24" r="19" fill="#fff4cf"/><circle cx="78" cy="20" r="3" fill="#f0dca4"/><circle cx="91" cy="30" r="4" fill="#f0dca4"/><path d="M84 90Q100 66 88 62T70 90" stroke="${h.dark}" stroke-width="12" fill="none"/><path d="M84 90Q100 66 88 62T70 90" stroke="${h.body}" stroke-width="8.500" fill="none"/>
    <path d="M22 90Q40 74 36 56Q32 42 44 34" stroke="${h.dark}" stroke-width="20" fill="none" stroke-linecap="round"/><path d="M22 90Q40 74 36 56Q32 42 44 34" stroke="${h.body}" stroke-width="16" fill="none" stroke-linecap="round"/><path d="M30 86Q44 72 41 56Q38 46 47 38" stroke="${h.pale}" stroke-width="4.500" fill="none"/>
    ${repeat(5, (i) => `<path transform="translate(${[13, 24, 26, 25, 30][i]} ${[78, 68, 55, 42, 30][i]}) rotate(${[-50, -70, -90, -80, -50][i]})" d="M-5 3Q0-12 5 3Z" fill="${h.pop}"/>`)}<path d="M34 18Q32 6 20 2Q24 14 30 24ZM52 16Q56 4 48-4Q42 6 44 18Z" fill="${h.pale}"/>
    <path d="M30 26Q32 14 48 15Q62 17 73 30Q68 42 52 42Q30 42 30 26Z" fill="${h.body}"/><path d="M50 33Q62 30 73 30Q68 42 52 42Z" fill="${h.pale}"/><circle cx="68" cy="29" r="1.400" fill="${h.line}"/>${eye(47, 26, 4)}${blush(42, 34, '#8fd0ff')}
    <path d="M-4 90q10-9 20 0t20 0t20 0t20 0t20 0t20 0t20 0v14H-4z" fill="${h.dark}"/><path d="M-4 90q10-9 20 0t20 0t20 0t20 0t20 0t20 0t20 0" stroke="${h.pale}" stroke-width="2" fill="none"/>`,
];
const lonerHues = [
  'ember',
  'tide',
  'dusk',
  'sun',
  'blossom',
  'sun',
  'ember',
  'blossom',
  'dusk',
  'tide',
];

// Habitats: each color has its own light and horizon.
const scenes: Record<string, string> = {
  sun: '<path d="M-20 70Q30 52 70 66T190 58V110H-20Z" fill="#e59a3c"/><path d="M-20 80Q40 68 90 78T190 74V110H-20Z" fill="#b96a2b"/><circle cx="132" cy="24" r="13" fill="#fff6cf" opacity=".9"/>',
  tide: '<path d="M-20 66Q0 58 20 66T60 66T100 66T140 66T190 66V110H-20Z" fill="#3b86c4"/><path d="M-20 78Q0 70 20 78T60 78T100 78T140 78T190 78V110H-20Z" fill="#215a97"/><circle cx="30" cy="22" r="10" fill="#fff" opacity=".6"/>',
  ember:
    '<path d="M-20 74L24 46L44 64L82 38L120 66L146 48L190 74V110H-20Z" fill="#a33b3a"/><path d="M-20 82Q50 70 100 80T190 78V110H-20Z" fill="#6c2231"/><circle cx="128" cy="26" r="12" fill="#ffd58a" opacity=".8"/>',
  blossom:
    '<g fill="#e889ae"><circle cx="14" cy="62" r="17"/><circle cx="40" cy="68" r="14"/><circle cx="146" cy="60" r="19"/><circle cx="120" cy="69" r="13"/></g><path d="M-20 78Q50 66 100 76T190 72V110H-20Z" fill="#6bb39a"/>',
  dusk: '<path d="M-20 76L10 50L34 70L70 44L104 70L136 50L190 78V110H-20Z" fill="#3d3770"/><path d="M-20 84Q50 74 100 82T190 80V110H-20Z" fill="#272250"/><path d="M130 14a13 13 0 1 0 10 21a11 11 0 0 1-10-21" fill="#fff0c0"/><g fill="#fff"><circle cx="24" cy="18" r="1.200"/><circle cx="52" cy="10" r="1"/><circle cx="92" cy="20" r="1.300"/><circle cx="110" cy="8" r=".9"/></g>',
};

export const hueOf = (creature: number) =>
  creature < 45 ? order[Math.floor(creature / 9)] : lonerHues[creature - 45];
export function body(creature: number) {
  const hue = hues[hueOf(creature)];
  return creature < 45
    ? families[Math.floor(creature / 3)](creature % 3, hue)
    : loners[creature - 45](0, hue);
}
// A creature in its habitat, for cards.
export function habitat(creature: number, wide = false) {
  return `<svg class="habitat" viewBox="${wide ? '-30 -6 220 106' : '0 -4 160 108'}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${scenes[hueOf(creature)]}<g transform="${wide ? 'translate(20 0)' : 'translate(27 -5) scale(.88)'}">${body(creature)}</g></svg>`;
}
// Just the creature, for portraits and the journal.
export const portrait = (creature: number, name = '') =>
  `<svg class="portrait" viewBox="-4 -14 128 112" ${name ? `role="img" aria-label="${name}"` : 'aria-hidden="true"'}>${body(creature)}</svg>`;
