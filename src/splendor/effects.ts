import { card, escape, isMarvel, isWilds } from './art';
import { hueOf, portrait } from './creatureArt';
import { cardById } from './data';
import { stone } from './duel';
import { duel } from './duelData';
import { icon } from './duelIcons';
import { seatColor } from './expansions';
import type { Token } from './forgers';
import { forgery } from './forgersData';
import { emblem, fort } from './orientArt';
import { playCascade, playGems, playSound } from './sound';
import {
  banner,
  beam,
  bloom,
  bolt,
  burst,
  center,
  comet,
  fireworks,
  flash,
  float,
  lightOf,
  motionEnabled,
  near,
  rain,
  rainbow,
  rays,
  ring,
  shake,
  slam,
  stage,
  swirl,
  trail,
  type Point,
} from './fx';
import { type Color, type Move, type Room } from './types';

const GOLD = '#ffcf62';
// How long a token and a purchased card stay in the air.
const FLIGHT = 720;
const HERO = 1080;

const rect = (selector: string) => document.querySelector(selector)?.getBoundingClientRect();
const seat = (i: number) => `[data-seat="${i}"]`;
const held = (i: number, c: string) => `${seat(i)} [data-token="${c}"]`;
const bonus = (i: number, c: string) => `${seat(i)} [data-bonus="${c}"]`;
const score = (i: number) => `${seat(i)} .who b`;
const hand = (i: number) => `${seat(i)} .hand`;
const bank = (c: Color) => `[data-take="${c}"] .coin`;
const inMarket = (id: number) => `.market [data-card="${id}"]`;
function visible(box?: DOMRect) {
  return box && box.width && box.bottom > 0 && box.top < innerHeight ? box : undefined;
}
const middle = (box?: DOMRect): Point | undefined =>
  box && { x: box.x + box.width / 2, y: box.y + box.height / 2 };

function highlight(el: HTMLElement | null | undefined, name: string, delay: number) {
  if (!el) return;
  el.style.animationDelay = delay + 'ms';
  el.classList.add(name);
}
const pulse = (selector: string, delay: number) =>
  highlight(document.querySelector<HTMLElement>(selector), 'move-pulse', delay);

interface Flight {
  hero?: boolean;
  colors?: string[];
}
// Animate disposable copies. The actual controls already reflect the confirmed state.
function fly(
  html: string,
  origin: DOMRect | undefined,
  destination: string,
  delay: number,
  { hero, colors }: Flight = {},
) {
  const from = middle(visible(origin) ?? visible(rect('.latest')));
  const to = middle(visible(rect(destination)) ?? visible(rect('.latest')));
  if (!from || !to) return;
  const part = document.createElement('div');
  part.className = 'flying' + (hero ? ' hero' : '');
  part.setAttribute('aria-hidden', 'true');
  part.innerHTML = html;
  const dx = to.x - from.x,
    dy = to.y - from.y;
  part.style.left = from.x + 'px';
  part.style.top = from.y + 'px';
  part.style.setProperty('--mid-x', dx * 0.48 + 'px');
  part.style.setProperty('--mid-y', dy * 0.48 - Math.min(54, from.y * 0.35) + 'px');
  part.style.setProperty('--end-x', dx + 'px');
  part.style.setProperty('--end-y', dy + 'px');
  if (hero) {
    // A purchase swings toward the middle of the screen before it lands.
    part.style.setProperty('--mid-x', (innerWidth / 2 - from.x) * 0.34 + 'px');
    part.style.setProperty('--mid-y', (innerHeight * 0.42 - from.y) * 0.34 - 18 + 'px');
  }
  part.style.animationDelay = delay + 'ms';
  part.style.setProperty('--wait', delay + 'ms');
  const life = hero ? HERO : FLIGHT;
  // Some embedded browsers suppress animation events when a tab is backgrounded.
  const fallback = window.setTimeout(() => part.remove(), delay + life + 380);
  const remove = () => {
    clearTimeout(fallback);
    part.remove();
  };
  part.addEventListener('animationend', (e) => {
    if (e.target === part) remove();
  });
  part.addEventListener('animationcancel', (e) => {
    if (e.target === part) remove();
  });
  stage().append(part);
  if (colors) window.setTimeout(() => trail(part, colors), delay + 60);
  pulse(destination, delay + life * 0.68);
}
const tokenHtml = (c: Token, n = 1) =>
  `<div class="travel-token ${c}">${stone(c)}${n > 1 ? '<b>×' + n + '</b>' : ''}</div>`;

// One thing that happened: how long it takes, and what to see and hear.
interface Beat {
  length: number;
  play(at: number, moving: boolean): void;
}
const splash = (at: Point | undefined, colors: string[], delay: number, size = 1) => {
  burst(at, {
    colors: [...colors, '#ffffff'],
    count: 12 * size,
    speed: 4.5 + size,
    size: 4,
    life: 620,
    delay,
  });
  ring(at, colors[0], 34 * size, { delay, width: 6, life: 460 });
};

