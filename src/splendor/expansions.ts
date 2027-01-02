import { button, steps, wire, type Addon, type Host } from './addon';
import { bonusText, card, chip, costs, escape, gem, noble, power, toneName } from './art';
import { allPosts, cardById, cityById, nobleById, postById } from './data';
import { cardCounts } from './expansionData';
import { emblem, fort, skyline } from './orientArt';
import { playSound } from './sound';
import {
  gems,
  type Card,
  type Color,
  type Cost,
  type GemColor,
  type Module,
  type Player,
  type Room,
} from './types';
import './expansions.css';

// Indexes of the trading posts that change how the table behaves.
const PAIR = 0;
const GOLD = 2;
const SCOUT = 3;
// One banner color per seat, chosen to stay clear of the five gems.
export const seatColor = (i: number) => ['#ffb454', '#57d3dc', '#e58bf0', '#b7e06a'][i];

const using = (r: Room, m: Module) => !!r.modules?.includes(m);
const hasPost = (p: Player, post: number) => !!p.posts?.includes(post);
export const counts = (p: Player) => cardCounts(p.cards.map(cardById), p.pairs);
const meets = (p: Player, need: Cost) => gems.every((c) => counts(p)[c] >= need[c]);
const caravans = (p: Player) => p.cards.filter((id) => cardById(id).bonus === 'none');
const colorOf = (p: Player, id: number) => p.pairs?.[id] ?? cardById(id).bonus;
const rivalFort = (r: Room, id: number) => {
  const f = r.forts?.[id];
  return f && f[0] !== r.me ? f : undefined;
};
const open = (r: Room, row: number) =>
  r.market[row].filter((id): id is number => id !== null && !rivalFort(r, id));
export const wantsThird = (r: Room) => hasPost(r.players[r.me], PAIR);
// A reservation or a trio of strongholds can open another choice, so skip the token preview.
export const interrupts = (r: Room, blind: boolean) =>
  (blind && hasPost(r.players[r.me], SCOUT)) ||
  Object.values(r.forts ?? {}).some(([owner, n]) => owner === r.me && n === 3);

export function cityReached(p: Player, id: number) {
  const { points, requirement, any } = cityById(id);
  const own = counts(p);
  return (
    p.score >= points &&
    meets(p, requirement) &&
    (!any || gems.some((c) => !requirement[c] && own[c] >= any))
  );
}

// --- Paying ---------------------------------------------------------------------------------------
interface Plan {
  real: Partial<Record<GemColor, number>>; // gems handed over
  give: number; // Lantern Markets given up
  pair?: GemColor;
  spent: number[]; // cards given up for a Pearl Dragon
}
const dueOf = (p: Player, c: Card, color: GemColor) =>
  Math.max(0, c.cost[color] - p.bonuses[color]);
const worth = (p: Player) => (hasPost(p, GOLD) ? 2 : 1);

function quote(p: Player, c: Card, plan: Plan) {
  const wilds = gems.reduce(
    (n, g) => n + Math.ceil((dueOf(p, c, g) - (plan.real[g] ?? 0)) / worth(p)),
    0,
  );
  const virtual = Math.min(wilds, plan.give * 2);
  return { wilds, virtual, gold: wilds - virtual };
}
function suggest(p: Player, c: Card): Plan {
  const real = Object.fromEntries(gems.map((g) => [g, Math.min(dueOf(p, c, g), p.tokens[g])]));
  // A wild worth two should cover two, so do not hand over a gem it could replace.
  if (worth(p) === 2)
    for (const g of gems) if ((dueOf(p, c, g) - real[g]) % 2 && real[g]) real[g]--;
  const { wilds } = quote(p, c, { real, give: 0, spent: [] });
  const give = Math.min(caravans(p).length, Math.ceil(Math.max(0, wilds - p.tokens.gold) / 2));
  const owned = gems.filter((g) => p.bonuses[g] > 0);
  return { real, give, spent: [], pair: owned.length === 1 ? owned[0] : undefined };
}
function affordable(r: Room, id: number) {
  const p = r.players[r.me];
  const c = cardById(id);
  if (rivalFort(r, id)) return false;
  if (c.bonus === 'wild' && !gems.some((g) => p.bonuses[g])) return false;
  if (c.toll) return counts(p)[c.toll] >= 2;
  return quote(p, c, suggest(p, c)).gold <= p.tokens.gold;
}
// Nothing to take, no room to reserve and nothing affordable.
function stranded(r: Room) {
  const p = r.players[r.me];
  const all = [0, 1, 2].flatMap((i) => open(r, i));
  return (
    gems.every((g) => !r.bank[g]) &&
    (p.reserved.length >= 3 || (!all.length && r.decks.every((n) => !n))) &&
    ![...all, ...p.reserved].some((id) => affordable(r, id!))
  );
}

