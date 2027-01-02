import { cardById, nobleById } from './data';
import { escape, toneName, isMarvel } from './art';
import type { Color, Move, Room } from './types';

const colorNames: Record<Color, string> = {
  diamond: 'white',
  sapphire: 'blue',
  emerald: 'green',
  ruby: 'red',
  onyx: 'black',
  gold: 'gold',
};
export const usingGems = () => localStorage.getItem('splendor.names') === 'gems';

function label(c: Color) {
  return `<span class="move-piece ${c}">${isMarvel() ? toneName(c) : usingGems() ? c : colorNames[c]}</span>`;
}

function pieces(list: Color[]) {
  return [...new Set(list)]
    .map((c) => {
      const n = list.filter((item) => item === c).length;
      return (n > 1 ? n + '× ' : '') + label(c);
    })
    .join(', ');
}

function cardLabel(id: number, hand = false) {
  if (cardById(id).name) return escape(cardById(id).name!);
  const color = cardById(id).bonus;
  const article = !hand && usingGems() && (color === 'emerald' || color === 'onyx') ? 'an ' : 'a ';
  return article + (hand ? 'reserved ' : '') + label(color) + ' card';
}

function describe(m: Move, detailed: boolean) {
  switch (m.action) {
    case 'duel':
      return escape(m.text).replace(/\b(diamond|sapphire|emerald|ruby|onyx|gold)\b/g, (c) =>
        label(c as Color),
      );
    case 'timeout':
      return 'ran out of time';
    case 'take':
      return 'took ' + pieces(m.pieces);
    case 'return':
      return 'returned ' + pieces(m.pieces);
    case 'reserve':
      return (
        'reserved ' +
        (m.card === null ? 'a face-down level ' + m.tier + ' card' : cardLabel(m.card)) +
        (m.gold ? ' and took ' + label('gold') : '')
      );
    case 'buy': {
      const c = cardById(m.card);
      const payment = m.pieces.length ? ' for ' + pieces(m.pieces) : ' for free';
      return (
        'bought ' +
        cardLabel(m.card, m.hand) +
        (detailed ? payment : '') +
        (c.points ? ' (+' + c.points + ')' : '') +
        (m.time ? ' · gained Time' : '') +
        (m.assemble ? ' · claimed Assemble (+3)' : '')
      );
    }
    case 'noble':
      return (isMarvel() ? 'claimed ' : 'welcomed ') + escape(nobleById(m.noble).name) + ' (+3)';
  }
}

// Rooms already in progress may start with text entries from the previous build.
function legacy(entry: string, room: Room) {
  const name =
    room.players
      .map((p) => p.name)
      .sort((a, b) => b.length - a.length)
      .find((n) => entry.startsWith(n + ' ')) ?? '';
  const body = entry.slice(name.length);
  return (
    escape(name) +
    escape(
      usingGems()
        ? body
        : body.replace(/\b(diamond|sapphire|emerald|ruby|onyx)\b/g, (c) => colorNames[c as Color]),
    )
  );
}

export function history(r: Room) {
  return r.log
    .slice()
    .reverse()
    .map(
      (m) =>
        `<li>${typeof m === 'string' ? legacy(m, r) : '<b>' + escape(r.players[m.actor].name) + '</b> ' + describe(m, true) + '.'}</li>`,
    )
    .join('');
}

export function latest(r: Room) {
  const last = r.log[r.log.length - 1];
  if (!last) return '';
  if (typeof last === 'string') return legacy(last, r);
  const actions = [describe(last, false)];
  // Include the main action even when a token return or noble visit finished the turn.
  for (let i = r.log.length - 2; i >= 0; --i) {
    const m = r.log[i];
    if (typeof m === 'string' || m.actor !== last.actor || last.action === 'duel') break;
    actions.unshift(describe(m, false));
  }
  return `<b>${escape(r.players[last.actor].name)}</b> ${actions.join(' · ')}`;
}