// Piles of tokens leave one place and arrive at another, each with its own note.
function tokens(pieces: Token[], from: (c: Token) => string, to: (c: Token) => string): Beat {
  const groups = [...new Set(pieces)].map((c) => ({
    c,
    n: pieces.filter((x) => x === c).length,
    origin: rect(from(c)),
  }));
  return {
    length: 560 + groups.length * 70,
    play(at, moving) {
      if (!moving) return;
      groups.forEach(({ c, n, origin }, i) => {
        const delay = at + i * 82;
        const light = lightOf(c);
        const start = middle(visible(origin));
        burst(start, {
          shape: isWilds() ? 'petal' : 'shard',
          colors: [light, '#fff'],
          count: 9 + n * 4,
          speed: 5.5,
          size: 6,
          life: 800,
          delay,
        });
        ring(start, light, 54 + n * 12, { delay, width: 8, life: 480 });
        fly(tokenHtml(c, n), origin, to(c), delay, { colors: [light, light, '#ffffff'] });
        splash(near(to(c)), [light], delay + FLIGHT * 0.78, n > 1 ? 2 : 1.4);
      });
    },
  };
}
const notes = (pieces: Token[]) =>
  [...new Set(pieces)].flatMap((c) => pieces.filter((x) => x === c));

// Where a card leaves from, captured before the table is redrawn.
function departure(m: Extract<Move, { action: 'buy' | 'reserve' }>) {
  if (m.action === 'reserve')
    return rect(m.card === null ? `[data-tier="${m.tier}"]` : inMarket(m.card));
  return m.hand
    ? (visible(rect(`.reserved [data-card="${m.card}"]`)) ?? rect(hand(m.actor)))
    : rect(inMarket(m.card));
}