// --- Drawing ---------------------------------------------------------------------------------------
const forts = (n: number, seat: number) =>
  `<span class="forts" style="--seat:${seatColor(seat)}">${fort.repeat(n)}</span>`;
function slot(r: Room, id: number | null) {
  if (id === null) return '<div class="empty"></div>';
  const f = r.forts?.[id];
  const mine = r.turn === r.me;
  const row = r.phase === 'claim1' ? 0 : r.phase === 'claim2' ? 1 : -1;
  const legal =
    mine &&
    (row >= 0
      ? open(r, row).includes(id)
      : r.phase === 'fort'
        ? !rivalFort(r, id) || f?.[1] === 1
        : false);
  const choosing = mine && (row >= 0 || r.phase === 'fort');
  return card(id, affordable(r, id) && !choosing, false, {
    extra: f
      ? `<span class="held" style="--seat:${seatColor(f[0])}" title="${escape(r.players[f[0]].name)}’s strongholds">${fort.repeat(f[1])}<i>${escape([...r.players[f[0]].name][0])}</i></span>`
      : '',
    cls: `${choosing ? (legal ? 'choice' : 'faded') : ''} ${rivalFort(r, id) ? 'locked' : ''}`,
  });
}
function deck(r: Room, tier: number) {
  const i = tier - 1;
  const numeral = 'I'.repeat(((tier - 1) % 3) + 1);
  return `<button data-tier="${tier}" class="deck d${i % 3} ${tier > 3 ? 'east' : ''}" ${r.decks[i] ? '' : 'disabled'} aria-label="Reserve from ${tier > 3 ? 'the Orient, ' : ''}level ${numeral}, ${r.decks[i]} left"><strong>${numeral}</strong><small>${r.decks[i]} left</small></button>`;
}
function cityTile(r: Room, id: number) {
  const { name, points, requirement, any } = cityById(id);
  const reached = r.players.some((p) => cityReached(p, id));
  return `<button class="city ${reached ? 'reached' : ''}" data-city="${id}" aria-label="${name}, ${points} points">
    ${skyline(name)}<b>${points}</b><span class="city-name">${name}</span>
    <span class="costs">${costs(requirement)}${any ? `<span class="chip same" title="${any} of one other color">=${any}</span>` : ''}</span></button>`;
}
function postTile(r: Room, id: number) {
  const post = postById(id);
  const owners = r.players.flatMap((p, i) => (hasPost(p, id) ? [i] : []));
  const mine = owners.includes(r.me);
  return `<button class="post ${mine ? 'mine' : ''}" data-post="${id}" title="${post.power}" aria-label="${post.name}. ${post.power}">
    ${emblem(id)}<span><strong>${post.short}</strong><span class="costs">${costs(post.requirement)}</span></span>
    <span class="owners">${owners.map((i) => `<i style="--seat:${seatColor(i)}">${escape([...r.players[i].name][0])}</i>`).join('')}</span></button>`;
}

const PHASES: Partial<Record<Room['phase'], string>> = {
  claim1: 'Choose a free level I card',
  claim2: 'Choose a free level II card',
  gift: 'Choose a gem from your trading post',
  fort: 'Use a stronghold',
  conquest: 'Conquest! Buy the card you hold?',
  peek: 'Keep one of two cards',
  post: 'Choose a trading post',
  noble: 'Choose a noble',
  return: 'Choose tokens to return',
};

