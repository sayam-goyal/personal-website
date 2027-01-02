// Spectacle. One canvas floats above the table and draws short-lived light, shards and dust.
// It never takes a tap, and its loop stops as soon as the last particle fades.
import './fx.css';

export type Point = { x: number; y: number };
type Shape =
  'shard' | 'spark' | 'dust' | 'petal' | 'brick' | 'star' | 'coin' | 'ribbon' | 'feather';
interface Particle {
  shape: Shape;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  age: number;
  life: number;
  size: number;
  angle: number;
  spin: number;
  flutter: number;
  color: string;
  // Swirling particles orbit a point while drifting inward or outward.
  orbit?: { x: number; y: number; radius: number; speed: number; pull: number };
}
// Everything that is a shape of light instead of a particle.
type Light = {
  age: number;
  life: number;
  under: boolean; // drawn behind the flying card instead of over it
  draw: (c: CanvasRenderingContext2D, t: number) => void;
};

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
export function motionEnabled() {
  const setting = localStorage.getItem('splendor.motion');
  return setting === 'on' || (setting !== 'off' && !reduced.matches);
}
// Ambient CSS animation follows the same switch as everything else.
export function syncMotion() {
  document.body.dataset.motion = motionEnabled() ? 'on' : 'off';
}
reduced.addEventListener?.('change', syncMotion);

export const gemLight: Record<string, string> = {
  diamond: '#fff7e0',
  sapphire: '#62a8ff',
  emerald: '#4ff0b2',
  ruby: '#ff6a78',
  onyx: '#a9a6e8',
  gold: '#ffcf62',
  pearl: '#ffc6dc',
  glass: '#c08bff',
};
const marvelLight: Record<string, string> = {
  diamond: '#ffe05a',
  sapphire: '#5aa7ff',
  emerald: '#ff9a45',
  ruby: '#ff5d68',
  onyx: '#b98bff',
  gold: '#eef5ff',
};
const wildsLight: Record<string, string> = {
  diamond: '#ff9cc4',
  sapphire: '#6cc0ff',
  emerald: '#ffd04f',
  ruby: '#ff7157',
  onyx: '#9a8cf0',
  gold: '#d9c2ff',
};
export function lightOf(color: string) {
  const game = document.body.dataset.game;
  const set = game === 'marvel' ? marvelLight : game === 'wilds' ? wildsLight : gemLight;
  return set[color] ?? gemLight[color] ?? '#ffe2a0';
}
export const rainbow = () =>
  ['diamond', 'sapphire', 'emerald', 'ruby', 'onyx'].map((c) => lightOf(c));

