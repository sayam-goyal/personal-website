// Render the landscape only. All interactive spaces, rules, and symbols live in the client.
// Run from the project root with Node 24 and Astro's installed sharp dependency.
import sharp from 'sharp';
const w = 1600,
  h = 1136,
  scale = 2;
let seed = 497;
function rand() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const range = (a, b) => a + (b - a) * rand(),
  pick = (a) => a[Math.floor(rand() * a.length)],
  r = Math.round;
const layers = [];
const defs = [];
function gradient(name, stops, angle = '0%') {
  defs.push(
    `<linearGradient id="${name}" x2="${angle}" y2="100%">${stops.map(([at, c]) => `<stop offset="${at}%" stop-color="#${c}"/>`).join('')}</linearGradient>`,
  );
  return `url(#${name})`;
}
function path(d, c, a = 1) {
  layers.push(`<path fill="${c}" fill-opacity="${a.toFixed(2)}" d="${d}"/>`);
}
function dot(x, y, rx, ry, c, a = 1) {
  layers.push(
    `<ellipse cx="${r(x)}" cy="${r(y)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${c}" fill-opacity="${a.toFixed(2)}"/>`,
  );
}
function land(f, c, bottom = h, rough = 0, step = 5) {
  let d = 'M-5 ' + bottom;
  for (let x = -5; x <= w + 5; x += step) d += ` L${x} ${r(f(x) + range(-rough, rough))}`;
  path(d + ` L${w + 5} ${bottom}Z`, c);
}
const sin = Math.sin,
  cos = Math.cos;
const sky = gradient(
  'sky',
  [
    [0, 'a5becb'],
    [20, 'd9d9db'],
    [30, 'e9dfd6'],
    [52, 'fceac1'],
    [75, 'ecd6bb'],
    [100, 'c6abcf'],
  ],
  '80%',
);
path('M0 0H1600V1136H0Z', sky);
dot(1030, 136, 86, 86, '#fff3da', 0.67);
for (let j = 0; j < 62; j++) {
  let x = range(0, w),
    y = range(3, 190),
    size = range(115, 420);
  for (let k = 0; k < 12; k++)
    dot(
      x + range(-1, 1) * size * 0.4,
      y + range(-15, 15),
      range(18, 0.45 * size),
      range(3, 18),
      '#fff6eb',
      range(0.015, 0.06),
    );
}
// Distant ridges, then overlapping fir stands. Each silhouette has an independent branch line.
land(
  (x) => 158 + 34 * sin(x / 113) + 14 * sin(x / 46) + 6 * sin(x / 27) + 5 * cos(x / 10),
  '#9998b3',
  420,
  1.6,
);
land((x) => 185 + 35 * sin(x / 138 - 1) + 13 * cos(x / 53) + 3 * sin(x / 13), '#777e99', 420, 2);
function fir(x, y, size, c, aspect) {
  let t = y - size,
    d = `M${r(x)} ${r(t)}`;
  const lean = range(-0.03, 0.03);
  const pt = (u, m) => `L${r(x + (u + lean * m) * size)} ${r(t + size * m)}`;
  for (const side of [1, -1]) {
    let branch = '';
    for (let m = 0.055; m < 0.95; m += range(0.021, 0.063)) {
      const width = (0.01 + m * 0.17) * aspect * range(0.65, 1.17) * side;
      const drop = range(0.015, 0.046);
      const points = [
        pt(width * 0.27, m - 0.041),
        pt(width * 0.63, m - 0.01),
        pt(width * 0.54, m - 0.024),
        pt(width * 0.84, m),
        pt(width, m + drop),
        pt(width * 0.73, m + 0.018),
        pt(width * 0.79, m + 0.032),
        pt(width * 0.25, m + 0.007),
      ];
      branch = side === 1 ? branch + points.join('') : points.reverse().join('') + branch;
    }
    d += branch;
    if (side === 1) d += pt(0.03, 0.93) + pt(0.01, 1) + pt(-0.01, 1) + pt(-0.03, 0.93);
  }
  path(d + 'Z', c);
}
for (let j = 0; j < 4; j++) {
  const f = (x) => 250 + 43 * j + 36 * sin(x / 257 + j * 0.6) + 20 * cos(x / 153 + 2 * j);
  const shades = [
    ['#73899a', '#7c8b9f', '#82929e'],
    ['#506f79', '#5b797d', '#637e86'],
    ['#35595b', '#366060', '#3e6266'],
    ['#194947', '#214c4a', '#265653'],
  ][j];
  land((x) => f(x) - 18, shades[0], 450, 3);
  for (let x = -30; x < w + 30; x += range(3 + j * 3, 9 + j * 6)) {
    let size = range(0.38, 1) * (52 + j * 39) * (1 + 0.27 * sin(x / 130 + j));
    fir(x, f(x), size, pick(shades), range(0.67, 1.4));
  }
}
for (const [x, y, s] of [
  [-10, 411, 345],
  [60, 399, 266],
  [159, 390, 305],
  [241, 413, 259],
  [398, 411, 196],
  [478, 416, 239],
  [615, 402, 144],
  [1136, 405, 183],
  [1282, 434, 238],
  [1366, 445, 186],
  [1545, 416, 312],
  [1602, 402, 278],
])
  fir(x, y, s, '#103f3e', 0.94);
