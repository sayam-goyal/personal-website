import { escape, gem } from './art';
import { seatClock } from './clocks';
import { duel, type DuelCard, type DuelEffect } from './duelData';
import { playSound } from './sound';
import { gems, type GemColor, type Room } from './types';
import './duel.css';

const prices = [...gems, 'pearl'] as const;
const tokens = [...prices, 'gold'] as const;
type Token = (typeof tokens)[number];
const names = {
  diamond: 'white',
  sapphire: 'blue',
  emerald: 'green',
  ruby: 'red',
  onyx: 'black',
  pearl: 'pearl',
  gold: 'gold',
};
const icons = { extra: '↻', match: '⊕', steal: '⇆', privilege: '§', '': '' };
const powers = {
  extra: 'Take another turn.',
  match: 'Take a matching token from the board if available.',
  steal: 'Take one non-gold token from your opponent if possible.',
  privilege: 'Gain a privilege, taking one from your opponent if needed.',
  '': '',
};
const symbol = (e: DuelEffect) => (e ? `<span title="${powers[e]}">${icons[e]}</span>` : '');
function stone(c: Token) {
  return c === 'pearl'
    ? `<svg class="jewel pearl" role="img" aria-label="pearl" viewBox="0 0 40 40"><path fill="#ae7593" d="M3 21a17 17 0 1 0 34 0a17 17 0 1 0-34 0"/><circle cx="19" cy="19" r="15" fill="#ffbdd5"/><circle cx="17" cy="16" r="11" fill="#ffe6ed"/><ellipse cx="14" cy="12" rx="5" ry="3" fill="#fff"/></svg>`
    : gem(c);
}
function count(list: Token[], c: Token) {
  return list.filter((x) => x === c).length;
}
const chip = (c: Token, n: number) =>
  `<span class="chip ${c}" title="${n} ${names[c]}" aria-label="${n} ${names[c]}">${n}</span>`;
const chips = (list: Token[]) =>
  tokens
    .filter((c) => list.includes(c))
    .map((c) => chip(c, count(list, c)))
    .join('');

// Each jewel is drawn as an enamel pendant with a tier-specific setting.
function pendant(card: DuelCard) {
  return `<svg class="duel-filigree" aria-hidden="true" viewBox="0 0 100 78" fill="none" stroke="currentColor">
    <path d="M-3 3Q50 85 103 3M-3-3Q50 76 103-3" stroke-dasharray="3 1"/>
    <g transform="translate(50 44) rotate(${card.id % 2 ? 0 : 22.5})">
    ${Array.from({ length: card.tier * 4 }, (_, i) => `<path transform="rotate(${(360 * i) / (card.tier * 4)})" d="M0 0Q-10-8 0-20Q10-8 0 0Z" fill="currentColor" fill-opacity=".24"/>`).join('')}
    <circle r="7" fill="var(--tone)" stroke-width="2"/></g></svg>`;
}

function line(candidate: number[]) {
  const sorted = [...candidate].sort((a, b) => a - b);
  const dx = (sorted[1] % 5) - (sorted[0] % 5),
    dy = Math.floor(sorted[1] / 5) - Math.floor(sorted[0] / 5);
  return (
    sorted.length <= 1 ||
    (sorted.length <= 3 &&
      Math.max(Math.abs(dx), Math.abs(dy)) === 1 &&
      (sorted.length === 2 ||
        (sorted[2] - sorted[1] === sorted[1] - sorted[0] &&
          (sorted[2] % 5) - (sorted[1] % 5) === dx)))
  );
}

let bind = () => {};
export function bindDuel() {
  bind();
}

