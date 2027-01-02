import { button, wire, type Addon, type Host } from './addon';
import { card, chip, toneName } from './art';
import { hueOf, portrait } from './creatureArt';
import { cardById } from './data';
import { creatures } from './wildsData';
import { gems, type Player, type Room } from './types';
import './wilds.css';

const creatureOf = (id: number) => cardById(id).creature!;
const nameOf = (creature: number) => creatures[creature].name!;
const ripe = (p: Player, id: number) => {
  const g = cardById(id).grows;
  return !!g && p.bonuses[g.color] >= g.amount;
};
// Every next stage in sight, paired with the friend it belongs to.
function growth(r: Room, p: Player): [from: number, into: number][] {
  const waiting = [...p.reserved, ...r.market.flat()].filter((id): id is number => id !== null);
  return p.cards
    .filter((id) => ripe(p, id))
    .flatMap((id) =>
      waiting
        .filter((next) => creatureOf(next) === cardById(id).grows!.into)
        .map((next): [number, number] => [id, next]),
    );
}
function affordable(p: Player, id: number) {
  const { cost } = cardById(id);
  const wilds = gems.reduce(
    (n, c) => n + Math.max(0, cost[c] - p.bonuses[c] - p.tokens[c]),
    cost.gold ?? 0,
  );
  return wilds <= p.tokens.gold;
}
function stranded(r: Room) {
  const p = r.players[r.me];
  const stages = r.market.slice(0, 3).flat();
  return (
    gems.every((c) => !r.bank[c]) &&
    (p.reserved.length >= 3 || stages.every((id) => id === null)) &&
    ![...p.reserved, ...r.market.flat()].some((id) => id !== null && affordable(p, id))
  );
}

// The journal remembers every creature you have befriended on this device.
const JOURNAL = 'splendor.journal';
function journal(): number[] {
  try {
    const list = JSON.parse(localStorage.getItem(JOURNAL) ?? '[]');
    return Array.isArray(list) ? list.filter((n) => Number.isInteger(n) && creatures[n]) : [];
  } catch {
    return [];
  }
}
function record(p: Player) {
  const known = journal();
  const all = [...new Set([...known, ...[...p.cards, ...(p.grown ?? [])].map(creatureOf)])];
  if (all.length > known.length) localStorage.setItem(JOURNAL, JSON.stringify(all));
}
function openJournal(host: Host) {
  const known = new Set(journal());
  const page = (title: string, from: number, to: number) =>
    `<h3>${title}</h3><div class="journal">${creatures
      .slice(from, to)
      .map((c) => {
        const met = known.has(c.creature!);
        return `<figure class="${met ? 'met ' + hueOf(c.creature!) : ''}">${portrait(c.creature!)}<figcaption>${met ? c.name : '?'}</figcaption></figure>`;
      })
      .join('')}</div>`;
  host.show(
    'Journal',
    `<p>You have met <strong>${known.size} of ${creatures.length}</strong> creatures in this browser.</p>${page('Sun', 0, 9)}${page('Tide', 9, 18)}${page('Ember', 18, 27)}${page('Blossom', 27, 36)}${page('Dusk', 36, 45)}${page('Rare', 45, 50)}${page('Legendary', 50, 55)}`,
  );
}

function slot(r: Room, id: number | null, wide = '') {
  if (id === null) return `<div class="empty ${wide}"></div>`;
  const me = r.players[r.me];
  // Point out the creatures your own friends could grow into.
  const mine = me.cards.find((c) => cardById(c).grows?.into === creatureOf(id));
  const extra =
    mine === undefined
      ? ''
      : `<span class="sprout ${ripe(me, mine) ? 'ripe' : ''}" title="Your ${cardById(mine).name} can grow into ${cardById(id).name}">${SPROUT}</span>`;
  return card(id, affordable(me, id), false, { extra, cls: wide });
}
function chooseGrowth(r: Room, host: Host) {
  const me = r.players[r.me];
  const options = growth(r, me);
  host.show(
    'Help one grow?',
    `<p>It is free, and only one creature can grow each turn.</p><div class="growth">${options
      .map(([from, into]) => {
        const a = cardById(from);
        const b = cardById(into);
        return `<button data-do="grow${from}-${into}"><span>${portrait(a.creature!)}<small>${a.name}</small></span><em>▲</em><span class="next">${portrait(b.creature!)}<small>${b.name}</small></span><b>+${b.points - a.points}<small>${me.reserved.includes(into) ? 'from hand' : 'on the table'}</small></b></button>`;
      })
      .join('')}</div>${button('Not now', 'pass', false, 'secondary')}`,
  );
  wire(document.querySelector('dialog'), {
    pass: () => host.send('pass'),
    ...Object.fromEntries(
      options.map(([card, into]) => [
        `grow${card}-${into}`,
        () => host.send('grow', { card, into }),
      ]),
    ),
  });
}
const SPROUT = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22V11" stroke="#e9ffd9" stroke-width="2.400" stroke-linecap="round"/><path d="M12 13Q3 13 3 4Q12 4 12 13ZM12 10Q12 2 21 2Q21 10 12 10Z" fill="#8ff08a" stroke="#1d4a2e" stroke-width="1"/></svg>`;