let moving = false;
let from: number | undefined;
let target: number | undefined;

function fortTray(r: Room, host: Host) {
  const me = r.players[r.me];
  const own = Object.entries(r.forts ?? {}).filter(([, f]) => f[0] === r.me);
  const shift = moving || !me.forts;
  const rival = target === undefined ? undefined : rivalFort(r, target);
  document.querySelectorAll<HTMLElement>('.market .card').forEach((el) => {
    const id = Number(el.dataset.card);
    el.classList.toggle('chosen', id === target);
    el.classList.toggle('source', id === from);
  });
  const text = rival
    ? `Send ${escape(r.players[rival[0]].name)}’s stronghold home?`
    : target !== undefined
      ? shift
        ? 'Move your stronghold here?'
        : 'Build your stronghold here?'
      : shift
        ? from === undefined
          ? 'Tap one of your strongholds to move it'
          : 'Now tap the card to move it to'
        : 'Tap a card to hold it, or a lone rival stronghold to remove it';
  const confirm =
    target === undefined ? '' : button(rival ? 'Remove' : shift ? 'Move' : 'Build', 'confirm');
  const swap =
    me.forts && own.length && target === undefined
      ? button(moving ? 'Build a new one' : 'Move one', 'swap', false, 'secondary')
      : '';
  host.tray(
    `<div class="forts-left" style="--seat:${seatColor(r.me)}">${fort.repeat(me.forts ?? 0)}</div><span>${text}</span>${target === undefined ? swap : button('Cancel', 'cancel', false, 'secondary')}${confirm}`,
  );
  wire(document.querySelector('#selection'), {
    swap: () => {
      moving = !moving;
      from = undefined;
      fortTray(r, host);
    },
    cancel: () => {
      target = undefined;
      fortTray(r, host);
    },
    confirm: () =>
      rival
        ? host.send('raze', { card: target })
        : host.send('fort', { card: target, ...(shift && { from }) }),
  });
}
function fortTap(r: Room, id: number, host: Host) {
  const shift = moving || !r.players[r.me].forts;
  const f = r.forts?.[id];
  playSound('select');
  if (f && f[0] !== r.me) {
    if (f[1] > 1) return host.notify('Strongholds that stand together cannot be removed.');
    target = target === id ? undefined : id;
  } else if (shift && from === undefined) {
    if (!f) return host.notify('First tap one of your strongholds.');
    from = id;
  } else if (shift && id === from) {
    from = target = undefined;
  } else target = target === id ? undefined : id;
  fortTray(r, host);
}