for (let j = 0; j < 2400; j++) {
  const x = rand() * w,
    y = 392 + sin(x / 130) * 13 + range(-18, 22);
  dot(
    x,
    y,
    range(4, 18),
    range(3, 17),
    pick(['#59713c', '#6f8140', '#9ca642', '#274e3a']),
    range(0.25, 0.68),
  );
}
for (const [x, y, k] of [
  [831, 100, 1],
  [888, 117, 0.8],
  [915, 89, 0.6],
  [957, 112, 0.5],
  [780, 85, 0.56],
]) {
  path(
    `M${x} ${y} q${k * 16} -3 ${k * 24} 6 q${k * 9} -12 ${k * 24} -10 q${-k * 16} 2 ${-k * 24} 16 Q${x + 15 * k} ${y + 1} ${x} ${y}`,
    '#303f51',
    0.76,
  );
}
// Grassland. Arcing bands and curved seed heads follow the slope.
const meadow = gradient('meadow', [
  [0, 'c79230'],
  [12, 'e4b947'],
  [33, 'f1cf65'],
  [49, 'f2d97a'],
  [66, 'bdba57'],
  [100, '7c963f'],
]);
const crest = (x) => 397 + 17 * sin(x / 193 + 1.4) - 14 * cos(x / 412);
land(crest, meadow, 860, 1.8);
for (let i = 0; i < 46; i++) {
  const x = range(-250, 1590),
    y = range(452, 797),
    dx = range(260, 970),
    dy = range(-74, 74);
  path(
    `M${r(x)} ${r(y)}q${r(dx / 2)} ${r(dy - 45)} ${r(dx)} ${r(dy)} q${-r(dx / 2)} ${r(-dy + range(0, 115))} ${-r(dx)} ${-r(dy)}`,
    pick(['#fdf4b1', '#cd7c1f', '#fffac4', '#ac7b3f']),
    range(0.04, 0.18),
  );
}
function blade(x, y, dx, dy, width, c, a = 1) {
  const mx = r(x + dx * 0.18),
    my = r(y - dy * 0.6);
  path(
    `M${r(x - width)} ${r(y)}Q${mx} ${my} ${r(x + dx)} ${r(y - dy)} Q${r(mx + width)} ${my} ${r(x + width)} ${r(y)}`,
    c,
    a,
  );
}
for (let i = 0; i < 13400; i++) {
  const x = rand() * w,
    y = range(crest(x) + 8, 805),
    k = (y - 390) / 400;
  blade(
    x,
    y,
    range(-10, 19) * k,
    range(7, 45) * k,
    range(0.4, 1.5),
    pick(['#fff2a0', '#fff2bf', '#9c7b25', '#a48b37']),
    range(0.1, 0.35),
  );
}
for (let j = 0; j < 39; j++) {
  const cx = rand() * w,
    cy = range(672, 790);
  for (let i = 0; i < 38; i++) {
    const x = range(cx - 38, cx + 38),
      y = cy + range(-20, 19);
    blade(x, y, 6, 20, 1, '#778433', 0.68);
    dot(
      x + 6,
      y - 19,
      range(0.9, 3),
      range(0.6, 2),
      pick(['#fff8cf', '#f7d363', '#ffeda3', '#efae39']),
      0.85,
    );
  }
}
// Open water with a curved bank, narrow reflections, rushes and cattails.
const lake = gradient(
  'lake',
  [
    [0, '6e968d'],
    [14, '92bbb4'],
    [32, '78acbd'],
    [65, '467da0'],
    [88, '365983'],
    [100, '5d6286'],
  ],
  '12%',
);
const bank = (x) => 882 + 51 * sin(x / 220 + 0.9) + 11 * sin(x / 81);
land(bank, lake, h, 1.4);
for (let i = 0; i < 4400; i++) {
  const x = rand() * w,
    y = range(bank(x) + 2, h);
  dot(
    x,
    y,
    range(2, 48),
    range(0.25, 1.7),
    pick(['#e3f4ec', '#f7dda6', '#263855', '#50718e']),
    range(0.04, 0.28),
  );
}
for (let j = 0; j < 3; j++) {
  for (let x = 0; x < w; x += range(1, 3.6)) {
    const y = bank(x) - 26 + 12 * j;
    let size = (y - 749) * range(0.32, 1.02);
    const c = pick(
      [
        ['#b8ad46', '#94a145', '#c6ba54'],
        ['#798836', '#667b38', '#527539'],
        ['#285944', '#3e6948', '#145248'],
      ][j],
    );
    blade(x, y, range(-42, 46), size, range(2, 6), c, 0.95);
    if (j === 2 && rand() < 0.055) {
      const dx = range(-12, 16),
        sy = size * 1.08;
      path(`M${r(x)} ${r(y)}l${r(dx)} -${r(sy)}h2l${-r(dx)} ${r(sy)}`, '#576435');
      dot(x + dx, y - sy, 3, 14, '#81542f');
    }
  }
  let shore = 'M0 ' + r(bank(0));
  for (let x = 0; x <= w; x += 4) shore += ' L' + x + ' ' + r(bank(x) - 39 + 12 * j + range(-2, 2));
  for (let x = w; x >= 0; x -= 4) shore += ' L' + x + ' ' + r(bank(x));
  path(shore + 'Z', ['#98a046', '#677c37', '#245842'][j]);
}
for (let x = 0; x < w; x += 2) {
  const y = bank(x);
  for (let j = 0; j < 4; j++)
    blade(
      x,
      y,
      range(-20, 24),
      range(7, 49),
      range(0.5, 2.6),
      pick(['#173f37', '#53773e', '#3f7548', '#1d5041']),
      0.92,
    );
  dot(x, y + range(1, 10), range(5, 24), 0.82, '#194c4e', 0.31);
}
for (let i = 0; i < 760; i++) {
  const x = rand() * w;
  const k = Math.pow(Math.abs(x - 800) / 800, 7);
  blade(
    x,
    1155,
    range(-53, 54),
    17 + range(28, 163) * k,
    range(1, 6),
    pick(['#183b46', '#203f4f', '#284756', '#304f56']),
    0.92,
  );
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * scale}" height="${h * scale}" viewBox="0 0 ${w} ${h}"><defs>${defs.join('')}</defs>${layers.join('')}</svg>`;
// Break up the clean path edges with a reproducible wash and fine paper grain.
const width = w * scale,
  height = h * scale;