function purchase(m: Extract<Move, { action: 'buy' }>, before: Room, after: Room): Beat {
  const c = cardById(m.card);
  const color = m.pair ?? (c.bonus === 'wild' || c.bonus === 'none' ? 'gold' : c.bonus);
  const light = lightOf(color);
  const origin = departure(m);
  const paid = tokens(
    m.pieces,
    (p) => held(m.actor, p),
    (p) => bank(p as Color),
  );
  const level = c.tier > 3 ? 3 : (c.tier as 1 | 2 | 3);
  const legend = isWilds() && c.tier > 3;
  const lead = m.conquest ? 620 : legend ? 420 : c.toll ? 320 : 120;
  const land = lead + HERO * 0.86;
  const target = c.bonus === 'none' ? score(m.actor) : bonus(m.actor, color);
  return {
    length: land + 260,
    play(at, moving) {
      const impact = at + (moving ? land : 120);
      playSound('reserve', at + (moving ? lead : 0));
      playSound(`buy${level}`, impact - 240);
      if (c.points) playSound('points', impact + 130);
      if (m.conquest) playSound('conquest', at);
      if (m.spent?.length) playSound(c.toll ? 'dragon' : 'lanterns', at);
      if (legend) playSound('legend', at + 60);
      if (m.time) playSound('extra', impact + 120);
      if (m.assemble) playSound('noble', impact + 420);
      if (!moving) return;
      const slot = middle(visible(origin)) ?? near('.latest');
      const goal = near(target);
      const many = isWilds() ? [light, '#ffffff', '#ffe08a'] : [light, '#ffffff'];
      paid.play(at, true);
      if (m.conquest) {
        banner(
          'Conquest!',
          `${owner(after, m.actor)} strongholds take the card`,
          seatColor(m.actor),
          at,
          1500,
        );
        flash(seatColor(m.actor), 0.3, 420, at + 340);
        for (let i = 0; i < 3; i++)
          ring(slot, i % 2 ? '#fff' : seatColor(m.actor), 120 + i * 90, {
            delay: at + i * 150,
            width: 16,
            life: 760,
          });
        burst(slot, {
          shape: 'brick',
          colors: [seatColor(m.actor), '#d9cbb0'],
          count: 34,
          speed: 12,
          size: 5,
          gravity: 0.34,
          life: 1200,
          delay: at + 340,
        });
        burst(slot, {
          shape: 'dust',
          colors: ['#cbb897', '#8f8271'],
          count: 20,
          speed: 6,
          size: 15,
          life: 1000,
          delay: at + 340,
        });
        shake(10, at + 340);
      }
      if (m.spent?.length && c.toll) dragon(near(seat(m.actor)), slot, light, at);
      else if (m.spent?.length)
        m.spent.forEach((_, i) => {
          const from = near(seat(m.actor));
          const lamp = { x: from.x + (i - (m.spent!.length - 1) / 2) * 56, y: from.y };
          burst(lamp, {
            shape: 'coin',
            colors: [GOLD, '#ffb35c'],
            count: 12,
            speed: 7,
            size: 5,
            life: 1100,
            delay: at + i * 90,
          });
          burst(lamp, {
            shape: 'dust',
            colors: ['#ff9c5b', '#ffcf62'],
            count: 14,
            speed: 3,
            size: 12,
            life: 900,
            delay: at + i * 90,
          });
          comet(lamp, slot, '#ffb35c', { delay: at + 120 + i * 110, life: 520, size: 9, arc: 90 });
        });
      if (legend) {
        banner(c.name!, `joins ${who(after, m.actor)}`, light, at + 120, 1900);
        rays(slot, light, 330, { delay: at, life: 1700, count: 18 });
        swirl(slot, [light, '#fff', GOLD], { count: 56, radius: 190, delay: at, life: 1000 });
        rain('star', [light, '#fff'], 34, 900, 3);
      }
      burst(slot, {
        shape: isWilds() ? 'petal' : 'shard',
        colors: many,
        count: 12 + level * 8,
        speed: 5 + level * 1.5,
        size: 5 + level,
        life: 900,
        delay: at + lead,
      });
      ring(slot, light, 60 + level * 22, { delay: at + lead, width: 9 });
      if (level === 3) {
        rays(slot, light, 240, { delay: at + lead, life: 1000 });
        flash(light, 0.16, 360, impact);
        shake(7, impact);
        burst(goal, {
          shape: 'star',
          colors: [light, GOLD],
          count: 12,
          speed: 7,
          size: 4,
          life: 1000,
          delay: impact,
        });
      }
      fly(
        card(m.card, false, true, { pair: m.pair, cls: c.tier > 3 && isWilds() ? 'wide' : '' }),
        origin,
        target,
        at + lead,
        { hero: true, colors: [light, '#fff6d6'] },
      );
      splash(goal, [light], impact, 1 + level * 0.5);
      if (isMarvel())
        for (let i = 0; i < level; i++) bolt(slot, goal, light, at + lead + 360 + i * 130);
      if (c.points) points(m.actor, c.points, impact + 130);
      if (m.time) {
        swirl(goal, ['#67ffc7', '#ffffff'], {
          count: 46,
          radius: 120,
          shape: 'spark',
          delay: impact + 120,
        });
        ring(goal, '#67ffc7', 130, { delay: impact + 620, width: 14 });
      }
      if (m.assemble) {
        banner('Assembled', `+3 for ${who(after, m.actor)}`, '#9cc7ff', impact + 420, 1700);
        for (const p of before.players.keys())
          if (p !== m.actor) bolt(near(seat(p)), near(seat(m.actor)), '#9cc7ff', impact + 460);
      }
    },
  };
}
const who = (r: Room, i: number) => (i === r.me ? 'you' : escape(r.players[i].name));
const owner = (r: Room, i: number) => (i === r.me ? 'Your' : escape(r.players[i].name) + '’s');
// Prestige rises off the scoreboard.
function points(i: number, n: number, delay: number, color = '#ffe2a0') {
  const at = near(score(i));
  float(at, '+' + n, color, delay);
  burst(at, {
    shape: 'star',
    colors: [color, '#fff'],
    count: 5 + n * 2,
    speed: 4,
    size: 3,
    life: 800,
    gravity: 0.03,
    delay,
  });
  highlight(document.querySelector<HTMLElement>(score(i)), 'score-pop', delay);
}
// A ribbon of light coils from the cards given up toward the dragon that wanted them.
function dragon(from: Point, to: Point, light: string, at: number) {
  burst(from, { shape: 'shard', colors: [light, '#fff'], count: 30, speed: 8, size: 7, delay: at });
  for (let i = 0; i < 9; i++)
    comet(from, to, i % 3 ? light : '#ffffff', {
      delay: at + i * 46,
      life: 760,
      size: 12 - i,
      arc: 150 * (i % 2 ? 1 : -0.6),
    });
  swirl(to, [light, '#fff6d6', '#ffffff'], {
    count: 60,
    radius: 170,
    shape: 'spark',
    delay: at + 380,
    life: 900,
  });
  flash(light, 0.22, 500, at + 840);
}