// One dialog covers buying, conquering and claiming, with every way to pay.
function purchase(id: number, r: Room, host: Host, plan?: Plan) {
  const me = r.players[r.me];
  const c = cardById(id);
  const reserved = me.reserved.includes(id);
  const active = r.turn === r.me;
  const claiming =
    active && r.phase.startsWith('claim') && open(r, Number(r.phase.slice(5)) - 1).includes(id);
  const trio = r.forts?.[id];
  const conquering = active && r.phase === 'conquest' && trio?.[0] === r.me && trio[1] === 3;
  const play = active && r.phase === 'play';
  const rival = rivalFort(r, id);
  plan ??= suggest(me, c);
  const redraw = (change: Partial<Plan>) => purchase(id, r, host, { ...plan!, ...change });
  const actions: Record<string, () => void> = {};
  const owned = gems.filter((g) => me.bonuses[g] > 0);
  const markets = caravans(me);
  const { wilds, virtual, gold } = quote(me, c, plan);
  const short = gold - me.tokens.gold;
  let pay = '';
  let blocked = '';
  if (rival) blocked = `${escape(r.players[rival[0]].name)} holds this card with a stronghold.`;

  if (c.toll && !claiming) {
    const mine = me.cards.filter((i) => colorOf(me, i) === c.toll);
    const copied = mine.filter((i) => me.pairs?.[i]);
    const forced = copied.slice(0, copied.length <= 2 ? copied.length : 0);
    const spent = [...new Set([...forced, ...plan.spent])].slice(0, 2);
    const pool = copied.length >= 2 ? copied : mine;
    pay =
      mine.length < 2
        ? `<p>You need two ${toneName(c.toll)} cards to give up. You have ${mine.length}.</p>`
        : `<p>Choose two ${toneName(c.toll)} cards to give up for good.${forced.length ? ' Copied colors go first.' : ''}</p><div class="collection pick">${pool
            .map(
              (i) =>
                `<button data-do="give${i}" class="${spent.includes(i) ? 'chosen' : ''}" aria-pressed="${spent.includes(i)}">${card(i, false, true, { pair: me.pairs?.[i] })}</button>`,
            )
            .join('')}</div>`;
    for (const i of pool)
      actions['give' + i] = () => {
        if (forced.includes(i)) return;
        const rest = spent.filter((x) => x !== i && !forced.includes(x));
        redraw({
          spent: spent.includes(i)
            ? rest
            : [...forced, ...rest.slice(-(1 - forced.length) || rest.length), i].slice(-2),
        });
      };
    plan = { ...plan, spent };
  } else if (!claiming) {
    const real = gems.flatMap((g) => Array<Color>(plan!.real[g] ?? 0).fill(g));
    const bill = [
      ...gems.filter((g) => plan!.real[g]).map((g) => chip(g, plan!.real[g]!)),
      ...(gold ? [chip('gold', gold)] : []),
      ...(plan.give ? [`<span class="given">${plan.give}× Lantern Market</span>`] : []),
    ].join(' ');
    const missing = gems
      .map((g) => dueOf(me, c, g) - me.tokens[g])
      .reduce((n, d) => n + Math.max(0, d), 0);
    pay =
      short > 0
        ? `<p>Still short by ${Math.min(missing, short * worth(me))} ${short * worth(me) === 1 ? 'gem' : 'gems'}.</p>`
        : `<p class="bill">Pay ${bill || 'nothing · fully discounted'}</p>`;
    const covers = (change: Partial<Plan>) =>
      quote(me, c, { ...plan!, ...change }).gold <= me.tokens.gold;
    const rows = gems
      .filter((g) => dueOf(me, c, g) && me.tokens[g])
      .map((g) => {
        const n = plan!.real[g] ?? 0;
        const most = Math.min(dueOf(me, c, g), me.tokens[g]);
        actions['-' + g] = () => redraw({ real: { ...plan!.real, [g]: n - 1 } });
        actions['+' + g] = () => redraw({ real: { ...plan!.real, [g]: n + 1 } });
        return [
          most,
          steps(
            `${gem(g)}<span>Gems used</span>`,
            `${n}`,
            g,
            n > 0 && covers({ real: { ...plan!.real, [g]: n - 1 } }),
            n < most,
          ),
        ] as const;
      });
    const canSwap = short <= 0 && (wilds > 0 || me.tokens.gold > 0 || markets.length > 0);
    const most = Math.min(markets.length, Math.ceil(wilds / 2));
    if (markets.length) {
      actions['-give'] = () => redraw({ give: plan!.give - 1 });
      actions['+give'] = () => redraw({ give: plan!.give + 1 });
    }
    if (canSwap && rows.length + markets.length)
      pay += `<div class="steps">${rows.map(([, html]) => html).join('')}${markets.length ? steps(`<span class="lamp">${gem('gold')}${gem('gold')}</span><span>Lantern Markets given up</span>`, `${plan.give}`, 'give', plan.give > 0 && covers({ give: plan.give - 1 }), plan.give < most) : ''}</div>`;
    if (worth(me) === 2 && gold + virtual)
      pay += `<p class="effect">${emblem(GOLD)} Lhasa: each wild covers two of one color.</p>`;
    actions.buy = () =>
      host.send('buy', {
        card: id,
        pieces: [...real, ...Array<Color>(gold).fill('gold')],
        spent: markets.slice(0, plan!.give),
        pair: plan!.pair,
      });
  }
  // Going back on a give-up can leave part of a Lantern Market unused, which is not allowed.
  const wasteful = plan.give > Math.ceil(virtual / 2);
  let pairing = '';
  if (c.bonus === 'wild' && (claiming || play || conquering) && !rival) {
    pairing = owned.length
      ? `<p>Copy which color?</p><div class="choices">${owned.map((g) => `<button data-do="pair${g}" class="${plan!.pair === g ? 'chosen' : ''}" aria-pressed="${plan!.pair === g}">${gem(g)}${toneName(g)}</button>`).join('')}</div>`
      : '<p>Buy a colored card first. This one needs a color to copy.</p>';
    for (const g of owned) actions['pair' + g] = () => redraw({ pair: g });
  }
  const unpaired = c.bonus === 'wild' && !plan.pair;
  if (c.toll) actions.buy = () => host.send('buy', { card: id, spent: plan!.spent });
  actions.claim = () => host.send('claim', { card: id, pair: plan!.pair });
  actions.pass = () => host.send('pass');
  actions.reserve = () => host.propose('reserve', { card: id });
  const cannotPay = c.toll ? plan.spent.length !== 2 : short > 0 || wasteful;
  const holders = r.forts?.[id];
  const title = conquering ? 'Conquest!' : (c.name ?? (reserved ? 'Reserved card' : 'Market card'));
  const full = me.reserved.length >= 3;
  host.show(
    title,
    `<div class="preview">${card(id, false, true, { pair: c.bonus === 'wild' ? plan.pair : undefined })}<div><strong>${bonusText(c)}</strong><p>${c.points} ${c.points === 1 ? 'point' : 'points'}</p>${holders ? forts(holders[1], holders[0]) : ''}</div></div>
    ${power(c) ? `<p class="effect">${power(c)}</p>` : ''}
    ${conquering ? '<p>Your three strongholds let you buy this card as an extra action.</p>' : ''}
    ${blocked ? `<p>${blocked}</p>` : claiming ? pairing : pay + pairing}
    ${
      blocked
        ? ''
        : claiming
          ? button('Take it for free', 'claim', unpaired)
          : conquering
            ? button('Buy card', 'buy', cannotPay || unpaired) +
              button('Not now', 'pass', false, 'secondary')
            : play
              ? button('Buy card', 'buy', cannotPay || unpaired) +
                (reserved
                  ? ''
                  : button(
                      full
                        ? 'All 3 reservations used'
                        : r.bank.gold
                          ? 'Reserve & take wild'
                          : 'Reserve · no wild left',
                      'reserve',
                      full,
                      'secondary',
                    ))
              : active
                ? ''
                : '<p>You can act on your turn.</p>'
    }`,
  );
  wire(document.querySelector('dialog'), actions);
}

