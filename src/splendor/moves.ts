import { cardById, nobleById, postById } from './data';
import { escape, toneName, isMarvel, isWilds } from './art';
import type { Color, Move, Room } from './types';

const colorNames: Record<Color, string> = {
  diamond: 'white',
  sapphire: 'blue',
  emerald: 'green',
  ruby: 'red',
  onyx: 'black',
  gold: 'gold',
};
const wildsColors: Record<Color, string> = {
  diamond: 'pink',
  sapphire: 'blue',
  emerald: 'yellow',
  ruby: 'red',
  onyx: 'indigo',
  gold: 'moon',
};
export const usingGems = () => localStorage.getItem('splendor.names') === 'gems';

function label(c: Color | 'pearl' | 'glass') {
  if (c === 'pearl' || c === 'glass') return `<span class="move-piece ${c}">${c}</span>`;
  return `<span class="move-piece ${c}">${isMarvel() ? toneName(c) : isWilds() ? (usingGems() ? toneName(c) : wildsColors[c]) : usingGems() ? c : colorNames[c]}</span>`;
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
  const color = cardById(id).bonus as Color;
  const article = !hand && usingGems() && (color === 'emerald' || color === 'onyx') ? 'an ' : 'a ';
  return article + (hand ? 'reserved ' : '') + label(color) + ' card';
}

const deckName = (tier: number) =>
  (tier > 3 ? 'an Orient' : 'a') + ' level ' + 'I'.repeat(((tier - 1) % 3) + 1) + ' card';
const copied = (pair?: Color) => (pair ? ' as ' + label(pair) : '');
function describe(m: Move, detailed: boolean, players: Room['players']): string {
  switch (m.action) {
    case 'duel':
      // The server always counts both rewards. Leave out the ones that are zero.
      return escape(m.text)
        .replace(/ · \+0 (prestige|crowns)/g, '')
        .replace('+1 crowns', '+1 crown')
        .replace(/\b(diamond|sapphire|emerald|ruby|onyx|gold|pearl|glass)\b/g, (c) =>
          label(c as Color | 'pearl' | 'glass'),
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
        (m.card === null
          ? deckName(m.tier).replace(/^(an?) /, 'a face-down ')
          : cardLabel(m.card)) +
        (m.gold ? ' and took ' + label('gold') : '')
      );
    case 'buy': {
      const c = cardById(m.card);
      const payment = m.pieces.length ? ' for ' + pieces(m.pieces) : ' for free';
      return (
        (m.conquest ? '<strong>conquered</strong> ' : isWilds() ? 'befriended ' : 'bought ') +
        cardLabel(m.card, m.hand) +
        copied(m.pair) +
        (detailed ? payment : '') +
        (m.spent
          ? ` by giving up ${m.spent.length} ${m.spent.length === 1 ? 'card' : 'cards'}`
          : '') +
        (c.points ? ' (+' + c.points + ')' : '') +
        (m.time ? ' · gained Time' : '') +
        (m.assemble ? ' · claimed Assemble (+3)' : '')
      );
    }
    case 'gift':
      return 'took ' + pieces(m.pieces) + ' from a trading post';
    case 'claim':
      return (
        'claimed ' +
        cardLabel(m.card) +
        copied(m.pair) +
        ' for free' +
        (cardById(m.card).points ? ' (+' + cardById(m.card).points + ')' : '')
      );
    case 'fort':
      return m.count === 3
        ? 'completed three strongholds on ' + cardLabel(m.card)
        : (m.from === null ? 'built a stronghold on ' : 'moved a stronghold to ') +
            cardLabel(m.card);
    case 'raze':
      return `removed ${escape(players[m.owner].name)}’s stronghold from ` + cardLabel(m.card);
    case 'grow':
      return `helped ${cardById(m.card).name} grow into <strong>${cardById(m.into).name}</strong> (+${cardById(m.into).points - cardById(m.card).points})`;
    case 'post':
      return 'opened a trading post in <strong>' + postById(m.post).name + '</strong>';
    case 'keep':
      return 'kept one of two cards';
    case 'pass':
      return 'passed';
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
        `<li>${typeof m === 'string' ? legacy(m, r) : '<b>' + escape(r.players[m.actor].name) + '</b> ' + describe(m, true, r.players) + '.'}</li>`,
    )
    .join('');
}

export function latest(r: Room) {
  const last = r.log[r.log.length - 1];
  if (!last) return '';
  if (typeof last === 'string') return legacy(last, r);
  const actions = [describe(last, false, r.players)];
  // Include the main action even when a token return or noble visit finished the turn.
  for (let i = r.log.length - 2; i >= 0; --i) {
    const m = r.log[i];
    if (typeof m === 'string' || m.actor !== last.actor) break;
    // Duel turns can chain many small steps, so keep to the last few.
    if (last.action === 'duel' && actions.length === 3) break;
    actions.unshift(describe(m, false, r.players));
  }
  return `<b>${escape(r.players[last.actor].name)}</b> ${actions.join(' · ')}`;
}