// One sheet sits above everything and holds the particles. The other goes behind a card in
// flight and is only on the page while something shines through it.
class Sheet {
  canvas = document.createElement('canvas');
  pen = this.canvas.getContext('2d')!;
  constructor(name: string) {
    this.canvas.className = name;
    this.canvas.setAttribute('aria-hidden', 'true');
    this.fit();
  }
  fit() {
    const ratio = Math.min(devicePixelRatio || 1, innerWidth < 700 ? 1.5 : 2);
    this.canvas.width = innerWidth * ratio;
    this.canvas.height = innerHeight * ratio;
    this.pen.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  ready() {
    if (this.canvas.parentElement !== stage()) stage().append(this.canvas);
    this.pen.clearRect(0, 0, innerWidth, innerHeight);
    return this.pen;
  }
}
let over: Sheet | undefined;
let under: Sheet | undefined;
let particles: Particle[] = [];
let lights: Light[] = [];
let frame = 0;
let last = 0;
const between = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
const capacity = () => (innerWidth < 700 ? 380 : 800) * quality;
// Share of the full effect to draw. It falls when frames run late and recovers when they don't.
let quality = 1;
const some = (n: number) => Math.max(1, Math.round(n * quality));
// Several very slow frames in a row mean the device has nothing to spare. The canvas then rests
// for a minute, which leaves the flying cards and gems to run on their own.
let late = 0;
let restUntil = 0;
const resting = () => performance.now() < restUntil;

// A modal dialog sits in the top layer, so effects follow it in to stay visible.
export function stage(): HTMLElement {
  const dialog = document.querySelector('dialog');
  return dialog?.open ? dialog : document.body;
}
function start() {
  if (!over || !under) {
    over = new Sheet('fx');
    under = new Sheet('fx under');
    addEventListener('resize', () => [over, under].forEach((sheet) => sheet!.fit()));
  }
  if (!frame) {
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
}

// A hex color with an opacity, whether it was written with three digits or six.
const veil = (color: string, alpha: string) =>
  (color.length === 4 ? color.replace(/[0-9a-f]/gi, '$&$&') : color) + alpha;
// Soft glows are stamped from a small sprite per color, which is far cheaper than blurring.
const sprites = new Map<string, HTMLCanvasElement>();
function glow(color: string) {
  let sprite = sprites.get(color);
  if (!sprite) {
    sprite = document.createElement('canvas');
    sprite.width = sprite.height = 64;
    const c = sprite.getContext('2d')!;
    const fade = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    fade.addColorStop(0, '#fff');
    fade.addColorStop(0.16, color);
    fade.addColorStop(0.45, veil(color, '66'));
    fade.addColorStop(1, veil(color, '00'));
    c.fillStyle = fade;
    c.fillRect(0, 0, 64, 64);
    sprites.set(color, sprite);
  }
  return sprite;
}

function paint(c: CanvasRenderingContext2D, p: Particle) {
  const t = p.age / p.life;
  const fade = t < 0.12 ? t / 0.12 : 1 - Math.max(0, (t - 0.55) / 0.45);
  const s = p.size;
  c.save();
  c.globalAlpha = Math.max(0, fade);
  c.translate(p.x, p.y);
  if (p.shape === 'spark' || p.shape === 'star') {
    c.globalCompositeOperation = 'lighter';
    const r = s * (p.shape === 'star' ? 2.6 : 2) * (1 - t * 0.4);
    c.drawImage(glow(p.color), -r, -r, r * 2, r * 2);
    if (p.shape === 'star') {
      c.rotate(p.angle);
      c.fillStyle = '#fff';
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const q = i % 2 ? s * 0.22 : s * 1.5 * (0.7 + 0.3 * Math.sin(p.age / 60));
        c.lineTo(Math.cos((i * Math.PI) / 4) * q, Math.sin((i * Math.PI) / 4) * q);
      }
      c.fill();
    }
    c.restore();
    return;
  }
  if (p.shape === 'dust') {
    const r = s * (0.7 + t * 1.5);
    c.globalAlpha *= 0.34;
    c.fillStyle = p.color;
    c.beginPath();
    c.arc(0, 0, r, 0, 7);
    c.fill();
    c.restore();
    return;
  }
  c.rotate(p.angle);
  c.fillStyle = p.color;
  if (p.shape === 'shard') {
    c.beginPath();
    c.moveTo(0, -s);
    c.lineTo(s * 0.62, s * 0.2);
    c.lineTo(0, s);
    c.lineTo(-s * 0.5, 0);
    c.fill();
    c.fillStyle = '#ffffffb0';
    c.beginPath();
    c.moveTo(0, -s);
    c.lineTo(s * 0.2, 0);
    c.lineTo(-s * 0.5, 0);
    c.fill();
  } else if (p.shape === 'brick') {
    c.fillRect(-s, -s * 0.6, s * 2, s * 1.2);
    c.fillStyle = '#ffffff38';
    c.fillRect(-s, -s * 0.6, s * 2, s * 0.35);
  } else if (p.shape === 'coin') {
    c.scale(Math.cos(p.age * 0.014 + p.flutter), 1);
    c.beginPath();
    c.arc(0, 0, s, 0, 7);
    c.fill();
    c.lineWidth = s * 0.22;
    c.strokeStyle = '#fff3c0';
    c.stroke();
  } else if (p.shape === 'ribbon') {
    c.scale(1, Math.cos(p.age * 0.012 + p.flutter));
    c.fillRect(-s * 0.45, -s, s * 0.9, s * 2);
  } else {
    // Petals and feathers share an almond outline.
    const thin = p.shape === 'feather' ? 0.26 : 0.6;
    c.scale(0.55 + 0.45 * Math.abs(Math.cos(p.age * 0.004 + p.flutter)), 1);
    c.beginPath();
    c.moveTo(0, -s * 1.3);
    c.quadraticCurveTo(s * thin * 1.7, 0, 0, s * 1.3);
    c.quadraticCurveTo(-s * thin * 1.7, 0, 0, -s * 1.3);
    c.fill();
    c.strokeStyle = '#ffffff70';
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(0, -s);
    c.lineTo(0, s);
    c.stroke();
  }
  c.restore();
}

function tick(now: number) {
  frame = 0;
  if (!over || !under) return;
  const dt = Math.min(250, now - last);
  last = now;
  late = dt > 110 ? late + 1 : 0;
  if (late >= 3) {
    late = 0;
    restUntil = now + 60000;
    particles = [];
    lights = [];
  }
  if (dt > 34) quality = Math.max(0.3, quality - 0.06);
  else if (dt < 22) quality = Math.min(1, quality + 0.01);
  for (const light of lights) light.age += dt;
  lights = lights.filter((light) => light.age < light.life);
  if (!particles.length && !lights.length) {
    over.canvas.remove();
    under.canvas.remove();
    return;
  }
  const pen = over.ready();
  const back = lights.some((light) => light.under) ? under.ready() : pen;
  if (back === pen) under.canvas.remove();
  for (const light of lights)
    if (light.age >= 0) light.draw(light.under ? back : pen, light.age / light.life);
  const k = dt / 16.7;
  particles = particles.filter((p) => {
    p.age += dt;
    if (p.age >= p.life) return false;
    if (p.age < 0) return true;
    if (p.orbit) {
      const o = p.orbit;
      o.radius = Math.max(0, o.radius - o.pull * k);
      p.angle += o.speed * k;
      p.x = o.x + Math.cos(p.angle) * o.radius;
      p.y = o.y + Math.sin(p.angle) * o.radius * 0.72 + p.vy * p.age * 0.06;
    } else {
      const drag = Math.pow(p.drag, k);
      p.vx *= drag;
      p.vy = p.vy * drag + p.gravity * k;
      p.x += p.vx * k + Math.sin(p.age * 0.006 + p.flutter) * p.flutter * 0.12 * k;
      p.y += p.vy * k;
      p.angle += p.spin * k;
    }
    paint(pen, p);
    return true;
  });
  frame = requestAnimationFrame(tick);
}

function add(p: Partial<Particle> & Point, delay = 0) {
  if (resting() || particles.length >= capacity()) return;
  particles.push({
    shape: 'spark',
    vx: 0,
    vy: 0,
    gravity: 0.1,
    drag: 0.97,
    life: 900,
    size: 4,
    angle: Math.random() * 6.3,
    spin: between(-0.2, 0.2),
    flutter: 0,
    color: '#ffe2a0',
    ...p,
    age: -delay,
  });
  start();
}
const shine = (life: number, draw: Light['draw'], delay = 0, behind = false) => {
  if (resting()) return;
  lights.push({ age: -delay, life, draw, under: behind });
  start();
};

export interface Burst {
  shape?: Shape;
  colors?: string[];
  count?: number;
  speed?: number;
  size?: number;
  life?: number;
  gravity?: number;
  drag?: number;
  // Direction in degrees (0 is right, -90 is up) and the width of the cone around it.
  aim?: number;
  cone?: number;
  delay?: number;
  radius?: number;
}
export function burst(at: Point | undefined, b: Burst = {}) {
  if (!at) return;
  const { count = 18, speed = 5, size = 5, life = 900, aim = -90, cone = 360, radius = 4 } = b;
  const shape = b.shape ?? 'spark';
  for (let i = 0; i < some(count); i++) {
    const a = ((aim + between(-cone / 2, cone / 2)) * Math.PI) / 180;
    const v = speed * between(0.35, 1.15);
    add(
      {
        shape,
        x: at.x + Math.cos(a) * between(0, radius),
        y: at.y + Math.sin(a) * between(0, radius),
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        gravity: b.gravity ?? (shape === 'dust' ? -0.015 : 0.13),
        drag: b.drag ?? (shape === 'petal' || shape === 'feather' ? 0.94 : 0.965),
        life: life * between(0.6, 1.2),
        size: size * between(0.55, 1.25),
        flutter: shape === 'petal' || shape === 'feather' ? between(2, 9) : Math.random() * 6,
        color: pick(b.colors ?? ['#ffe2a0']),
      },
      b.delay ?? 0,
    );
  }
}

export function swirl(
  at: Point | undefined,
  colors: string[],
  { count = 44, radius = 130, life = 1100, shape = 'petal' as Shape, delay = 0, size = 6 } = {},
) {
  if (!at) return;
  for (let i = 0; i < some(count); i++) {
    const r = radius * between(0.5, 1.1);
    add(
      {
        shape,
        x: at.x,
        y: at.y,
        vy: between(-1.5, 0.6),
        life: life * between(0.8, 1.1),
        size: size * between(0.6, 1.3),
        color: pick(colors),
        flutter: Math.random() * 6,
        orbit: {
          ...at,
          radius: r,
          speed: between(0.09, 0.16),
          pull: (r / (life / 16.7)) * 0.95,
        },
      },
      delay + between(0, 220),
    );
  }
}

const settle = (t: number) => 1 - Math.pow(1 - t, 3);
export function ring(
  at: Point | undefined,
  color: string,
  size = 90,
  { life = 620, width = 10, delay = 0 } = {},
) {
  if (!at) return;
  shine(
    life,
    (c, t) => {
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = (1 - t) * 0.9;
      c.strokeStyle = color;
      c.lineWidth = Math.max(0.5, width * (1 - t));
      c.beginPath();
      c.arc(at.x, at.y, size * settle(t), 0, 7);
      c.stroke();
      c.globalAlpha *= 0.35;
      c.lineWidth *= 2.6;
      c.stroke();
      c.restore();
    },
    delay,
  );
}
export function rays(
  at: Point | undefined,
  color: string,
  size = 210,
  { life = 1300, count = 14, delay = 0 } = {},
) {
  if (!at) return;
  const arms = Array.from({ length: count }, () => [between(0.05, 0.17), between(0.55, 1)]);
  shine(
    life,
    (c, t) => {
      const grow = settle(Math.min(1, t * 2.2));
      c.save();
      c.translate(at.x, at.y);
      c.rotate(t * 0.9);
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = Math.sin(Math.PI * Math.min(1, t * 1.05)) * 0.3;
      const fade = c.createRadialGradient(0, 0, 0, 0, 0, size);
      fade.addColorStop(0, color);
      fade.addColorStop(1, veil(color, '00'));
      c.fillStyle = fade;
      // Three passes of growing width give each ray a soft edge.
      for (const spread of quality > 0.7 ? [0.45, 0.8, 1.25] : [1]) {
        c.beginPath();
        arms.forEach(([w, l], i) => {
          const a = (i / count) * Math.PI * 2;
          const reach = size * l * grow;
          c.moveTo(0, 0);
          c.lineTo(Math.cos(a - w * spread) * reach, Math.sin(a - w * spread) * reach);
          c.lineTo(Math.cos(a + w * spread) * reach, Math.sin(a + w * spread) * reach);
        });
        c.fill();
      }
      c.restore();
    },
    delay,
    true,
  );
}
export function beam(
  at: Point | undefined,
  color: string,
  width = 70,
  { life = 900, delay = 0 } = {},
) {
  if (!at) return;
  shine(
    life,
    (c, t) => {
      const w = width * Math.sin(Math.PI * Math.min(1, t * 1.3 + 0.08));
      if (w <= 0) return;
      const fade = c.createLinearGradient(at.x - w / 2, 0, at.x + w / 2, 0);
      fade.addColorStop(0, veil(color, '00'));
      fade.addColorStop(0.5, veil(color, 'cc'));
      fade.addColorStop(1, veil(color, '00'));
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 1 - t;
      c.fillStyle = fade;
      c.fillRect(at.x - w / 2, 0, w, at.y + 24);
      c.restore();
    },
    delay,
  );
}
export function flash(color: string, strength = 0.34, life = 380, delay = 0) {
  shine(
    life,
    (c, t) => {
      c.save();
      c.globalAlpha = strength * (1 - t) * (1 - t);
      c.fillStyle = color;
      c.fillRect(0, 0, innerWidth, innerHeight);
      c.restore();
    },
    delay,
  );
}
// A forked streak of light between two points.
export function bolt(from: Point | undefined, to: Point | undefined, color: string, delay = 0) {
  if (!from || !to) return;
  const jag = () =>
    Array.from({ length: 11 }, (_, i) => {
      const t = i / 10;
      const sway = i % 10 ? between(-22, 22) : 0;
      return [from.x + (to.x - from.x) * t + sway, from.y + (to.y - from.y) * t + sway * 0.6];
    });
  let path = jag();
  let redraw = 0;
  shine(
    420,
    (c, t) => {
      if (t > redraw) {
        path = jag();
        redraw = t + 0.16;
      }
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.lineJoin = 'round';
      c.globalAlpha = 1 - t;
      for (const [w, tone] of [
        [9, veil(color, '55')],
        [2.4, '#ffffff'],
      ] as const) {
        c.lineWidth = w;
        c.strokeStyle = tone;
        c.beginPath();
        path.forEach(([x, y]) => c.lineTo(x, y));
        c.stroke();
      }
      c.restore();
    },
    delay,
  );
}
// A glowing head that sheds sparks along a curved path, timed to match a flying piece.
export function comet(
  from: Point | undefined,
  to: Point | undefined,
  color: string,
  { life = 640, delay = 0, size = 7, arc = 60 } = {},
) {
  if (!from || !to) return;
  const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 - arc };
  shine(
    life,
    (c, t) => {
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const q = 1 - e;
      const x = q * q * from.x + 2 * q * e * mid.x + e * e * to.x;
      const y = q * q * from.y + 2 * q * e * mid.y + e * e * to.y;
      c.save();
      c.globalCompositeOperation = 'lighter';
      const r = size * 3;
      c.drawImage(glow(color), x - r, y - r, r * 2, r * 2);
      c.restore();
      for (let i = 0; i < some(2); i++)
        add({
          x: x + between(-3, 3),
          y: y + between(-3, 3),
          vx: between(-0.5, 0.5),
          vy: between(-0.3, 0.7),
          gravity: 0.02,
          size: size * between(0.3, 0.75),
          life: between(260, 620),
          color,
        });
    },
    delay,
  );
}
// Sparks that shake loose from a moving element for as long as it stays on the page.
export function trail(
  el: HTMLElement,
  colors: string[],
  { size = 6, rate = 3, shape = 'spark' as Shape } = {},
) {
  const shed = () => {
    if (!el.isConnected || resting()) return;
    const box = el.getBoundingClientRect();
    if (Number(getComputedStyle(el).opacity) > 0.3)
      for (let i = 0; i < some(rate); i++)
        add({
          shape,
          x: box.x + box.width * between(0.2, 0.8),
          y: box.y + box.height * between(0.2, 0.8),
          vx: between(-0.9, 0.9),
          vy: between(-0.6, 1),
          gravity: 0.04,
          size: size * between(0.5, 1.2),
          life: between(280, 760),
          color: pick(colors),
        });
    start();
    requestAnimationFrame(shed);
  };
  requestAnimationFrame(shed);
}
// Something falls across the whole table for a while.
export function rain(shape: Shape, colors: string[], count = 90, span = 1600, size = 6) {
  for (let i = 0; i < some(count); i++) {
    add(
      {
        shape,
        x: between(0, innerWidth),
        y: between(-60, -10),
        vx: between(-0.7, 0.7),
        vy: between(1.5, 4),
        gravity: shape === 'petal' || shape === 'feather' ? 0.02 : 0.06,
        drag: 0.995,
        life: between(1900, 3300),
        size: size * between(0.6, 1.3),
        flutter: between(1, 8),
        color: pick(colors),
      },
      between(0, span),
    );
  }
}
export function fireworks(shots = 9, colors = rainbow()) {
  for (let i = 0; i < shots; i++) {
    const delay = i * 260 + between(0, 120);
    const at = { x: innerWidth * between(0.12, 0.88), y: innerHeight * between(0.1, 0.5) };
    const color = colors[i % colors.length];
    comet({ x: at.x + between(-60, 60), y: innerHeight }, at, color, { life: 430, delay, arc: 0 });
    ring(at, color, 120, { delay: delay + 420, width: 5 });
    burst(at, {
      colors: [color, '#fff'],
      count: 26,
      speed: 8,
      size: 4,
      life: 1200,
      delay: delay + 420,
    });
    burst(at, {
      shape: 'shard',
      colors: [color],
      count: 9,
      speed: 6,
      size: 6,
      life: 1400,
      delay: delay + 420,
    });
  }
}