function scout(r: Room, host: Host) {
  host.show(
    'Keep one card',
    `<p class="effect">${emblem(SCOUT)} Merv: reserve one. The other goes under its deck.</p><div class="collection pick two">${r
      .peek!.map(
        (id) =>
          `<button data-do="keep${id}">${card(id, false, true)}<small>${cardById(id).name ?? bonusText(cardById(id))}</small></button>`,
      )
      .join('')}</div>`,
  );
  wire(
    document.querySelector('dialog'),
    Object.fromEntries(r.peek!.map((id) => ['keep' + id, () => host.send('keep', { card: id })])),
  );
}
function choosePost(r: Room, host: Host) {
  const me = r.players[r.me];
  const list = allPosts().filter((post) => !hasPost(me, post.id) && meets(me, post.requirement));
  host.show(
    'Open a trading post',
    `<p>You qualify for more than one. Open one now and keep its power for good.</p><div class="post-list">${list
      .map(
        (post) =>
          `<button data-do="post${post.id}">${emblem(post.id)}<span><strong>${post.name}</strong>${post.power}</span></button>`,
      )
      .join('')}</div>`,
  );
  wire(
    document.querySelector('dialog'),
    Object.fromEntries(
      list.map((post) => ['post' + post.id, () => host.send('post', { post: post.id })]),
    ),
  );
}
function chooseNoble(r: Room, host: Host) {
  const me = r.players[r.me];
  host.show(
    'Choose a noble',
    `<p>You qualify for more than one visit. Choose one for 3 prestige.</p><div class="options">${r.nobles
      .filter((id) => meets(me, nobleById(id).requirement))
      .map((id) => `<div>${noble(id)}<p>${nobleById(id).name}</p></div>`)
      .join('')}</div>`,
  );
}

