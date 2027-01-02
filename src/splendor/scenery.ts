import type { Tier } from './types';

// Small, layered landscapes. Each tier follows a different part of the trade route.
function repeat(n: number, paint: (i: number) => string) {
  return Array.from({ length: n }, (_, i) => paint(i)).join('');
}
function pines(x: number, n: number) {
  return repeat(
    n,
    (i) =>
      `<path transform="translate(${x + i * 10} 77) scale(1 ${0.5 + ((x + i * 7) % 8) / 9})" d="M0 -34l-5 14h2l-5 11h3l-6 11h22L5 -9h3L3 -20h2Z"/>`,
  );
}
function mountain(x: number, y: number, k: number) {
  return `<g transform="translate(${x} ${y}) scale(${k})">
    <path d="M-62 55L-24 16 -19 16 0 0 9 11 14 12 57 55Z" fill="var(--ridge)"/>
    <path d="M0 0L-8 19 -5 22 -22 55H57L14 12 9 11Z" fill="var(--land)"/>
    <path fill="var(--light)" d="M-19 16L0 0 9 11 14 12 20 19 5 12 6 16 -3 9 -12 19 -10 13Z"/></g>`;
}
function highlands(id: number) {
  const x = 47 + id * 13;
  const mill = `<g transform="translate(85 54)">
    <path d="M-10 19L-6 -4 0 -11 6 -4 10 19Z"/><path d="M-3 18V10q3-6 6 0v8Z" fill="var(--ridge)"/>
    <g fill="var(--light)">${repeat(4, (i) => `<path transform="rotate(${i * 90 + 31})" d="M-1 1V-22H5V-8H1V1Z"/>`)}</g>
    <circle r="2" fill="var(--land)"/></g>`;
  const cabin = `<g transform="translate(${114 - id * 8} 55)">
    <path d="M-11 4L0-6 11 4V17H-11ZM-14 4H14L3-7H-4ZM5-1V-9H8V-1Z"/>
    <path fill="var(--light)" d="M-6 7h4v5h-4zM2 7h4v5H2Z"/></g>`;
  return (
    mountain(117, 35, 0.96) +
    mountain(x, 24 + id * 2, 1.14) +
    `<path d="M0 54L46 67 112 57 160 62V100H0Z" fill="var(--land)"/>
    <path fill="var(--ridge)" d="M76 63Q91 66 74 69T96 76L82 90H112L109 75Q78 70 86 69T76 63Z"/>
    <g fill="var(--shadow)">${pines(3, 4)}${pines(130, 4)}${id === 3 ? mill : id === 1 ? cabin : pines(90, 3)}
    <path d="M0 66L57 74 114 69 160 65V100H0Z"/></g>`
  );
}

function port(id: number) {
  const lighthouse = `<g transform="translate(95 18)">
    <path d="M-10 51L-6 13H6L11 51ZM-9 14H9V11H-9ZM-8 4H8L0-2Z"/>
    <path fill="var(--light)" d="M-5 5H5V11H-5Z M-6 15L-9 44H-5L-3 15Z"/></g>`;
  const sailboat = `<g transform="translate(${id === 0 ? 74 : 56} 69)">
    <path d="M-33-7L-23 1H22L32-7ZM-2-9V-53H0V-9Z"/>
    <path fill="var(--light)" d="M-5-49Q-19-37-27-14L-5-12ZM2-43Q14-29 24-13L2-11Z"/>
    <path fill="var(--ridge)" d="M-5-49Q-18-31-19-13L-5-12ZM2-43L11-12 2-11Z"/>
    <path d="M-1-53H15L10-50 15-47H-1Z" fill="var(--light)"/></g>`;
  const bridge = `<path fill-rule="evenodd" d="M0 39Q80 53 160 39V76H0ZM46 74H109V71A31.5 21 0 0 0 46 71ZM4 74H38V68A17 19 0 0 0 4 68ZM117 74H156V68A19 20 0 0 0 117 68Z"/>
    ${repeat(4, (i) => `<path transform="translate(${i * 37 + 18} 0)" d="M-4 44V30L0 24 4 30V44Z"/>`)}`;
  return `<path fill="var(--ridge)" d="M0 31L35 45 59 44 100 56 137 35 160 33V80H0Z"/>
    <path fill="var(--land)" d="M0 44L33 51 65 59 103 55 142 44 160 46V100H0Z"/>
    <path fill="var(--ridge)" opacity=".7" d="M0 60H160V100H0Z"/>
    ${repeat(14, (i) => `<path d="M${(i * 47) % 136} ${63 + ((i * 7) % 17)}h${4 + (i % 6) * 3}" stroke="var(--light)" opacity=".5"/>`)}
    <g fill="var(--shadow)">
    ${id === 2 ? bridge : id === 1 ? lighthouse : sailboat}
    <path d="M0 53L25 63 47 66 0 74ZM160 41L132 51 102 58 89 64 160 60ZM0 76L80 87 160 68V100H0Z"/></g>`;
}