function beatOf(m: Move, before: Room, after: Room): Beat {
  const quiet = (length: number, play: Beat['play'] = () => {}): Beat => ({ length, play });
  switch (m.action) {
    case 'take':
    case 'gift': {
      const beat = tokens(
        m.pieces,
        (c) => bank(c as Color),
        (c) => held(m.actor, c),
      );
      const post = m.action === 'gift' ? rect(`${seat(m.actor)} [data-post]`) : undefined;
      return quiet(beat.length, (at, moving) => {
        if (m.action === 'gift') playSound('gift', at);
        playSound('take', at);
        playGems(notes(m.pieces), at + (moving ? FLIGHT * 0.74 : 90));
        beat.play(at, moving);
        if (moving && post)
          comet(middle(visible(post)), near(bank(m.pieces[0])), GOLD, { delay: at, life: 380 });
      });
    }
    case 'return': {
      const beat = tokens(
        m.pieces,
        (c) => held(m.actor, c),
        (c) => bank(c as Color),
      );
      return quiet(beat.length, (at, moving) => {
        playSound('return', at + 100);
        beat.play(at, moving);
      });
    }
    case 'reserve': {
      const origin = departure(m);
      const wild = tokens(
        m.gold ? ['gold'] : [],
        (c) => bank(c as Color),
        (c) => held(m.actor, c),
      );
      const { tier } = m;
      const html =
        m.card === null
          ? `<div class="deck d${(tier - 1) % 3} ${tier > 3 ? 'east' : ''}"><strong>${'I'.repeat(((tier - 1) % 3) + 1)}</strong></div>`
          : card(m.card, false, true);
      return quiet(640, (at, moving) => {
        playSound('reserve', at + 60);
        if (m.gold) playGems(['gold'], at + (moving ? 640 : 160));
        if (!moving) return;
        ring(middle(visible(origin)), GOLD, 70, { delay: at, width: 5 });
        fly(html, origin, hand(m.actor), at, { colors: ['#ffe9b8'] });
        wild.play(at + 120, true);
      });
    }
    case 'buy':
      return purchase(m, before, after);
    case 'claim': {
      const c = cardById(m.card);
      const color = m.pair ?? (c.bonus === 'wild' || c.bonus === 'none' ? 'gold' : c.bonus);
      const light = lightOf(color);
      const origin = rect(inMarket(m.card));
      const target = c.bonus === 'none' ? score(m.actor) : bonus(m.actor, color);
      return quiet(1250, (at, moving) => {
        playSound('claim', at);
        playSound('buy1', at + (moving ? 1000 : 160));
        if (!moving) return;
        const slot = middle(visible(origin));
        beam(slot, '#fff0c0', 130, { delay: at, life: 900 });
        burst(slot, {
          shape: 'star',
          colors: ['#fff0c0', light],
          count: 16,
          speed: 5,
          size: 4,
          delay: at + 260,
          gravity: -0.02,
        });
        fly(card(m.card, false, true, { pair: m.pair }), origin, target, at + 300, {
          hero: true,
          colors: ['#fff0c0', light],
        });
        splash(near(target), [light], at + 300 + HERO * 0.86, 2);
        if (c.points) points(m.actor, c.points, at + 300 + HERO);
      });
    }
    case 'fort': {
      const origin = m.from === null ? rect(seat(m.actor) + ' .forts') : rect(inMarket(m.from));
      return quiet(m.count === 3 ? 1150 : 820, (at, moving) => {
        playSound('fort', at);
        if (m.count === 3) playSound('points', at + 620);
        if (!moving) return;
        const color = seatColor(m.actor);
        const to = center(inMarket(m.card));
        comet(middle(visible(origin)), to && { x: to.x, y: to.y - 190 }, color, {
          delay: at,
          life: 200,
          size: 9,
        });
        slam(to, fort, color, at);
        if (m.count !== 3) return;
        rays(to, color, 230, { delay: at + 420, life: 1300 });
        ring(to, '#ffffff', 170, { delay: at + 520, width: 10 });
        float(to, 'Conquest ready', color, at + 460);
      });
    }
    case 'raze':
      return quiet(820, (at, moving) => {
        playSound('raze', at);
        if (!moving) return;
        const to = center(inMarket(m.card));
        const color = seatColor(m.owner);
        flash('#ffb26b', 0.18, 300, at);
        burst(to, {
          shape: 'brick',
          colors: [color, '#d9cbb0', '#9c8c6e'],
          count: 38,
          speed: 11,
          size: 5,
          gravity: 0.36,
          life: 1250,
          delay: at,
        });
        burst(to, {
          shape: 'dust',
          colors: ['#cbb897', '#8f8271'],
          count: 24,
          speed: 6,
          size: 15,
          life: 1000,
          delay: at,
        });
        ring(to, '#ffb26b', 150, { delay: at, width: 16 });
        comet(to, near(seat(m.owner)), color, { delay: at + 120, life: 620, arc: 130 });
        shake(9, at);
      });
    case 'noble': {
      const origin = rect(`.nobles [data-noble="${m.noble}"]`);
      return quiet(980, (at, moving) => {
        playSound('noble', at);
        if (!moving) return;
        const slot = middle(visible(origin)) ?? near('.nobles');
        rays(slot, GOLD, 260, { delay: at, life: 1300 });
        burst(slot, {
          shape: 'coin',
          colors: [GOLD, '#ffe9a8'],
          count: 26,
          speed: 8,
          size: 5,
          life: 1200,
          delay: at + 60,
        });
        fly(
          `<div class="travel-noble">${isMarvel() ? '⌖' : '♛'} +3</div>`,
          origin,
          score(m.actor),
          at + 180,
          { colors: [GOLD, '#fff6d6'] },
        );
        points(m.actor, 3, at + 180 + FLIGHT * 0.9);
      });
    }
    case 'post': {
      const origin = rect(`.posts [data-post="${m.post}"]`);
      return quiet(1000, (at, moving) => {
        playSound('post', at);
        if (!moving) return;
        const slot = middle(visible(origin)) ?? near('.posts');
        ring(slot, GOLD, 120, { delay: at, width: 12 });
        ring(slot, '#fff0c0', 190, { delay: at + 140, width: 7, life: 800 });
        burst(slot, {
          shape: 'dust',
          colors: ['#e8c98b', '#c49a5a'],
          count: 26,
          speed: 6,
          size: 10,
          life: 1100,
          delay: at,
        });
        burst(slot, {
          shape: 'star',
          colors: ['#ffe2a0', '#fff'],
          count: 16,
          speed: 6,
          size: 3,
          delay: at,
          gravity: 0.02,
        });
        fly(
          `<div class="travel-post">${emblem(m.post)}</div>`,
          origin,
          seat(m.actor) + ' .who',
          at + 160,
          { colors: ['#e8c98b', '#fff0c0'] },
        );
      });
    }
    case 'grow': {
      const from = cardById(m.card);
      const into = cardById(m.into);
      const hues: Record<string, string[]> = {
        sun: ['#ffd04f', '#ff9a3d', '#fff3c4'],
        tide: ['#6cc0ff', '#bff0ff', '#3f7fe0'],
        ember: ['#ff7157', '#ffb04f', '#ffe3a0'],
        blossom: ['#ff9cc4', '#ffd6e6', '#8ff0c0'],
        dusk: ['#9a8cf0', '#ffe08a', '#d9c2ff'],
      };
      return quiet(2700, (at, moving) => {
        playSound('grow', at);
        if (!moving) return;
        bloom(
          portrait(from.creature!),
          portrait(into.creature!),
          into.name!,
          `+${into.points - from.points} for ${who(after, m.actor)}`,
          hues[hueOf(into.creature!)] ?? rainbow(),
          at,
        );
        points(m.actor, into.points - from.points, at + 2250);
      });
    }
    case 'keep': {
      const origin = rect('.market .deck');
      return quiet(560, (at, moving) => {
        playSound('reserve', at);
        if (moving)
          fly('<div class="deck d1"><strong>✓</strong></div>', origin, hand(m.actor), at, {
            colors: ['#ffe9b8'],
          });
      });
    }
    case 'timeout':
      return quiet(420, (at, moving) => {
        playSound('timeout', at);
        if (moving) flash('#ff5a4f', 0.2, 500, at);
      });
    default:
      return quiet(120);
  }
}