const base = await sharp(Buffer.from(svg)).removeAlpha().raw().toBuffer();
const painted = Buffer.alloc(base.length);
function noise(step) {
  const stride = Math.ceil(width / step) + 1;
  const grid = Float32Array.from({ length: stride * (Math.ceil(height / step) + 1) }, () =>
    range(-1, 1),
  );
  return (x, y) => {
    x /= step;
    y /= step;
    const ix = x | 0,
      iy = y | 0,
      i = ix + iy * stride,
      dx = x - ix,
      dy = y - iy;
    return (
      (grid[i] * (1 - dx) + grid[i + 1] * dx) * (1 - dy) +
      (grid[i + stride] * (1 - dx) + grid[i + stride + 1] * dx) * dy
    );
  };
}
const washes = [3, 9, 27, 65, 171].map(noise);
const clamp = (x, max) => Math.max(0, Math.min(max, r(x)));
for (let y = 0; y < height; y++)
  for (let x = 0; x < width; x++) {
    const a = washes[0](x, y),
      b = washes[1](x, y),
      c = washes[2](x, y),
      d = washes[3](x, y),
      e = washes[4](x, y);
    const sx = clamp(x + 2 * a + 3 * c, width - 1),
      sy = clamp(y + 2 * b + 5 * d, height - 1);
    const tint = 1 + 0.042 * a + 0.04 * b + 0.055 * c + 0.056 * d + 0.068 * e;
    const grain = range(-8, 8) + range(-5, 5);
    for (let k = 0; k < 3; k++)
      painted[(x + y * width) * 3 + k] = clamp(base[(sx + sy * width) * 3 + k] * tint + grain, 255);
  }
const painting = sharp(painted, { raw: { width, height, channels: 3 } });
await painting.clone().webp({ quality: 81, effort: 5 }).toFile('public/wingspan/preserve@2x.webp');
await painting
  .resize(w, h)
  .webp({ quality: 86, effort: 5 })
  .toFile('public/wingspan/preserve.webp');