// --- Pieces of the page that join in ----------------------------------------------------------
export function center(target: string | Element | null | undefined): Point | undefined {
  const el = typeof target === 'string' ? document.querySelector(target) : target;
  const box = el?.getBoundingClientRect();
  if (!box || !box.width || box.bottom < 0 || box.top > innerHeight) return;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
const middle = (): Point => ({ x: innerWidth / 2, y: innerHeight * 0.42 });
export const near = (target: string | Element | null | undefined) =>
  center(target) ?? center('.latest') ?? middle();

export function shake(force = 6, delay = 0) {
  window.setTimeout(() => {
    const el = document.querySelector<HTMLElement>('.board, .duel-layout');
    if (!el) return;
    el.style.setProperty('--shake', force + 'px');
    el.classList.remove('fx-shake');
    void el.offsetWidth; // restart the animation if it is already running
    el.classList.add('fx-shake');
    window.setTimeout(() => el.classList.remove('fx-shake'), 520);
  }, delay);
}
// Overlays clean themselves up even when a background tab skips their animation events.
function overlay(className: string, html: string, life: number, delay = 0) {
  const el = document.createElement('div');
  el.className = className;
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = html;
  window.setTimeout(() => {
    stage().append(el);
    window.setTimeout(() => el.remove(), life);
  }, delay);
  return el;
}
export function banner(title: string, note = '', tone = '#ffdc91', delay = 0, life = 1750) {
  const el = overlay(
    'fx-banner',
    `<strong>${title}</strong>${note ? `<span>${note}</span>` : ''}`,
    life,
    delay,
  );
  el.style.setProperty('--tone', tone);
  el.style.setProperty('--life', life + 'ms');
}
export function float(at: Point | undefined, text: string, color = '#ffe2a0', delay = 0) {
  if (!at) return;
  const el = overlay('fx-float', text, 1300, delay);
  el.style.left = at.x + 'px';
  el.style.top = at.y + 'px';
  el.style.color = color;
}
// A stronghold drops out of the sky onto its card.
export function slam(at: Point | undefined, icon: string, seat: string, delay = 0) {
  if (!at) return;
  const el = overlay('fx-slam', icon, 900, delay);
  el.style.left = at.x + 'px';
  el.style.top = at.y + 'px';
  el.style.setProperty('--seat', seat);
  const land = delay + 300;
  burst(at, {
    shape: 'dust',
    colors: ['#cbb897', '#8f8271'],
    count: 22,
    speed: 5,
    size: 13,
    aim: -90,
    cone: 210,
    life: 800,
    delay: land,
  });
  burst(at, {
    shape: 'brick',
    colors: [seat, '#d9cbb0'],
    count: 12,
    speed: 7,
    size: 4,
    cone: 170,
    delay: land,
    gravity: 0.32,
  });
  ring(at, seat, 120, { delay: land, width: 14 });
  shake(7, land);
}
// Growing: light gathers around the young creature, then opens like a flower on the new one.
export function bloom(
  from: string,
  to: string,
  title: string,
  note: string,
  colors: string[],
  delay = 0,
) {
  const at = middle();
  const el = overlay(
    'fx-bloom',
    `<div class="before">${from}</div><div class="cocoon"></div><div class="after">${to}</div><p><strong>${title}</strong><span>${note}</span></p>`,
    2900,
    delay,
  );
  el.style.setProperty('--tone', colors[0]);
  swirl(at, colors, {
    count: 70,
    radius: Math.min(230, innerWidth * 0.5),
    life: 1150,
    delay,
    size: 8,
  });
  swirl(at, ['#fff', colors[0]], {
    count: 34,
    radius: 150,
    life: 1050,
    shape: 'spark',
    delay: delay + 120,
    size: 5,
  });
  const open = delay + 1120;
  flash(colors[0], 0.4, 460, open);
  rays(at, colors[0], Math.min(420, innerWidth * 0.75), { delay: open, life: 1700, count: 18 });
  ring(at, '#ffffff', 260, { delay: open, width: 18, life: 780 });
  ring(at, colors[0], 190, { delay: open + 110, width: 12, life: 820 });
  burst(at, {
    shape: 'petal',
    colors,
    count: 60,
    speed: 11,
    size: 9,
    life: 1900,
    gravity: 0.07,
    delay: open,
  });
  burst(at, {
    shape: 'star',
    colors,
    count: 16,
    speed: 9,
    size: 4,
    life: 1300,
    gravity: 0.02,
    delay: open,
  });
}
