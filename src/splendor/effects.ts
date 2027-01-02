import { cardById } from './data';
import { card, gem } from './art';
import { playSound } from './sound';
import type { Color, Move, Room } from './types';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
export function motionEnabled() {
  const setting = localStorage.getItem('splendor.motion');
  return setting === 'on' || (setting !== 'off' && !reduced.matches);
}
const rect = (selector: string) => document.querySelector(selector)?.getBoundingClientRect();
const seat = (m: Move) => `[data-seat="${m.actor}"]`;
const token = (m: Move, c: Color) => seat(m) + ` [data-token="${c}"]`;
const bank = (c: Color) => `[data-take="${c}"] .coin`;
function visible(box?: DOMRect) {
  return box && box.bottom > 0 && box.top < innerHeight ? box : undefined;
}

function highlight(el: HTMLElement | null | undefined, name: string, delay: number) {
  if (!el) return;
  el.style.animationDelay = delay + 'ms';
  el.classList.add(name);
}

function pulse(selector: string, delay: number) {
  highlight(document.querySelector<HTMLElement>(selector), 'move-pulse', delay);
}

// Animate disposable copies. The actual controls already reflect the confirmed state.
function fly(html: string, origin: DOMRect | undefined, destination: string, delay: number) {
  const start = visible(origin) ?? visible(rect('.latest'));
  const end = visible(rect(destination)) ?? visible(rect('.latest'));
  if (!start || !end) return;
  const part = document.createElement('div');
  part.className = 'flying';
  part.setAttribute('aria-hidden', 'true');
  part.innerHTML = html;
  const x = start.x + start.width / 2,
    y = start.y + start.height / 2;
  const dx = end.x + end.width / 2 - x,
    dy = end.y + end.height / 2 - y;
  part.style.left = x + 'px';
  part.style.top = y + 'px';
  part.style.setProperty('--mid-x', dx * 0.48 + 'px');
  part.style.setProperty('--mid-y', dy * 0.48 - Math.min(54, y * 0.35) + 'px');
  part.style.setProperty('--end-x', dx + 'px');
  part.style.setProperty('--end-y', dy + 'px');
  part.style.animationDelay = delay + 'ms';
  // Some embedded browsers suppress animation events when a tab is backgrounded.
  const fallback = window.setTimeout(() => part.remove(), delay + 1100);
  const remove = () => {
    clearTimeout(fallback);
    part.remove();
  };
  part.addEventListener('animationend', remove);
  part.addEventListener('animationcancel', remove);
  document.body.append(part);
  pulse(destination, delay + 470);
}

function planMove(m: Move, delay: number) {
  const play: Array<() => void> = [];
  const fromSeat = m.action === 'return' || m.action === 'buy';
  const pieces: Color[] =
    'pieces' in m ? m.pieces : m.action === 'reserve' && m.gold ? ['gold'] : [];
  [...new Set(pieces)].forEach((c, i) => {
    const n = pieces.filter((x) => x === c).length;
    const origin = rect(fromSeat ? token(m, c) : bank(c));
    const html = `<div class="travel-token ${c}">${gem(c)}${n > 1 ? '<b>×' + n + '</b>' : ''}</div>`;
    play.push(() => fly(html, origin, fromSeat ? bank(c) : token(m, c), delay + i * 82));
  });
  if (m.action === 'noble') {
    const origin = rect(`.nobles [data-noble="${m.noble}"]`);
    play.push(() =>
      fly('<div class="travel-noble">♛ +3</div>', origin, seat(m) + ' .who b', delay),
    );
  } else if (m.action === 'reserve' || m.action === 'buy') {
    const tier = m.action === 'reserve' ? m.tier : cardById(m.card).tier;
    const hand = m.action === 'buy' && m.hand;
    const source =
      m.card === null
        ? `[data-tier="${tier}"]`
        : hand
          ? seat(m) + ' .hand'
          : `.market [data-card="${m.card}"]`;
    const origin = rect(source);
    const target = m.action === 'reserve' ? '.hand' : `[data-bonus="${cardById(m.card).bonus}"]`;
    const html =
      m.card === null
        ? `<div class="deck d${tier - 1}"><strong>${'I'.repeat(tier)}</strong></div>`
        : card(m.card, false, true);
    const oldCard = document.querySelector(source);
    const slot = oldCard?.closest('.tier');
    const index = slot && oldCard ? Array.from(slot.children).indexOf(oldCard) : 0;
    play.push(() => {
      fly(html, origin, seat(m) + ' ' + target, delay + (m.action === 'buy' ? 180 : 0));
      if (index > 0) {
        const row = document.querySelector(`[data-tier="${tier}"]`)?.parentElement;
        highlight(
          row?.querySelector<HTMLElement>(`.card:nth-child(${index + 1})`),
          'move-deal',
          delay + 290,
        );
      }
      if (m.action === 'buy' && cardById(m.card).points) pulse(seat(m) + ' .who b', delay + 600);
    });
  }
  return () => {
    playSound(m.action, delay + 100);
    if (!motionEnabled()) return;
    pulse(seat(m), delay + 200);
    for (const effect of play) effect();
  };
}