export function duelBoard(
  r: Room,
  send: (action: string, data?: Record<string, unknown>) => void,
  show: (title: string, body: string) => void,
) {
  const board = r.board!,
    me = r.players[r.me],
    other = r.players[1 - r.me];
  const active = r.turn === r.me && r.phase !== 'over',
    play = active && r.phase === 'play';
  const options = gems.filter((c) => me.bonuses[c] > 0);
  const canReserve = board.includes('gold') && me.reserved.length < 3;
  const canSpend = play && !r.replenished && !!me.privileges;
  let selected: number[] = [],
    gold = -1;
  const dialog = document.querySelector('dialog')!;
  const disabled = (v: boolean) => (v ? 'disabled' : '');
  function buttons(html: string, actions: Record<string, () => void>) {
    for (const el of document.querySelectorAll<HTMLButtonElement>(html)) {
      el.onclick = () => actions[el.dataset.duel!]();
    }
  }
  const btn = (key: string, text: string, off = false, cls = 'primary') =>
    `<button data-duel="${key}" class="${cls}" ${disabled(off)}>${text}</button>`;
  function modal(title: string, html: string, actions: Record<string, () => void>) {
    show(title, html);
    buttons('dialog [data-duel]', actions);
  }
  function payment(card: DuelCard) {
    return prices.flatMap((c) =>
      Array.from(
        { length: Math.max(0, card.cost[c] - (c === 'pearl' ? 0 : me.bonuses[c])) },
        (_, i): Token => (i < (me.tokens[c] ?? 0) ? c : 'gold'),
      ),
    );
  }
  function jewel(id: number, preview = false, pair?: GemColor) {
    const card = duel.cards[id],
      { bonus, quantity, points, crowns, effect, cost } = card;
    const color = pair || bonus;
    const tag = preview ? 'div' : 'button';
    const affordable =
      !preview &&
      count(payment(card), 'gold') <= me.tokens.gold &&
      (bonus !== 'wild' || options.length);
    return `<${tag} class="duel-jewel ${color} ${affordable ? 'can-buy' : ''}" ${preview ? '' : 'data-duel-jewel="' + id + '"'} title="${powers[effect]}">
    ${pendant(card)}
    <span class="duel-head"><b>${points || ''}</b><span>${'♛'.repeat(crowns)}</span>
    ${color === 'wild' ? '<i title="Copy a bonus">✦</i>' : color !== 'none' ? stone(color).repeat(quantity) : ''}</span>
    <span class="duel-power">${symbol(effect)}</span>
    <span class="duel-price">${prices
      .filter((c) => cost[c])
      .map((c) => chip(c, cost[c]))
      .join('')}</span>
   </${tag}>`;
  }
  function royal(id: number) {
    const royal = duel.royals[id];
    return `<button class="duel-royal" data-duel-royal="${id}" title="${powers[royal.effect]}">♛ <b>${royal.points}</b> ${symbol(royal.effect)}</button>`;
  }
  function seat(i: number) {
    const p = r.players[i],
      own = i === r.me;
    return `<section class="player duel-seat ${r.turn === i && r.phase !== 'over' ? 'active' : ''}" data-seat="${i}">
  <button data-duel-seat="${i}">
   <span class="who"><strong>${own ? 'You' : escape(p.name)}</strong>${seatClock(r, i)}<b>${p.score}<small>/20</small></b></span>
   <span class="duel-stats"><span>♛ ${p.crowns}</span><span title="Privileges">§ ${p.privileges}</span><span title="Reserved cards">▣ ${p.reserved.length}</span></span>
   <span class="inventory"><small></small>${tokens.map(stone).join('')}
   <small>Held</small>${tokens.map((c) => `<span class="${p.tokens[c] ? '' : 'zero'}">${p.tokens[c] || 0}</span>`).join('')}
   <small>Bonus</small>${gems.map((c) => `<span class="${p.bonuses[c] ? '' : 'zero'}">${p.bonuses[c]}</span>`).join('')}<span></span><span></span>
   <small>Pts</small>${gems.map((c) => `<span class="${p.prestige![c] ? '' : 'zero'}">${p.prestige![c]}</span>`).join('')}</span>
  </button>
  </section>`;
  }
  function gallery(i: number) {
    const p = r.players[i];
    show(
      escape(p.name),
      `<p>${p.score} prestige · ${p.crowns} crowns · ${p.privileges} privileges</p><p>${tokens.reduce((n, c) => n + (p.tokens[c] || 0), 0)}/10 tokens · ${p.reserved.length}/3 reserved</p>
   <h3>Prestige by color</h3><div class="duel-bill">${gems.map((c) => chip(c, p.prestige![c])).join('')}</div>
   <h3>Royals</h3><p>${p.royals!.map((id) => duel.royals[id].points + ' pts ' + powers[duel.royals[id].effect]).join(' · ') || 'None yet'}</p>
   <h3>Jewels</h3><div class="collection">${p.cards.map((id) => jewel(id, true, p.pairs?.[id])).join('') || '<small>None yet</small>'}</div>`,
    );
  }
  function reserve(data: { card: number } | { tier: number }) {
    if (gold >= 0) {
      send('reserve', { ...data, index: gold });
      return;
    }
    modal(
      'Choose your gold',
      `<p>${'tier' in data ? 'Draw privately from level ' + data.tier + '.' : 'Reserve this jewel.'} Select a gold star to finish.</p>
  <div class="duel-grid gold-pick">${board.map((c, i) => `<button data-gold="${i}" aria-label="Gold at row ${Math.floor(i / 5) + 1}, column ${(i % 5) + 1}" ${disabled(c !== 'gold')}>${c ? stone(c) : ''}</button>`).join('')}</div>`,
      {},
    );
    dialog
      .querySelectorAll<HTMLButtonElement>('[data-gold]')
      .forEach(
        (el) => (el.onclick = () => send('reserve', { ...data, index: Number(el.dataset.gold) })),
      );
  }
  function inspect(id: number, pieces = payment(duel.cards[id]), pair?: GemColor) {
    const card = duel.cards[id],
      reserved = me.reserved.includes(id),
      wild = card.bonus === 'wild';
    const short = count(pieces, 'gold') - me.tokens.gold;
    const swaps: Record<string, () => void> = {};
    const swap = prices
      .map((c) => {
        const due = card.cost[c] - (c === 'pearl' ? 0 : me.bonuses[c]);
        const used = count(pieces, c),
          undo = used < Math.min(due, me.tokens[c] || 0);
        if (!undo && (!used || short >= 0)) return '';
        swaps[c] = () => {
          pieces[pieces.indexOf(c)] = 'gold';
          inspect(id, pieces, pair);
        };
        swaps['undo' + c] = () => {
          pieces[pieces.indexOf('gold')] = c;
          inspect(id, pieces, pair);
        };
        return (
          (used && short < 0 ? btn(c, stone(c) + 'Use gold', false, '') : '') +
          (undo ? btn('undo' + c, stone(c) + 'Use token', false, '') : '')
        );
      })
      .join('');
    const explanation = wild
      ? 'Copy a bonus you own.'
      : card.bonus === 'none'
        ? 'No permanent bonus.'
        : `+${card.quantity} ${names[card.bonus as GemColor]} bonus.`;
    const text = `<div class="duel-preview">${jewel(id, true)}<div>${card.points} pts · ${card.crowns} crowns<p>${explanation} ${powers[card.effect]}</p></div></div>`;
    const shortage = prices
      .map((c) => {
        const n = card.cost[c] - (c === 'pearl' ? 0 : me.bonuses[c]) - (me.tokens[c] || 0);
        return n > 0 ? chip(c, n) : '';
      })
      .join('');
    const pairButtons = options
      .map((c) => btn('pair' + c, stone(c), false, pair === c ? 'pair-picked' : ''))
      .join('');
    modal(
      reserved ? 'Reserved jewel' : 'Level ' + card.tier + ' jewel',
      text +
        (short > 0
          ? `<p>Missing ${short} · ${shortage}${me.tokens.gold ? ' less ' + me.tokens.gold + ' gold' : ''}</p>`
          : `<div class="duel-bill">Pay ${chips(pieces) || 'nothing'}</div>`) +
        (play
          ? `${wild ? `<p>${options.length ? 'Choose a bonus to copy' : 'Buy a colored bonus first.'}</p><div class="choices">${pairButtons}</div>` : ''}
   ${short <= 0 && swap ? `<div class="choices">${swap}</div>` : ''}
   ${btn('buy', 'Buy jewel', short > 0 || (wild && !pair))}
   ${reserved ? '' : btn('reserve', me.reserved.length >= 3 ? 'All reservations used' : !board.includes('gold') ? 'No gold left' : 'Reserve & take gold', !canReserve, 'secondary')}`
          : ''),
      {
        buy: () => send('buy', { card: id, pieces, pair }),
        reserve: () => reserve({ card: id }),
        ...swaps,
        ...Object.fromEntries(options.map((c) => ['pair' + c, () => inspect(id, pieces, c)])),
      },
    );
  }
  function chooseToken(back: Token[] = []) {
    const steal = r.phase === 'steal',
      source = steal ? other : me;
    const excess = tokens.reduce((n, c) => n + (source.tokens[c] || 0), 0) - 10;
    const actions: Record<string, () => void> = {
      confirm: () => send('return', { pieces: back }),
      reset: () => chooseToken(),
    };
    const list = tokens
      .filter((c) => source.tokens[c] && (!steal || c !== 'gold'))
      .map((c) => {
        actions[c] = () => (steal ? send('steal', { color: c }) : chooseToken([...back, c]));
        return btn(
          c,
          stone(c) + (steal ? '' : count(back, c) + ' / ') + source.tokens[c],
          !steal && (count(back, c) === source.tokens[c] || back.length >= excess),
          '',
        );
      })
      .join('');
    modal(
      steal ? 'Steal one token' : 'Return ' + excess + ' to the bag',
      `<div class="choices">${list}</div>` +
        (steal
          ? ''
          : btn('confirm', 'Return selected', back.length !== excess) +
            btn('reset', 'Clear', false, 'secondary')),
      actions,
    );
  }
  function controls() {
    const bar = document.querySelector<HTMLElement>('#duel-options')!;
    const pieces = selected.map((i) => board[i]!);
    const grants =
      pieces.filter((c) => c === 'pearl').length === 2 ||
      (pieces.length === 3 && new Set(pieces).size === 1);
    const n = selected.length;
    const hint = !active
      ? r.phase === 'over'
        ? 'Game finished'
        : 'Explore the jewels while you wait'
      : r.phase === 'royal'
        ? 'Choose a Royal below'
        : r.phase === 'match'
          ? 'Take a ' + names[r.match!] + ' token'
          : r.phase === 'steal' || r.phase === 'return'
            ? 'Finish your turn'
            : gold >= 0
              ? 'Select a jewel or deck to reserve'
              : grants
                ? 'Your rival gains a privilege'
                : n
                  ? 'Choose up to 3 in a straight line'
                  : 'Take a line, buy or reserve a jewel';
    const html = !active
      ? ''
      : r.phase === 'steal' || r.phase === 'return'
        ? btn('finish', r.phase === 'steal' ? 'Steal a token' : 'Return tokens')
        : !play
          ? ''
          : n || gold >= 0
            ? btn('clear', 'Clear', false, 'secondary') +
              (n ? btn('take', 'Take ' + n) : '') +
              (n === 1 && canSpend ? btn('spend', '§ Spend 1', false, 'secondary') : '')
            : btn('refill', 'Refill · ' + r.bag, !r.bag || !!r.replenished, 'secondary') +
              btn('how', '§ Privilege · ' + me.privileges, !canSpend, 'secondary');
    bar.innerHTML = `<small aria-live="polite">${hint}</small><div>${html}</div>`;
    buttons('#duel-options [data-duel]', {
      finish: () => chooseToken(),
      clear: () => {
        gold = -1;
        selected = [];
        controls();
      },
      take: () => send('take', { indices: [...selected].sort((a, b) => a - b) }),
      spend: () => send('privilege', { index: selected[0] }),
      how: () =>
        show(
          'Spend a privilege',
          '<p>Select one non-gold token, then tap “Spend 1” to take it before your main action. Spend privileges before refilling.</p>',
        ),
      refill: () =>
        modal(
          'Refill the board?',
          `<p>Place ${r.bag} tokens from the bag. Your opponent gains one privilege. You can still take your main action.</p>` +
            btn('yes', 'Refill'),
          { yes: () => send('replenish') },
        ),
    });
    document.querySelectorAll<HTMLButtonElement>('[data-duel-tile]').forEach((el) => {
      const i = Number(el.dataset.duelTile),
        c = board[i];
      const picked = selected.includes(i) || i === gold;
      const legal =
        !!c &&
        active &&
        (r.phase === 'match'
          ? c === r.match
          : play && (c !== 'gold' ? picked || line([...selected, i]) : canReserve && !n));
      el.disabled = !legal;
      el.setAttribute('aria-pressed', String(picked));
      el.classList.toggle('faded', active && (play || r.phase === 'match') && !legal);
      el.onclick = () => {
        playSound('select');
        if (r.phase === 'match') return send('match', { index: i });
        if (c === 'gold') gold = gold === i ? -1 : i;
        else {
          gold = -1;
          const next = picked ? selected.filter((x) => x !== i) : [...selected, i];
          selected = line(next) ? next : [];
        }
        controls();
      };
    });
  }
  bind = () => {
    controls();
    document
      .querySelectorAll<HTMLButtonElement>('[data-duel-jewel]')
      .forEach((el) => (el.onclick = () => inspect(Number(el.dataset.duelJewel))));
    document
      .querySelectorAll<HTMLButtonElement>('[data-duel-seat]')
      .forEach((el) => (el.onclick = () => gallery(Number(el.dataset.duelSeat))));
    document.querySelectorAll<HTMLButtonElement>('[data-duel-deck]').forEach(
      (el) =>
        (el.onclick = () => {
          const tier = Number(el.dataset.duelDeck);
          if (gold < 0) return reserve({ tier });
          modal(
            'Reserve from level ' + tier,
            '<p>Draw privately and collect the selected gold.</p>' + btn('confirm', 'Reserve'),
            { confirm: () => reserve({ tier }) },
          );
        }),
    );
    document.querySelectorAll<HTMLButtonElement>('[data-duel-royal]').forEach(
      (el) =>
        (el.onclick = () => {
          const id = Number(el.dataset.duelRoyal),
            royal = duel.royals[id],
            claim = active && r.phase === 'royal';
          modal(
            'Royal · ' + royal.points + ' points',
            `<p>${powers[royal.effect]} ${claim ? '' : 'Choose a Royal at three and six crowns.'}</p>` +
              (claim ? btn('claim', 'Claim Royal') : ''),
            { claim: () => send('royal', { royal: id }) },
          );
        }),
    );
    if (active && (r.phase === 'steal' || r.phase === 'return')) chooseToken();
  };
  return `<div class="duel-layout">
 <section class="duel-bank">
 <div class="duel-grid">${board.map((c, i) => `<button data-duel-tile="${i}" aria-label="${c ? names[c] : 'Empty'}, row ${1 + Math.floor(i / 5)}, column ${(i % 5) + 1}">${c ? stone(c) : ''}</button>`).join('')}</div>
 <div id="duel-options"></div></section>
 <section class="duel-shop">
 ${[2, 1, 0]
   .map(
     (i) => `<div class="duel-tier">
 <button data-duel-deck="${i + 1}" ${disabled(!play || !canReserve || !r.decks[i])} title="Reserve from level ${i + 1}">${'I'.repeat(i + 1)}<small>${r.decks[i]}</small></button>
 ${r.market[i].map((id) => (id === null ? '<span class="empty"></span>' : jewel(id))).join('')}</div>`,
   )
   .join('')}
 <div class="duel-court ${active && r.phase === 'royal' ? 'choosing' : ''}"><small>Royals</small>${r.royals!.map(royal).join('')}</div>
 </section>
 <div class="duel-players">${seat(r.me)}${seat(1 - r.me)}</div>
 ${me.reserved.length ? `<div class="duel-held"><small>Reserved</small>${me.reserved.map((id) => jewel(id!)).join('')}</div>` : ''}
 </div>`;
}