// --- Duel --------------------------------------------------------------------------------------
// Duel moves are logged as text, so its effects come from comparing the two tables.
// A face-down reservation must never animate its identity.
function duelBeats(before: Room, after: Room, actor: number): Beat[] {
  const beats: Beat[] = [];
  const rival = 1 - actor;
  const [was, now] = [before.players[actor], after.players[actor]];
  const [theirs, left] = [before.players[rival], after.players[rival]];
  const tile = (i: number) => `[data-duel-tile="${i}"]`;
  const jewel = (id: number) => `[data-duel-jewel="${id}"]`;
  const gone = before.board!.flatMap((c, i) =>
    c && !after.board![i] ? [{ c: c as Token, i, origin: rect(tile(i)) }] : [],
  );
  const dealt = after.board!.flatMap((c, i) => (c && !before.board![i] ? [i] : []));
  const scrolls = now.privileges! - was.privileges!;
  const theirScrolls = left.privileges! - theirs.privileges!;

  if (gone.length)
    beats.push({
      length: 560 + gone.length * 90,
      play(at, moving) {
        playSound('take', at);
        playGems(
          gone.map(({ c }) => c),
          at + (moving ? FLIGHT * 0.74 : 90),
          90,
        );
        if (!moving) return;
        gone.forEach(({ c, origin }, i) => {
          const delay = at + i * 90;
          const light = lightOf(c);
          const start = middle(visible(origin));
          burst(start, {
            shape: 'shard',
            colors: [light, '#fff'],
            count: 9,
            speed: 4.5,
            size: 5,
            life: 700,
            delay,
          });
          ring(start, light, 46, { delay, width: 6, life: 420 });
          const next = gone[i + 1] && middle(visible(gone[i + 1].origin));
          if (next) bolt(start, next, light, at);
          fly(tokenHtml(c), origin, held(actor, c), delay, { colors: [light] });
          splash(near(held(actor, c)), [light], delay + FLIGHT * 0.78);
        });
      },
    });

  const stolen = [...new Set([...Object.keys(left.tokens)])].filter(
    (c) => (theirs.tokens[c as Color] ?? 0) > (left.tokens[c as Color] ?? 0),
  ) as Token[];
  if (stolen.length)
    beats.push({
      length: 720,
      play(at, moving) {
        playSound('steal', at);
        playGems(stolen, at + (moving ? 560 : 200));
        if (!moving) return;
        const from = near(seat(rival)),
          to = near(seat(actor));
        for (let i = 0; i < 3; i++) bolt(from, to, '#c99bff', at + i * 110);
        burst(from, {
          shape: 'feather',
          colors: ['#26325c', '#6c82d8', '#fff'],
          count: 18,
          speed: 7,
          size: 9,
          life: 1400,
          delay: at,
        });
        stolen.forEach((c) =>
          fly(
            tokenHtml(c),
            document.querySelector(seat(rival))?.getBoundingClientRect(),
            held(actor, c),
            at + 120,
            { colors: [lightOf(c), '#fff'] },
          ),
        );
        shake(4, at);
      },
    });

  // Glass breaks as it is spent.
  const broken = (was.tokens.glass ?? 0) - (now.tokens.glass ?? 0);
  if (broken > 0)
    beats.push({
      length: 380,
      play(at, moving) {
        playSound('shatter', at);
        if (!moving) return;
        const from = near(held(actor, 'glass'));
        burst(from, {
          shape: 'shard',
          colors: ['#c08bff', '#ecd9ff', '#8d4fe0'],
          count: 22 + broken * 12,
          speed: 10,
          size: 7,
          life: 1100,
          gravity: 0.24,
          delay: at,
        });
        ring(from, '#c08bff', 110, { delay: at, width: 10 });
        flash('#c08bff', 0.18, 260, at);
      },
    });

  for (const id of now.cards.slice(was.cards.length)) {
    const c = duel.cards[id];
    const color = now.pairs?.[id] ?? (c.bonus === 'wild' || c.bonus === 'none' ? 'gold' : c.bonus);
    const light = lightOf(color);
    const el = document.querySelector<HTMLElement>(jewel(id));
    const origin = el?.getBoundingClientRect() ?? rect(hand(actor));
    const html = el
      ? el.outerHTML
          .replace('can-buy', '')
          .replace('<button', '<div')
          .replace('</button>', '</div>')
      : '';
    const target = c.bonus === 'none' ? score(actor) : bonus(actor, color);
    beats.push({
      length: HERO + 160,
      play(at, moving) {
        const impact = at + (moving ? 100 + HERO * 0.86 : 120);
        playSound('reserve', at);
        playSound(`buy${c.tier as 1 | 2 | 3}`, impact - 240);
        if (c.points) playSound('points', impact + 130);
        if (!moving) return;
        const slot = middle(visible(origin));
        rays(slot, light, 110 + c.tier * 50, { delay: at, life: 1000 });
        burst(slot, {
          shape: 'shard',
          colors: [light, '#fff', GOLD],
          count: 10 + c.tier * 8,
          speed: 5 + c.tier,
          size: 6,
          delay: at + 100,
        });
        if (html) fly(html, origin, target, at + 100, { hero: true, colors: [light, '#fff6d6'] });
        splash(near(target), [light], impact, 1 + c.tier * 0.5);
        if (c.crowns) {
          const crown = near(`${seat(actor)} .crowns`);
          burst(crown, {
            shape: 'coin',
            colors: [GOLD, '#fff0b8'],
            count: 10 * c.crowns,
            speed: 6,
            size: 4,
            life: 1100,
            delay: impact + 80,
          });
          float(crown, '♛'.repeat(c.crowns), GOLD, impact + 80);
        }
        if (c.tier === 3) {
          flash(light, 0.16, 360, impact);
          shake(7, impact);
        }
        if (c.points) points(actor, c.points, impact + 130);
      },
    });
  }

  for (const id of (now.forgers ?? []).slice(was.forgers?.length ?? 0)) {
    const el = document.querySelector<HTMLElement>(`[data-forger="${id}"]`);
    const origin = el?.getBoundingClientRect() ?? rect('[data-guild-deck]');
    beats.push({
      length: 1150,
      play(at, moving) {
        playSound('hire', at);
        if (id === 14) playSound('points', at + 820);
        if (!moving) return;
        const slot = middle(visible(origin)) ?? near('.duel-guild');
        swirl(slot, ['#c08bff', '#7d4bb0', '#ecd9ff'], {
          count: 54,
          radius: 170,
          shape: 'feather',
          delay: at,
          life: 900,
          size: 8,
        });
        burst(slot, {
          shape: 'dust',
          colors: ['#7d4bb0', '#4b2f73'],
          count: 24,
          speed: 4,
          size: 20,
          life: 1200,
          delay: at,
        });
        banner(forgery.forgers[id].name, `joins ${who(after, actor)}`, '#d9b3ff', at + 260, 1500);
        fly(`<div class="travel-post">${icon('guild')}</div>`, origin, seat(actor), at + 420, {
          colors: ['#c08bff', '#ecd9ff'],
        });
      },
    });
  }

  for (const id of (now.royals ?? []).slice(was.royals?.length ?? 0)) {
    const origin = rect(`[data-duel-royal="${id}"]`);
    const worth = (after.forgers ? forgery.royals : duel.royals)[id].points;
    beats.push({
      length: 1250,
      play(at, moving) {
        playSound('royal', at);
        if (!moving) return;
        const slot = middle(visible(origin)) ?? near('.duel-court');
        rays(slot, GOLD, 300, { delay: at, life: 1500, count: 18 });
        burst(slot, {
          shape: 'coin',
          colors: [GOLD, '#fff0b8'],
          count: 30,
          speed: 9,
          size: 5,
          life: 1300,
          delay: at + 80,
        });
        burst(slot, {
          shape: 'ribbon',
          colors: ['#c0395a', GOLD, '#fff'],
          count: 18,
          speed: 8,
          size: 6,
          life: 1500,
          delay: at + 80,
        });
        fly(
          `<div class="travel-noble">${icon('crown')} +${worth}</div>`,
          origin,
          score(actor),
          at + 260,
          { colors: [GOLD, '#fff6d6'] },
        );
        if (worth) points(actor, worth, at + 260 + FLIGHT * 0.9);
      },
    });
  }

  if (now.reserved.length > was.reserved.length) {
    const taken = before.market
      .flat()
      .find((id) => id !== null && !after.market.flat().includes(id) && !now.cards.includes(id));
    const el =
      taken === undefined || taken === null
        ? undefined
        : document.querySelector<HTMLElement>(jewel(taken));
    const tier = before.decks.findIndex((n, i) => n > after.decks[i]) + 1 || 1;
    const origin = el?.getBoundingClientRect() ?? rect(`[data-duel-deck="${tier}"]`);
    const html = el
      ? el.outerHTML
          .replace('can-buy', '')
          .replace('<button', '<div')
          .replace('</button>', '</div>')
      : `<div class="deck d${tier - 1}"><strong>${'I'.repeat(tier)}</strong></div>`;
    beats.push({
      length: 560,
      play(at, moving) {
        playSound('reserve', at);
        if (moving) fly(html, origin, hand(actor), at, { colors: ['#ffe9b8'] });
      },
    });
  }

  // Tokens that came from the bag rather than the board.
  const drawn = Object.keys(now.tokens).flatMap((c) => {
    const n =
      (now.tokens[c as Color] ?? 0) -
      (was.tokens[c as Color] ?? 0) -
      gone.filter((g) => g.c === c).length;
    return n > 0 && !stolen.includes(c as Token) ? Array<Token>(n).fill(c as Token) : [];
  });
  if (drawn.length && !gone.length)
    beats.push({
      length: 700,
      play(at, moving) {
        playCascade(drawn.length + 3, at);
        playGems(drawn, at + 420);
        if (!moving) return;
        drawn.forEach((c, i) =>
          fly(tokenHtml(c), rect('#duel-options'), held(actor, c), at + i * 140, {
            colors: [lightOf(c)],
          }),
        );
      },
    });

  if (dealt.length)
    beats.push({
      length: 300 + dealt.length * 55,
      play(at, moving) {
        playCascade(dealt.length, at);
        if (!moving) return;
        // Ripple outward from the middle space, where the bag is emptied first.
        const order = [...dealt].sort((a, b) => spread(a) - spread(b));
        order.forEach((i, n) => {
          highlight(
            document.querySelector<HTMLElement>(tile(i) + ' .jewel'),
            'tile-drop',
            at + n * 50,
          );
          burst(center(tile(i)), {
            colors: [lightOf(after.board![i]!)],
            count: 4,
            speed: 3,
            size: 3,
            life: 480,
            delay: at + n * 50 + 260,
          });
        });
      },
    });

  for (const [who, n] of [
    [actor, scrolls],
    [rival, theirScrolls],
  ] as const)
    if (n > 0)
      beats.push({
        length: 420,
        play(at, moving) {
          playSound('privilege', at);
          if (!moving) return;
          const to = near(`${seat(who)} .scrolls`);
          swirl(to, ['#fff0c0', '#e8c98b'], {
            count: 22,
            radius: 80,
            shape: 'feather',
            delay: at,
            life: 700,
          });
          float(to, '+' + n, '#ffe9b8', at + 160);
        },
      });

  if (after.extra && !before.extra)
    beats.push({
      length: 900,
      play(at, moving) {
        playSound('extra', at);
        if (!moving) return;
        const to = near(seat(actor));
        swirl(to, ['#8fe9ff', '#ffffff', GOLD], {
          count: 60,
          radius: 170,
          shape: 'spark',
          delay: at,
          life: 800,
        });
        for (let i = 0; i < 3; i++)
          ring(to, i % 2 ? '#fff' : '#8fe9ff', 90 + i * 55, { delay: at + 440 + i * 90, width: 9 });
        float(to, 'Another turn', '#aef1ff', at + 420);
      },
    });
  return beats;
}
const spread = (i: number) => Math.hypot(Math.floor(i / 5) - 2, (i % 5) - 2);