// Capture old positions before the board is re-rendered. Never replay a backlog on reconnect.
export function prepareEffects(before: Room | undefined, after: Room) {
  if (!before || after.phase === 'lobby' || document.hidden) return;
  if (before.phase === 'lobby') return () => playSound('deal');
  const moves = after.log.filter(
    (m): m is Move => typeof m !== 'string' && m.version > before.version,
  );
  if (!moves.length) return;
  if (after.board) return duelEffects(before, after, moves[moves.length - 1]);
  // On reconnect play only the last turn instead of replaying the whole backlog.
  let start = 0;
  if (moves.length > 3) {
    start = moves.length - 1;
    while (start > 0 && moves[start - 1].actor === moves[start].actor) start--;
  }
  const recent = moves.slice(start);
  const effects = recent.map((m, i) => planMove(m, i * 510));
  return () => {
    if (motionEnabled())
      highlight(document.querySelector<HTMLElement>('.latest'), 'move-summary', 0);
    for (const run of effects) run();
  };
}

// Capture only visible pieces. A face-down reservation must never animate its identity.
function duelEffects(before: Room, after: Room, m: Move) {
  const departing: { origin: DOMRect | undefined; html: string }[] = [];
  const arrivals: string[] = [];
  const tile = (i: number) => `[data-duel-tile="${i}"]`;
  const jewel = (i: number) => `[data-duel-jewel="${i}"]`;
  before.board?.forEach((c, i) => {
    if (c && !after.board?.[i])
      departing.push({
        origin: rect(tile(i)),
        html: `<div class="travel-token ${c}">${c === 'pearl' ? '◉' : gem(c)}</div>`,
      });
    if (!c && after.board?.[i]) arrivals.push(tile(i));
  });
  let cardChanged = false;
  before.market.forEach((row, i) =>
    row.forEach((id, j) => {
      const next = after.market[i][j];
      if (id === null || id === next) return;
      cardChanged = true;
      const el = document.querySelector(jewel(id));
      if (el) departing.push({ origin: el.getBoundingClientRect(), html: el.outerHTML });
      if (next !== null) arrivals.push(jewel(next));
    }),
  );
  return () => {
    playSound(cardChanged ? 'buy' : arrivals.length ? 'deal' : departing.length ? 'take' : 'noble');
    if (!motionEnabled()) return;
    highlight(document.querySelector<HTMLElement>('.latest'), 'move-summary', 0);
    pulse(seat(m), 230);
    departing.forEach(({ html, origin }, i) => fly(html, origin, seat(m), 80 * i));
    arrivals.forEach((s, i) =>
      highlight(document.querySelector<HTMLElement>(s), 'move-deal', 45 * i),
    );
  };
}