export const wilds: Addon = {
  hint(r, mine) {
    if (!mine) return r.phase === 'grow' ? 'Helping a creature grow' : '';
    if (r.phase === 'grow') return 'One of your friends can grow';
    if (r.phase === 'return') return 'Choose charms to return';
    if (r.phase !== 'play') return '';
    return stranded(r)
      ? 'No moves left. Pass this turn'
      : r.log.length
        ? ''
        : 'Gather charms, befriend or reserve';
  },
  market(r) {
    const special = (row: number, rank: string) =>
      `<div class="special ${rank.toLowerCase()}"><small>${rank} · ${r.decks[row]} left</small>${slot(r, r.market[row][0], 'wide')}</div>`;
    return `<section class="market glade">
      <div class="specials">${special(3, 'Rare')}${special(4, 'Legendary')}</div>
      ${[2, 1, 0]
        .map(
          (
            i,
          ) => `<div class="tier" data-row="${i}"><button data-tier="${i + 1}" class="deck d${i}" ${r.decks[i] ? '' : 'disabled'} aria-label="Reserve from stage ${i + 1}, ${r.decks[i]} left"><strong>${'I'.repeat(i + 1)}</strong><small>${r.decks[i]} left</small></button>
        ${r.market[i].map((id) => slot(r, id)).join('')}</div>`,
        )
        .join('')}</section>`;
  },
  panel(_, p, own) {
    if (own) record(p);
    const grown = p.grown?.length ?? 0;
    const young = p.cards.filter((id) => cardById(id).grows);
    const strip =
      own && young.length
        ? `<div class="menagerie" aria-label="Friends who can still grow">${young
            .map((id) => {
              const { color, amount, into } = cardById(id).grows!;
              return `<span class="${hueOf(creatureOf(id))} ${ripe(p, id) ? 'ripe' : ''}" title="${cardById(id).name} grows into ${nameOf(into)} with ${amount} ${toneName(color)} bonuses">${portrait(creatureOf(id), cardById(id).name)}<i class="${color}">${Math.min(p.bonuses[color], amount)}/${amount}</i></span>`;
            })
            .join('')}</div>`
        : '';
    return `<div class="quest"><span>♥ ${p.cards.length} ${p.cards.length === 1 ? 'friend' : 'friends'}</span><span class="${grown ? 'lit' : ''}">▲ ${grown} grown</span>${own ? `<button data-journal>Journal ${journal().length}/${creatures.length}</button>` : ''}</div>${strip}`;
  },
  goal: () => '/ 18',
  ready(r, host) {
    document
      .querySelectorAll<HTMLButtonElement>('[data-journal]')
      .forEach((el) => (el.onclick = () => openJournal(host)));
    if (r.turn !== r.me) return;
    if (r.phase === 'play' && stranded(r)) {
      host.tray(`<span>Nothing to gather, reserve or befriend</span>${button('Pass', 'pass')}`);
      wire(document.querySelector('#selection'), { pass: () => host.send('pass') });
    }
    if (r.phase === 'grow') host.soon(() => chooseGrowth(r, host));
  },
  // Creatures use the standard dialog, with their growth added below.
  tap: () => false,
  detail(r, id) {
    const c = cardById(id);
    const me = r.players[r.me];
    if (c.tier > 3)
      return `<small>${c.tier === 5 ? 'Legendary' : 'Rare'} · needs a moon charm · cannot be reserved</small>`;
    if (!c.grows) return '<small>Fully grown</small>';
    const { into, color, amount } = c.grows;
    return `<small>Grows into ${nameOf(into)} with ${chip(color, amount)} bonuses. You have ${me.bonuses[color]}.</small>`;
  },
  gallery: (_, p) =>
    p.grown?.length
      ? `<h3>Grown up</h3><p>${p.grown.map((id) => `${cardById(id).name} → ${nameOf(creatureOf(id) + 1)}`).join(', ')}</p>`
      : '',
  note: (_, p) =>
    `${p.grown?.length ?? 0} grown · ${p.cards.length} ${p.cards.length === 1 ? 'friend' : 'friends'}`,
};