function city(id: number) {
  const tower = (x: number, y: number, w: number, dome: boolean) => `
    <g transform="translate(${x} ${y}) scale(${w} 1)">
      <path d="M-10 4V55H10V4Z" fill="var(--land)"/>
      <path d="M-10 5H-4V55H-10Z" fill="var(--ridge)"/>
      <path d="${dome ? 'M-11 3Q-11-8 0-12Q11-8 11 3Z' : 'M-12 3L0-12 12 3Z'}M-12 3H12V6H-12Z" fill="var(--shadow)"/>
      <path d="M0-10V-17" stroke="var(--land)" stroke-width="1.6"/>
      ${repeat(3, (i) => `<path fill="var(--light)" d="M${i * 6 - 7} 18v-6q1-4 2 0v6Z"/>`)}
    </g>`;
  const fort = `<g transform="translate(80 26)">
    <path d="M-26 37V11H26V37ZM-12 12V-4H-7V0H-2V-4H2V0H7V-4H12V12Z" fill="var(--land)"/>
    <path d="M-24 10H24V15H-24ZM-3 11V7q3-5 6 0v4Z" fill="var(--light)"/>
    <path d="M0-4V-19" stroke="var(--shadow)" stroke-width="2"/>
    <path d="M0-19H17L12-15 17-11H0Z" fill="var(--light)"/>
    </g>${tower(54, 30, 0.72, false)}${tower(106, 30, 0.72, false)}`;
  const temple = `<g fill="var(--shadow)">
    <path d="M39 38L80 14 121 38ZM41 40H119V44H41Z"/>
    <path fill="var(--light)" d="M55 33L80 19 105 33Z"/>
    ${repeat(6, (i) => `<path d="M${47 + i * 12} 44v21h6V44Z"/>`)}</g>`;
  const landmark =
    id === 2
      ? fort
      : id === 3
        ? temple
        : tower(68 + id * 7, 28 + id * 2, 1.32, id === 0) +
          tower(50, 41, 0.55, false) +
          tower(101, 44, 0.62, false);
  return `<path d="M0 58L31 43 68 51 120 35 160 47V95H0Z" fill="var(--ridge)"/>
    ${tower(37, 49, 0.55, false)}${tower(114, 42, 0.7, true)}
    ${landmark}
    <g fill="var(--shadow)">
    ${repeat(
      10,
      (i) => `<g transform="translate(${i * 17} ${61 - ((i * 13 + id * 7) % 17)})">
      <path d="M-10 34V4L0-3 11 4V34Z"/><path d="M-6 8h3v5h-3zM1 8h3v5H1Z" fill="var(--light)" opacity=".72"/></g>`,
    )}
    <path d="M0 74H160V100H0Z"/></g>`;
}

export function scene(id: number, tier: Tier) {
  const variant = (id + Math.floor(id / 8)) % 4;
  const skyX = 43 + ((id * 29) % 64);
  const paint = [highlands, port, city][tier - 1];
  return `<svg class="landscape" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <g transform="${id % 3 === 1 ? 'translate(160 0) scale(-1 1)' : ''}">
      <circle cx="${skyX}" cy="${38 - (id % 8)}" r="${id % 3 === 0 ? 19 : 13}" fill="var(--light)" opacity=".89"/>
      <path d="M22 32h47m19 4h37m-89 5h29m-17-17h18" stroke="var(--light)" opacity=".38"/>
      ${paint(variant)}
    </g></svg>`;
}