function needs(p: Player, requirement: Cost) {
  const own = counts(p);
  return gems
    .filter((c) => own[c] < requirement[c])
    .map((c) => chip(c, requirement[c] - own[c]))
    .join(' ');
}
function showCity(r: Room, id: number, host: Host) {
  const city = cityById(id);
  const me = r.players[r.me];
  const own = counts(me);
  const best = Math.max(...gems.filter((c) => !city.requirement[c]).map((c) => own[c]), 0);
  const missing = [
    me.score < city.points ? `${city.points - me.score} prestige` : '',
    needs(me, city.requirement),
    city.any && best < city.any ? `${city.any - best} more of one other color` : '',
  ].filter(Boolean);
  host.show(
    city.name,
    `<div class="city big">${skyline(city.name)}</div><p>Needs <strong>${city.points} prestige</strong>${costs(city.requirement) ? ' and these cards:' : city.any ? '' : ' and nothing else.'}</p>
    ${costs(city.requirement) ? `<div class="large-costs">${costs(city.requirement)}</div>` : ''}${city.any ? `<p>${costs(city.requirement) ? 'Plus' : 'And'} ${city.any} cards of any one ${costs(city.requirement) ? 'other ' : ''}color.</p>` : ''}
    <p>${missing.length ? 'You still need ' + missing.join(' · ') : 'You satisfy this city.'}</p>
    <p><small>Reaching a city starts the last round. Only players who satisfy a city can win.</small></p>`,
  );
}
function showPost(r: Room, id: number, host: Host) {
  const post = postById(id);
  const owners = r.players.filter((p) => hasPost(p, id)).map((p) => escape(p.name));
  const me = r.players[r.me];
  host.show(
    post.name,
    `<div class="post-head">${emblem(id)}<p>${post.power}</p></div><p>Opens with these cards:</p><div class="large-costs">${costs(post.requirement)}</div>
    <p>${hasPost(me, id) ? 'This power is yours.' : needs(me, post.requirement) ? 'You still need ' + needs(me, post.requirement) : 'You can open it at the end of your turn.'}</p>
    ${owners.length ? `<p><small>Open for ${owners.join(', ')}</small></p>` : ''}`,
  );
}

