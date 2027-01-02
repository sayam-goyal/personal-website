import { button, wire, type Host } from './addon';
import { escape, gem } from './art';
import { seatClock } from './clocks';
import { duel, type DuelEffect } from './duelData';
import { icon } from './duelIcons';
import { cameo, contraption, glassToken } from './forgerArt';
import {
  adjust,
  bill,
  BRIBE,
  fee,
  forgerCard,
  goal,
  guildIcon,
  hands,
  load,
  LIMIT,
  MATCH,
  offers,
  owns,
  ready,
  SCOUT,
  SCROLL,
  suggest,
  type Plan,
  type Price,
  type Token,
} from './forgers';
import { forgery } from './forgersData';
import { ornament } from './jewelArt';
import { playSound } from './sound';
import { gems, type GemColor, type Room } from './types';
import './duel.css';

const prices = [...gems, 'pearl', 'glass'] as const;
const names: Record<Token, string> = {
  diamond: 'white',
  sapphire: 'blue',
  emerald: 'green',
  ruby: 'red',
  onyx: 'black',
  pearl: 'pearl',
  glass: 'glass',
  gold: 'gold',
};
const powers: Record<DuelEffect, string> = {
  extra: 'Take another turn.',
  match: 'Take a matching token from the board if available.',
  steal: 'Take one non-gold token from your opponent if possible.',
  privilege: 'Gain a privilege, taking one from your opponent if needed.',
  draft: 'Reserve a jewel without taking gold.',
  recruit: 'Take a counterfeiter for free, face up or from the deck.',
  gild: 'Take a gold token from the board.',
  bag: 'Draw up to two tokens from the bag at random.',
  set: 'Take up to four matching gems, pearls or glass from the board.',
  haul: 'Take any three gems, pearls or glass from the board.',
  color9: 'Win with 9 points in one color instead of 10.',
  crowns9: 'Win with 9 crowns instead of 10.',
  '': '',
};
const symbol = (e: DuelEffect) =>
  e ? `<span title="${powers[e]}">${icon(e, powers[e])}</span>` : '';
export function stone(c: Token) {
  if (c === 'glass') return glassToken;
  return c === 'pearl'
    ? `<svg class="jewel pearl" role="img" aria-label="pearl" viewBox="0 0 40 40"><path fill="#ae7593" d="M3 21a17 17 0 1 0 34 0a17 17 0 1 0-34 0"/><circle cx="19" cy="19" r="15" fill="#ffbdd5"/><circle cx="17" cy="16" r="11" fill="#ffe6ed"/><ellipse cx="14" cy="12" rx="5" ry="3" fill="#fff"/></svg>`
    : gem(c);
}
const count = (list: Token[], c: Token) => list.filter((x) => x === c).length;
const chip = (c: Token, n: number) =>
  `<span class="chip ${c}" title="${n} ${names[c]}" aria-label="${n} ${names[c]}">${n}</span>`;
const everything = [...prices, 'gold'] as const;
const chips = (list: Token[]) =>
  everything
    .filter((c) => list.includes(c))
    .map((c) => chip(c, count(list, c)))
    .join('');
const priceTag = (cost: Price) =>
  everything
    .filter((c) => cost[c])
    .map((c) => chip(c, cost[c]!))
    .join('');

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

// How tokens may be picked up right now.
interface Picking {
  most: number;
  hint: string;
  verb: string;
  fits(next: number[]): boolean;
  take(indices: number[]): void;
  now?: boolean; // one tap is enough
  skip?: boolean;
}

let bind = () => {};
export function bindDuel() {
  bind();
}