// --- The whole scene -----------------------------------------------------------------------------
// Cards that replace the ones just taken wait until their place on the table is clear.
function deal(before: Room, after: Room, starts: Map<number, number>) {
  after.market.forEach((row, i) =>
    row.forEach((id, j) => {
      const old = before.market?.[i]?.[j] ?? null;
      if (id === null || id === old) return;
      const el = document.querySelector<HTMLElement>(
        `.market [data-card="${id}"], [data-duel-jewel="${id}"]`,
      );
      highlight(el, 'move-deal', (starts.get(old ?? -1) ?? 0) + 290);
    }),
  );
}
function opening(): Scene {
  const play = () => {
    playSound('deal');
    playSound('deal', 170);
    playSound('deal', 340);
    playCascade(6, 420);
    if (!motionEnabled()) return;
    const cards = document.querySelectorAll<HTMLElement>(
      '.market .card, .duel-jewel, .duel-guild .forger',
    );
    cards.forEach((el, i) => highlight(el, 'move-deal', 90 + i * 42));
    document
      .querySelectorAll<HTMLElement>('.noble, .city, .post, .duel-royal')
      .forEach((el, i) => highlight(el, 'move-rise', 420 + i * 55));
    document
      .querySelectorAll<HTMLElement>('.coin, .duel-grid .jewel')
      .forEach((el, i) => highlight(el, 'tile-drop', 300 + i * 34));
    flash('#ffe9b8', 0.18, 700);
  };
  return { length: 0, play };
}