export const expansions: Addon = {
  affordable,
  counts,
  hint(r, mine) {
    if (!mine) {
      if (r.phase === 'fort') return 'Placing a stronghold';
      if (r.phase === 'conquest') return 'Conquest!';
      return '';
    }
    if (r.phase === 'play' && stranded(r)) return 'No moves left. Pass this turn';
    return PHASES[r.phase] ?? '';
  },
  market(r) {
    const orient = using(r, 'orient');
    const posts = using(r, 'posts');
    return `<section class="market world ${orient ? 'has-orient' : ''} ${posts ? 'has-posts' : ''}">
      <div class="nobles ${using(r, 'cities') ? 'cities' : ''}">${using(r, 'cities') ? r.cities!.map((id) => cityTile(r, id)).join('') : r.nobles.map(noble).join('') || '<small>All claimed</small>'}</div>
      ${
        posts
          ? `<div class="posts">${allPosts()
              .map((post) => postTile(r, post.id))
              .join('')}</div>`
          : ''
      }
      ${[2, 1, 0]
        .map(
          (i) =>
            `<div class="tier" data-row="${i}">${deck(r, i + 1)}${r.market[i]
              .slice(0, 4)
              .map((id) => slot(r, id))
              .join('')}</div>`,
        )
        .join('')}
      ${
        orient
          ? [2, 1, 0]
              .map(
                (i) =>
                  `<div class="tier orient" data-row="${i}">${deck(r, i + 4)}${r.market[i]
                    .slice(4)
                    .map((id) => slot(r, id))
                    .join('')}</div>`,
              )
              .join('')
          : ''
      }
    </section>`;
  },
  panel(r, p) {
    const i = r.players.indexOf(p);
    const items: string[] = [];
    if (using(r, 'strongholds'))
      items.push(
        `<span title="Strongholds ready to place">${p.forts ? forts(p.forts, i) : '<small>All strongholds placed</small>'}</span>`,
      );
    if (caravans(p).length)
      items.push(
        `<span class="wilds" title="Lantern Markets to give up">${gem('gold')}+${caravans(p).length * 2}</span>`,
      );
    for (const id of p.posts ?? [])
      items.push(
        `<button data-post="${id}" title="${postById(id).power}" aria-label="${postById(id).name}">${emblem(id)}</button>`,
      );
    for (const id of r.cities ?? [])
      if (cityReached(p, id)) items.push(`<strong class="won">✓ ${cityById(id).name}</strong>`);
    const own = counts(p);
    const differs = gems.some((c) => own[c] !== p.bonuses[c]);
    return (
      (items.length ? `<div class="quest">${items.join('')}</div>` : '') +
      (differs
        ? `<div class="inventory tally" title="Nobles, cities and trading posts count cards"><small>Cards</small>${gems.map((c) => `<span class="${own[c] ? '' : 'zero'}">${own[c]}</span>`).join('')}<span></span></div>`
        : '')
    );
  },
  goal: (r) => (using(r, 'cities') ? '' : '/ 15'),
  ready(r, host) {
    moving = false;
    from = target = undefined;
    document
      .querySelectorAll<HTMLButtonElement>('[data-city]')
      .forEach((el) => (el.onclick = () => showCity(r, Number(el.dataset.city), host)));
    document
      .querySelectorAll<HTMLButtonElement>('[data-post]')
      .forEach((el) => (el.onclick = () => showPost(r, Number(el.dataset.post), host)));
    if (r.turn !== r.me) return;
    if (r.phase === 'fort') fortTray(r, host);
    else if (r.phase.startsWith('claim'))
      host.tray(`<span>${PHASES[r.phase]}. It costs nothing.</span>`);
    else if (r.phase === 'conquest') {
      const held = Object.entries(r.forts ?? {}).find(([, f]) => f[0] === r.me && f[1] === 3);
      if (held) host.soon(() => purchase(Number(held[0]), r, host));
    } else if (r.phase === 'peek') host.soon(() => scout(r, host));
    else if (r.phase === 'post') host.soon(() => choosePost(r, host));
    else if (r.phase === 'noble') host.soon(() => chooseNoble(r, host));
    else if (r.phase === 'play' && stranded(r)) {
      host.tray(`<span>Nothing to take, reserve or buy</span>${button('Pass', 'pass')}`);
      wire(document.querySelector('#selection'), { pass: () => host.send('pass') });
    }
  },
  tap(id, r, host) {
    if (r.turn === r.me && r.phase === 'fort' && r.market.some((row) => row.includes(id)))
      fortTap(r, id, host);
    else purchase(id, r, host);
    return true;
  },
  gallery(r, p) {
    const own = counts(p);
    return `<h3>Cards by color</h3><p class="large-costs">${gems.map((c) => chip(c, own[c])).join('')}</p>
      ${using(r, 'posts') ? `<h3>Trading posts</h3>${p.posts?.length ? `<div class="post-list">${p.posts.map((id) => `<div>${emblem(id)}<span><strong>${postById(id).name}</strong>${postById(id).power}</span></div>`).join('')}</div>` : '<p>None yet</p>'}` : ''}
      ${using(r, 'cities') ? '' : `<h3>Nobles</h3><p>${p.nobles.map((id) => nobleById(id).name).join(', ') || 'None yet'}</p>`}`;
  },
  note: (r, p) => {
    const city = r.cities?.find((id) => cityReached(p, id));
    return city === undefined
      ? `${p.cards.length} ${p.cards.length === 1 ? 'card' : 'cards'}`
      : `✓ ${cityById(city).name}`;
  },
};