export function duelBoard(r: Room, { send, show, soon }: Host) {
  const board = r.board!,
    me = r.players[r.me],
    other = r.players[1 - r.me];
  // The Counterfeiters adds glass, hired tricksters and a different court.
  const guild = !!r.forgers;
  const tokens: Token[] = guild ? [...prices, 'gold'] : [...gems, 'pearl', 'gold'];
  const royals = guild ? forgery.royals : duel.royals;
  const active = r.turn === r.me && r.phase !== 'over',
    play = active && r.phase === 'play',
    // Another reservation that takes no gold.
    drafting = active && (r.phase === 'draft' || r.phase === 'second');
  const options = gems.filter((c) => me.bonuses[c] > 0);
  const limit = hands(me);
  const canReserve = board.includes('gold') && me.reserved.length < limit;
  const canSpend = play && !r.replenished && !!me.privileges;
  const double = owns(me, SCROLL) && ready(r, me, SCROLL);
  let selected: number[] = [],
    gold = -1,
    scroll = false;
  const refill = Math.min(r.bag!, board.filter((c) => !c).length);
  const disabled = (v: boolean) => (v ? 'disabled' : '');
  function modal(title: string, html: string, actions: Record<string, () => void>) {
    show(title, html);
    wire(document.querySelector('dialog'), actions);
  }
  const affordable = (price: Price) => bill(me, price, suggest(r, me, price)).short <= 0;

  function jewel(id: number, preview = false, pair?: GemColor) {
    const card = duel.cards[id],
      { bonus, quantity, points, crowns, effect, cost, tier } = card;
    const color = pair || bonus;
    const tag = preview ? 'div' : 'button';
    const buyable =
      !preview && !drafting && affordable(cost) && (bonus !== 'wild' || options.length > 0);
    return `<${tag} class="duel-jewel t${tier} ${color} ${buyable ? 'can-buy' : ''}" ${preview ? '' : 'data-duel-jewel="' + id + '"'} title="${powers[effect]}">
    ${ornament(card)}${tier === 3 ? '<span class="foil"></span>' : ''}
    <span class="duel-head"><b>${points || ''}</b><span class="duel-crowns" ${crowns ? `role="img" aria-label="${crowns} ${crowns === 1 ? 'crown' : 'crowns'}"` : ''}>${icon('crown').repeat(crowns)}</span>
    ${color === 'wild' ? '<i title="Copy a bonus">✦</i>' : color !== 'none' ? stone(color).repeat(quantity) : ''}</span>
    <span class="duel-power">${symbol(effect)}</span>
    <span class="duel-price">${priceTag(cost)}</span>
   </${tag}>`;
  }
  const royal = (id: number, key = `data-duel-royal="${id}"`) =>
    `<button class="duel-royal" ${key} title="${powers[royals[id].effect]}" aria-label="Royal, ${royals[id].points} points. ${powers[royals[id].effect]}">${cameo(id)}<span><b>${royals[id].points}</b>${symbol(royals[id].effect)}</span></button>`;
  const price = (id: number) => priceTag(forgery.forgers[id].cost);

  function seat(i: number) {
    const p = r.players[i],
      own = i === r.me,
      turn = r.turn === i && r.phase !== 'over';
    const best = Math.max(...gems.map((c) => p.prestige![c]));
    return `<section class="player duel-seat ${turn ? 'active' : ''}" data-seat="${i}">
  <button data-duel-seat="${i}">
   <span class="who"><strong>${own ? 'You' : escape(p.name)}</strong>${seatClock(r, i)}<b>${p.score}<small>/20</small></b></span>
   <span class="duel-stats"><span title="Crowns" class="crowns">${icon('crown')} ${p.crowns}<small>/${goal(p, 'crowns')}</small></span><span title="Privileges" class="scrolls">${icon('scroll')} ${p.privileges}</span><span title="Reserved cards" class="hand">${icon('hand')} ${p.reserved.length}<small>/${hands(p)}</small></span></span>
   <span class="inventory"><small></small>${tokens.map(stone).join('')}
   <small>Held</small>${tokens.map((c) => `<span data-token="${c}" class="${p.tokens[c] ? '' : 'zero'}">${p.tokens[c] || 0}</span>`).join('')}
   <small>Bonus</small>${gems.map((c) => `<span data-bonus="${c}" class="${p.bonuses[c] ? '' : 'zero'}">${p.bonuses[c]}</span>`).join('')}${'<span></span>'.repeat(tokens.length - 5)}
   <small>Pts</small>${gems.map((c) => `<span class="${p.prestige![c] ? '' : 'zero'} ${p.prestige![c] === best && best >= goal(p, 'color') - 3 ? 'close' : ''}">${p.prestige![c]}</span>`).join('')}<span class="race" title="Points needed in one color">/${goal(p, 'color')}</span></span>
  </button>
  ${p.forgers?.length ? `<div class="hired">${p.forgers.map((id) => guildIcon(id, turn && !!r.used?.includes(id))).join('')}</div>` : ''}
  </section>`;
  }
  function gallery(i: number) {
    const p = r.players[i];
    show(
      escape(p.name),
      `<p>${p.score} prestige · ${p.crowns} crowns · ${p.privileges} privileges</p><p>${load(p)}/10 tokens · ${p.reserved.length}/${hands(p)} reserved</p>
   <h3>Prestige by color</h3><div class="duel-bill">${gems.map((c) => chip(c, p.prestige![c])).join('')}</div>
   <h3>Royals</h3>${p.royals!.length ? `<div class="post-list">${p.royals!.map((id) => `<div>${cameo(id)}<span><strong>${royals[id].points} points</strong>${powers[royals[id].effect]}</span></div>`).join('')}</div>` : '<p>None yet</p>'}
   ${guild ? `<h3>Counterfeiters</h3>${p.forgers!.length ? `<div class="guild-list">${p.forgers!.map((id) => forgerCard(id, '', { preview: true })).join('')}</div>` : '<p>None yet</p>'}` : ''}
   <h3>Jewels</h3><div class="collection">${p.cards.map((id) => jewel(id, true, p.pairs?.[id])).join('') || '<small>None yet</small>'}</div>`,
    );
  }
  function reserve(data: { card: number } | { tier: number }) {
    if (drafting) return send('draft', data);
    if (gold >= 0) return send('reserve', { ...data, index: gold });
    modal(
      'Choose your gold',
      `<p>${'tier' in data ? 'Draw privately from level ' + data.tier + '.' : 'Reserve this jewel.'} Select a gold star to finish.</p>
  <div class="duel-grid gold-pick">${board.map((c, i) => `<button data-do="gold${i}" aria-label="Gold at row ${Math.floor(i / 5) + 1}, column ${(i % 5) + 1}" ${disabled(c !== 'gold')}>${c ? stone(c) : ''}</button>`).join('')}</div>`,
      Object.fromEntries(
        board.map((_, i) => ['gold' + i, () => send('reserve', { ...data, index: i })]),
      ),
    );
  }

  // Shared by jewels and counterfeiters: what it costs, and every way to pay.
  function payment(cost: Price, plan: Plan, redraw: (plan: Plan) => void) {
    const { pieces, short, html, actions, due } = adjust(r, me, cost, plan, stone, redraw);
    const missing = prices
      .map((c) => [c, due[c] - (me.tokens[c] ?? 0)] as const)
      .filter(([, n]) => n > 0)
      .map(([c, n]) => chip(c, n))
      .join('');
    const wild = due.gold ? chip('gold', due.gold) : '';
    const text =
      short > 0
        ? `<p>Missing ${short} · ${missing}${wild}${me.tokens.gold ? ' less ' + me.tokens.gold + ' gold' : ''}</p>`
        : `<div class="duel-bill">Pay ${chips(pieces) || 'nothing'}</div>`;
    return { pieces, short, actions, html: text + html, glass: plan.uses };
  }
  function inspect(id: number, plan = suggest(r, me, duel.cards[id].cost), pair?: GemColor) {
    const card = duel.cards[id],
      reserved = me.reserved.includes(id),
      wild = card.bonus === 'wild';
    if (wild && options.length === 1) pair = options[0];
    const pay = payment(card.cost, plan, (next) => inspect(id, next, pair));
    const explanation = wild
      ? 'Copy a bonus you own.'
      : card.bonus === 'none'
        ? 'No permanent bonus.'
        : `+${card.quantity} ${names[card.bonus as GemColor]} bonus.`;
    const text = `<div class="duel-preview">${jewel(id, true, pair)}<div>${card.points} ${card.points === 1 ? 'pt' : 'pts'} · ${card.crowns} ${card.crowns === 1 ? 'crown' : 'crowns'}<p>${explanation} ${powers[card.effect]}</p></div></div>`;
    const full = me.reserved.length >= limit;
    const pairing = `<p>${options.length ? 'Choose a bonus to copy' : 'Buy a colored bonus first.'}</p><div class="choices">${options
      .map((c) => button(stone(c), 'pair' + c, false, pair === c ? 'chosen' : ''))
      .join('')}</div>`;
    modal(
      reserved ? 'Reserved jewel' : 'Level ' + card.tier + ' jewel',
      text +
        (drafting
          ? reserved
            ? ''
            : button('Reserve it', 'reserve', full)
          : pay.html +
            (play
              ? `${wild ? pairing : ''}${button('Buy jewel', 'buy', pay.short > 0 || (wild && !pair))}
   ${reserved ? '' : button(full ? 'All reservations used' : !board.includes('gold') ? 'No gold left' : 'Reserve & take gold', 'reserve', !canReserve, 'secondary')}`
              : '')),
      {
        buy: () => send('buy', { card: id, pieces: pay.pieces, pair, glass: pay.glass }),
        reserve: () => reserve({ card: id }),
        ...pay.actions,
        ...Object.fromEntries(options.map((c) => ['pair' + c, () => inspect(id, plan, c)])),
      },
    );
  }
  function hire(id: number, plan?: Plan) {
    const { name, cost } = forgery.forgers[id];
    const open = !!r.forgers!.includes(id);
    plan ??= suggest(r, me, cost);
    const pay = payment(cost, plan, (next) => hire(id, next));
    const free = active && r.phase === 'recruit' && open;
    modal(
      name,
      forgerCard(id, price(id), { preview: true, cls: 'big' }) +
        (free
          ? button('Take it for free', 'recruit')
          : open
            ? pay.html +
              (play ? button('Hire', 'hire', pay.short > 0) : '<p>You can hire on your turn.</p>')
            : ''),
      {
        hire: () => send('hire', { forger: id, pieces: pay.pieces, glass: pay.glass }),
        recruit: () => send('recruit', { forger: id }),
        ...pay.actions,
      },
    );
  }

  // --- End of turn -----------------------------------------------------------------------------
  function tricks() {
    const open = offers(r);
    modal(
      'Before you finish',
      `<p>Your counterfeiters have something to offer. Each works once per turn.</p><div class="post-list">${open
        .map((id) => {
          const { name, power } = forgery.forgers[id];
          return `<button data-do="use${id}"><span class="guild-icon">${contraption(id)}</span><span><strong>${name}</strong>${power}</span></button>`;
        })
        .join('')}</div>${button('End turn', 'done', false, 'secondary')}`,
      {
        done: () => send('done'),
        ...Object.fromEntries(open.map((id) => ['use' + id, () => trick(id)])),
      },
    );
  }
  function trick(id: number, wilds?: number, pick?: number) {
    const due = fee(me, id);
    const glass = me.tokens.glass ?? 0;
    const least = Math.max(0, due - glass);
    wilds ??= least;
    const pieces: Token[] = [
      ...Array<Token>(due - wilds).fill('glass'),
      ...Array<Token>(wilds).fill('gold'),
    ];
    const needed = id === BRIBE || id === SCOUT;
    const choose =
      id === BRIBE
        ? `<p>Choose a Royal</p><div class="duel-court">${r.royals!.map((x) => royal(x, `data-do="pick${x}" aria-pressed="${pick === x}"`)).join('')}</div>${pick === undefined ? '' : `<p>${powers[royals[pick].effect] || 'Three points and nothing more.'}</p>`}`
        : id === SCOUT
          ? `<p>Choose a deck to look at</p><div class="choices">${r.decks.map((n, i) => button('I'.repeat(i + 1) + `<small>${n}</small>`, 'pick' + (i + 1), !n, pick === i + 1 ? 'chosen' : '')).join('')}</div>`
          : '';
    const extra = id === BRIBE || id === SCOUT ? '' : `<p>You also give up one privilege.</p>`;
    const swap =
      glass && me.tokens.gold > least
        ? `<div class="choices">${wilds < Math.min(due, me.tokens.gold) ? button('Pay more gold', 'more', false, '') : ''}${wilds > least ? button('Pay more glass', 'less', false, '') : ''}</div>`
        : '';
    modal(
      forgery.forgers[id].name,
      `${forgerCard(id, '', { preview: true, cls: 'big' })}<div class="duel-bill">Pay ${chips(pieces)}</div>${extra}${swap}${choose}
      ${button('Do it', 'go', needed && pick === undefined)}${button('Back', 'back', false, 'secondary')}`,
      {
        go: () =>
          send('trick', {
            forger: id,
            pieces,
            ...(id === BRIBE && { royal: pick }),
            ...(id === SCOUT && { tier: pick }),
          }),
        back: tricks,
        more: () => trick(id, wilds! + 1, pick),
        less: () => trick(id, wilds! - 1, pick),
        ...Object.fromEntries(
          Array.from({ length: 12 }, (_, x) => ['pick' + x, () => trick(id, wilds, x)]),
        ),
      },
    );
  }
  function scout() {
    modal(
      'Keep one jewel',
      `<p>Reserve one of these. The others go under the deck.</p><div class="collection pick scouted">${r
        .peek!.map((id) => `<button data-do="keep${id}">${jewel(id, true)}</button>`)
        .join('')}</div>`,
      Object.fromEntries(r.peek!.map((id) => ['keep' + id, () => send('keep', { card: id })])),
    );
  }
  function chooseToken(back: Token[] = []) {
    const steal = r.phase === 'steal',
      source = steal ? other : me;
    const excess = load(source) - 10;
    const actions: Record<string, () => void> = {
      confirm: () => send('return', { pieces: back }),
      reset: () => chooseToken(),
    };
    const list = tokens
      .filter(
        (c) => source.tokens[c] && (steal ? c !== 'gold' : c !== 'glass' || !owns(source, LIMIT)),
      )
      .map((c) => {
        actions[c] = () => (steal ? send('steal', { color: c }) : chooseToken([...back, c]));
        return button(
          stone(c) + (steal ? '' : count(back, c) + ' / ') + source.tokens[c],
          c,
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
          : button('Return selected', 'confirm', back.length !== excess) +
            button('Clear', 'reset', false, 'secondary')),
      actions,
    );
  }

  // --- The board ----------------------------------------------------------------------------------
  const all = (next: number[], c: Token | undefined) => next.every((i) => board[i] === c);
  function picking(): Picking | undefined {
    if (!active) return;
    switch (r.phase) {
      case 'match': {
        const bold = owns(me, MATCH) && ready(r, me, MATCH);
        return {
          most: bold ? 2 : 1,
          now: !bold,
          verb: 'Take',
          skip: !board.includes(r.match!),
          hint: !board.includes(r.match!)
            ? 'No match left. Take any one token?'
            : bold
              ? `Take two ${names[r.match!]} tokens, or any one`
              : 'Take a ' + names[r.match!] + ' token',
          fits: (next) => all(next, r.match) || (bold && next.length === 1),
          take: (indices) => send('match', { indices }),
        };
      }
      case 'gild':
        return {
          most: 1,
          now: true,
          verb: 'Take',
          hint: 'Take a gold star from the board',
          fits: (next) => all(next, 'gold'),
          take: ([index]) => send('gild', { index }),
        };
      case 'set':
        return {
          most: 4,
          skip: true,
          verb: 'Take',
          hint: 'Take up to four that match',
          fits: (next) => all(next, board[next[0]]!),
          take: (indices) => send('set', { indices }),
        };
      case 'haul':
        return {
          most: 3,
          skip: true,
          verb: 'Take',
          hint: 'Take any three tokens',
          fits: () => true,
          take: (indices) => send('haul', { indices }),
        };
      case 'play':
        return scroll
          ? {
              most: double ? 2 : 1,
              verb: 'Spend scroll · take',
              hint: double ? 'Choose one or two tokens, anywhere' : 'Choose any one token',
              fits: () => true,
              take: (indices) => send('privilege', { indices }),
            }
          : {
              most: 3,
              verb: 'Take',
              hint: guild
                ? 'Take a line, buy, hire or reserve'
                : 'Take a line, buy or reserve a jewel',
              fits: line,
              take: (indices) => send('take', { indices: [...indices].sort((a, b) => a - b) }),
            };
    }
  }
  const waiting: Partial<Record<Room['phase'], string>> = {
    royal: 'Choose a Royal',
    steal: 'Finish your turn',
    return: 'Finish your turn',
    draft: 'Reserve a jewel for free',
    second: 'Reserve one more for the same gold?',
    recruit: 'Take a counterfeiter for free',
    bag: 'Draw up to two tokens from the bag',
    tricks: 'Use a counterfeiter, or end your turn',
    peek: 'Keep one jewel',
    over: 'Game finished',
  };
  function controls() {
    const bar = document.querySelector<HTMLElement>('#duel-options')!;
    const pick = picking();
    const pieces = selected.map((i) => board[i]!);
    const n = selected.length;
    const grants =
      play &&
      !scroll &&
      (pieces.filter((c) => c === 'pearl').length === 2 ||
        (pieces.length === 3 && new Set(pieces).size === 1));
    const hint = !active
      ? r.phase === 'over'
        ? waiting.over!
        : 'Explore the jewels while you wait'
      : gold >= 0
        ? 'Select a jewel or deck to reserve'
        : grants
          ? 'Your rival gains a privilege'
          : pick
            ? n && play && !scroll
              ? 'Choose up to 3 in a straight line'
              : pick.hint
            : waiting[r.phase]!;
    const open: Partial<Record<Room['phase'], [label: string, run: () => void]>> = {
      steal: ['Steal a token', () => chooseToken()],
      return: ['Return tokens', () => chooseToken()],
      tricks: ['See offers', tricks],
      peek: ['Look at the cards', scout],
      second: ['No, finish', () => send('pass')],
    };
    const first = active ? open[r.phase] : undefined;
    const html = !active
      ? ''
      : first
        ? button(first[0], 'open') +
          (r.phase === 'tricks' ? button('End turn', 'done', false, 'secondary') : '')
        : r.phase === 'bag'
          ? button('Draw 2', 'draw2', r.bag! < 2) +
            button('Draw 1', 'draw1', false, 'secondary') +
            button('None', 'draw0', false, 'secondary')
          : n || gold >= 0 || scroll
            ? button(scroll && !n ? 'Cancel' : 'Clear', 'clear', false, 'secondary') +
              (n ? button(pick!.verb + ' ' + n, 'take') : '') +
              (n && play && !scroll && canSpend && n <= (double ? 2 : 1)
                ? button(icon('scroll') + ' Spend 1', 'spend', false, 'secondary')
                : '')
            : pick?.skip
              ? button('Skip', 'skip', false, 'secondary')
              : play
                ? button('Refill · ' + refill, 'refill', !refill || !!r.replenished, 'secondary') +
                  button(
                    icon('scroll') + ' Privilege · ' + me.privileges,
                    'scroll',
                    !canSpend,
                    'secondary',
                  )
                : '';
    bar.innerHTML = `<small aria-live="polite">${hint}</small><div>${html}</div>`;
    wire(bar, {
      open: () => first![1](),
      done: () => send('done'),
      ...Object.fromEntries([0, 1, 2].map((n) => ['draw' + n, () => send('bag', { count: n })])),
      skip: () => pick!.take([]),
      clear: () => {
        gold = -1;
        selected = [];
        scroll = false;
        controls();
      },
      take: () => pick!.take(selected),
      spend: () => send('privilege', { indices: selected }),
      scroll: () => {
        scroll = true;
        controls();
      },
      refill: () =>
        modal(
          'Refill the board?',
          `<p>Place ${refill} ${refill === 1 ? 'token' : 'tokens'} from the bag. Your opponent gains one privilege. You can still take your main action.</p>` +
            button('Refill', 'yes'),
          { yes: () => send('replenish') },
        ),
    });
    document.querySelectorAll<HTMLButtonElement>('[data-duel-tile]').forEach((el) => {
      const i = Number(el.dataset.duelTile),
        c = board[i];
      const picked = selected.includes(i) || i === gold;
      const legal =
        !!c &&
        !!pick &&
        (picked ||
          (c === 'gold' && r.phase !== 'gild'
            ? play && !scroll && canReserve && !n
            : n < pick.most && pick.fits([...selected, i])));
      el.disabled = !legal;
      el.setAttribute('aria-pressed', String(picked));
      el.classList.toggle('faded', !!pick && !legal);
      el.onclick = () => {
        playSound('select');
        if (pick!.now) return pick!.take([i]);
        if (c === 'gold') gold = gold === i ? -1 : i;
        else {
          gold = -1;
          const next = picked ? selected.filter((x) => x !== i) : [...selected, i];
          selected = pick!.fits(next) ? next : [];
        }
        controls();
      };
    });
  }
  const each = (name: string, run: (id: number) => void) =>
    document
      .querySelectorAll<HTMLButtonElement>(`.duel-layout [data-${name}]`)
      .forEach((el) => (el.onclick = () => run(Number(el.getAttribute('data-' + name)))));
  bind = () => {
    controls();
    each('duel-jewel', (id) => inspect(id));
    each('duel-seat', gallery);
    each('forger', (id) => hire(id));
    each('hired', (id) => hire(id));
    each('duel-deck', (tier) => {
      if (gold < 0 && !drafting) return reserve({ tier });
      modal(
        'Reserve from level ' + tier,
        `<p>Draw privately${drafting ? '. No gold this time.' : ' and collect the selected gold.'}</p>` +
          button('Reserve', 'confirm'),
        { confirm: () => reserve({ tier }) },
      );
    });
    each('guild-deck', () =>
      modal(
        'Recruit from the deck',
        '<p>Take the top counterfeiter without seeing it first. It stays with you.</p>' +
          button('Take it', 'go'),
        { go: () => send('recruit') },
      ),
    );
    each('duel-royal', (id) => {
      const claim = active && r.phase === 'royal';
      modal(
        'Royal · ' + royals[id].points + ' points',
        `<div class="duel-preview">${cameo(id)}<p>${powers[royals[id].effect]} ${claim ? '' : 'Choose a Royal at three and six crowns.'}</p></div>` +
          (claim ? button('Claim Royal', 'claim') : ''),
        { claim: () => send('royal', { royal: id }) },
      );
    });
    if (!active) return;
    if (r.phase === 'steal' || r.phase === 'return') soon(() => chooseToken());
    else if (r.phase === 'tricks') soon(tricks);
    else if (r.phase === 'peek' && r.peek) soon(scout);
  };
  const reserving = play ? canReserve : drafting && me.reserved.length < limit;
  return `<div class="duel-layout ${guild ? 'guild' : ''}">
 <section class="duel-bank">
 <div class="duel-grid">${board.map((c, i) => `<button data-duel-tile="${i}" aria-label="${c ? names[c] : 'Empty'}, row ${1 + Math.floor(i / 5)}, column ${(i % 5) + 1}">${c ? stone(c) : ''}</button>`).join('')}</div>
 ${r.extra && r.phase !== 'over' ? `<p class="again">${icon('extra')} ${active ? 'You take' : escape(r.players[r.turn].name) + ' takes'} another turn after this</p>` : ''}
 <div id="duel-options"></div></section>
 <section class="duel-shop">
 ${[2, 1, 0]
   .map(
     (i) => `<div class="duel-tier">
 <button data-duel-deck="${i + 1}" ${disabled(!reserving || !r.decks[i])} title="Reserve from level ${i + 1}">${'I'.repeat(i + 1)}<small>${r.decks[i]}</small></button>
 ${r.market[i].map((id) => (id === null ? '<span class="empty"></span>' : jewel(id))).join('')}</div>`,
   )
   .join('')}
 <div class="duel-court ${active && r.phase === 'royal' ? 'choosing' : ''}"><small>Royals</small>${r.royals!.map((id) => royal(id)).join('')}</div>
 </section>
 ${
   guild
     ? `<section class="duel-guild ${active && r.phase === 'recruit' ? 'choosing' : ''}" aria-label="Counterfeiters">
 <button class="guild-deck" data-guild-deck ${disabled(!active || r.phase !== 'recruit' || !r.forgerDeck)} title="Counterfeiters left to appear">${icon('guild')}<small>${r.forgerDeck}</small></button>
 ${r.forgers!.map((id) => (id === null ? '<span class="empty"></span>' : forgerCard(id, price(id), { affordable: affordable(forgery.forgers[id].cost) }))).join('')}</section>`
     : ''
 }
 <div class="duel-players">${seat(r.me)}${seat(1 - r.me)}</div>
 ${me.reserved.length ? `<div class="duel-held"><small>Reserved</small>${me.reserved.map((id) => jewel(id!)).join('')}</div>` : ''}
 </div>`;
}