interface Scene {
  length: number; // how long to keep dialogs out of the way
  play(): void;
}
// Capture old positions before the board is re-rendered. Never replay a backlog on reconnect.
export function prepareEffects(before: Room | undefined, after: Room): Scene | undefined {
  if (!before || after.phase === 'lobby' || document.hidden) return;
  // The table may have moved on to a different game while this device was asleep.
  if (before.phase !== 'lobby' && before.variant !== after.variant) return;
  if (before.phase === 'lobby') return opening();
  const moves = after.log.filter(
    (m): m is Move => typeof m !== 'string' && m.version > before.version,
  );
  const ended = after.phase === 'over' && before.phase !== 'over';
  if (!moves.length && !ended) return;
  // On reconnect play only the last turn instead of replaying the whole backlog.
  let start = 0;
  if (moves.length > 3) {
    start = moves.length - 1;
    while (start > 0 && moves[start - 1].actor === moves[start].actor) start--;
  }
  const recent = moves.slice(start);
  const last = recent[recent.length - 1];
  const beats = after.board
    ? last
      ? duelBeats(before, after, last.actor)
      : []
    : recent.map((m) => beatOf(m, before, after));
  const length = motionEnabled() ? beats.reduce((n, beat) => n + beat.length, 0) : 0;
  const play = () => {
    const moving = motionEnabled();
    const starts = new Map<number, number>();
    let at = 0;
    beats.forEach((beat, i) => {
      const m = recent[i];
      if (!after.board && m && 'card' in m && m.card !== null) starts.set(m.card, at);
      beat.play(at, moving);
      at += moving ? beat.length : Math.min(beat.length, 420);
    });
    if (moving) {
      highlight(document.querySelector<HTMLElement>('.latest'), 'move-summary', 0);
      if (last) pulse(seat(last.actor), 200);
      deal(before, after, starts);
      if (after.turn === after.me && before.turn !== after.turn && !ended)
        document
          .querySelectorAll(`.turn, ${seat(after.me)}`)
          .forEach((el) => el.classList.add('turn-sweep'));
    }
    if (ended) finale(after, at + 150, moving);
    else if (after.final && !before.final) {
      playSound('final', at + 100);
      if (moving) {
        banner('Final round', 'Everyone finishes with equal turns', '#ffb35c', at + 100, 2100);
        flash('#ffb35c', 0.16, 900, at + 100);
      }
    }
  };
  return { length, play };
}
function finale(r: Room, at: number, moving: boolean) {
  const won = r.winners.includes(r.me);
  playSound(won ? 'victory' : 'finish', at);
  if (!moving) return;
  const colors = rainbow();
  if (!won) {
    rain(isWilds() ? 'petal' : 'ribbon', [...colors, GOLD], 46, 1500, 6);
    return;
  }
  flash('#ffe9b8', 0.34, 700, at);
  rays(
    { x: innerWidth / 2, y: innerHeight * 0.3 },
    GOLD,
    Math.max(innerWidth, innerHeight) * 0.45,
    { delay: at, life: 2400, count: 20 },
  );
  window.setTimeout(() => {
    fireworks(innerWidth < 700 ? 8 : 13, [...colors, GOLD]);
    rain('ribbon', [...colors, GOLD], innerWidth < 700 ? 90 : 170, 2800, 7);
    rain('coin', [GOLD, '#ffe9a8'], 36, 2400, 5);
  }, at);
}
