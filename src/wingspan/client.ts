import { boardHeader, benefit, playLabel, rowLabel } from './mat';
import { payments, type Bird, type Payment } from './payments';
type Bonus = { name: string; set: string; desc: string; vp: string; help: string };
type Mat = { eggs: number; tuck: number; cache: string[] };
type Options = { packs: string[]; blue: boolean };
type Player = {
  name: string;
  mat: Record<number, Mat>;
  hand: number[];
  bonus: number[];
  bonusScores: Record<number, number>;
  cards: number;
  rows: number[][];
  cubes: number;
  food: Record<string, number>;
  goals: number[];
  ready: boolean;
  progress: number;
  actions: number[];
  score: Record<string, number>;
  spent: number[];
  hummers?: Record<string, string>[];
  tracks?: Record<string, number>;
};
type Room = {
  remaining: number;
  action: number | null;
  phase: string;
  version: number;
  me: number;
  id: string;
  options: Options;
  players: Player[];
  tiles: number[];
  round: number;
  first: number;
  turn: number;
  actor: number;
  task: [string, number, number | null];
  choices: Record<string, string>;
  dice: string[];
  tray: number[];
  log: string[];
  left: number;
  discard: number[];
  winners: number[];
  nectar: boolean;
};
const main = document.querySelector('main')!,
  modal = document.querySelector('dialog')!,
  nav = document.querySelector('nav')!,
  toast = document.querySelector<HTMLElement>('#toast')!;
const root = '/wingspan/',
  rows = ['forest', 'grassland', 'wetland'],
  food = ['invertebrate', 'seed', 'fish', 'fruit', 'rodent'],
  actions = ['Gain food', 'Lay eggs', 'Draw cards', 'Play a bird'];
const timing: Record<string, string> = {
  white: 'When played',
  brown: 'When activated',
  pink: 'Once between turns',
  teal: 'Round end',
  yellow: 'Game end',
};
const names: Record<string, string> = {
  wild: 'Any food',
  star: 'Wild nest',
  point: 'Points',
  card: 'Bird card',
  bird: 'Bird',
  die: 'Die',
  flocking: 'Flocking',
  predator: 'Predator',
  egg: 'Egg',
  'no-food': 'No food cost',
  bonus_cards: 'Bonus cards',
  play_a_bird: 'Play a bird',
};
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const esc = (s: unknown) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const icon = (s: string) => {
  const label = names[s] || cap(s.replaceAll('_', ' '));
  return `<img class="icon" alt="${label}" title="${label}" src="${root}i/${s}.webp">`;
};
const rich = (s: string) =>
  esc(s).replace(/\[([a-z_]+)\]/g, (_, k) =>
    k === 'feather'
      ? icon('point')
      : k === 'bird_with_tucked_card'
        ? ''
        : k === 'action_cube_gray'
          ? icon('cube')
          : k === 'goal'
            ? ''
            : icon(k),
  );
const paths: Record<string, string> = {
  book: 'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14',
  sound: 'M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
  mute: 'M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6',
  settings:
    'M3 7h4m4 0h10M3 17h10m4 0h4 M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  close: 'M6 6l12 12M6 18 18 6',
  copy: 'M8 8h12v13H8z M4 16V3h12',
  check: 'M4 12l5 5L20 6',
  history: 'M4 10A8 8 0 1 1 5 17M4 4v6h6M12 7v5l3 2',
  feather: 'M2 22 17 7M6 18c-3-8 6-16 16-16 0 5-1 8-3 10l-5 1h4c-3 4-8 6-12 5Z',
};
const svg = (id: string) =>
  `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[id]}"/></svg>`;
const btn = (a: string, s: string, c = '', disabled = false) =>
  `<button type="button" data-a="${esc(a)}" class="${c}" ${disabled ? 'disabled' : ''}>${s}</button>`;
const smallBtn = (a: string, id: string, label: string) =>
  `<button class="round" aria-label="${label}" title="${label}" data-a="${a}">${svg(id)}</button>`;
let birds: Record<number, Bird>,
  bonus: Record<number, Bonus>,
  packs: Record<string, string>,
  goals: Record<number, string>,
  notes: Record<number, string> = {},
  credits: Record<number, Record<string, unknown>> = {};
let r: Room,
  me: Player,
  options: Options = { packs: [], blue: false },
  editing: Options,
  busy = false,
  polling = false,
  epoch = 0,
  offline = false;
let roomId = new URL(location.href).searchParams.get('room') || '',
  joining = false,
  nickname = localStorage.getItem('wing.name') || '';
const token =
  localStorage.getItem('wing.key') ||
  Array.from(crypto.getRandomValues(new Uint8Array(24)), (x) =>
    x.toString(16).padStart(2, '0'),
  ).join('');
localStorage.setItem('wing.key', token);
let muted = localStorage.getItem('wing.sound') === 'off',
  context: AudioContext | undefined;
let timer = 0,
  details = 0,
  view = -1,
  opening = { keep: [] as number[], food: [...food], bonus: 0 };
const mine = () => r?.phase === 'play' && r.actor === r.me;
const op = () => r?.task?.[0] || '';
const allowed = (key: string | number) => mine() && Object.hasOwn(r.choices, key);
function cue(type = 'tap') {
  if (muted || !context) return;
  const ctx = context,
    t = ctx.currentTime;
  const chirp = type === 'turn',
    slide = type === 'slide';
  const g = ctx.createGain(),
    osc = ctx.createOscillator();
  osc.type = chirp ? 'sine' : 'triangle';
  osc.frequency.setValueAtTime(chirp ? 1180 : slide ? 210 : 460, t);
  osc.frequency.exponentialRampToValueAtTime(
    chirp ? 2120 : slide ? 78 : 235,
    t + (chirp ? 0.11 : 0.055),
  );
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(chirp ? 0.035 : 0.045, t + 0.009);
  g.gain.exponentialRampToValueAtTime(0.0001, t + (chirp ? 0.16 : 0.095));
  osc.connect(g).connect(ctx.destination);
  osc.start();
  osc.stop(t + 0.2);
}
function notice(text: string) {
  (modal.open ? modal : document.body).append(toast);
  toast.textContent = text;
  toast.classList.add('show');
  clearTimeout(timer);
  timer = window.setTimeout(() => toast.classList.remove('show'), 3200);
}
function open(title: string, body: string, wide = false) {
  modal.className = wide ? 'wide' : '';
  modal.innerHTML = `<div class="dialoghead"><h2 id="title">${title}</h2>${smallBtn('close', 'close', 'Close')}</div>${body}`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
async function api(action: string, data: Record<string, unknown> = {}) {
  const poll = action === 'poll';
  if (busy || (poll && polling)) return;
  if (poll) polling = true;
  else {
    busy = true;
    epoch++;
    document.body.classList.add('sending');
  }
  const seq = epoch;
  try {
    const resp = await fetch(root + 'api.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, token, id: roomId, version: r?.version, ...data }),
      signal: AbortSignal.timeout?.(12000),
    });
    const next = await resp.json();
    if (seq !== epoch) return;
    if (offline) {
      offline = false;
      notice('Back online');
    }
    if (next.error) {
      notice(next.error);
      return;
    }
    if (next.unchanged) return;
    if (next.expired || (next.join && !next.open)) {
      roomId = '';
      localStorage.removeItem('wing.last');
      main.innerHTML = `<div class="center"><h2>${next.expired ? 'Table expired' : 'Table closed'}</h2><p>New players can join before the game starts.</p><a href="${root}">Open a new table</a></div>`;
      return;
    }
    if (next.join) {
      if (!joining) {
        joining = true;
        landing();
      }
      return;
    }
    const previous = r,
      oldOp = op(),
      wasMine = mine();
    const startingScroll = main.querySelector('.starting')?.scrollLeft;
    r = next;
    me = r.players[r.me];
    roomId = r.id;
    options = r.options;
    if (joining || action === 'create' || !previous) {
      history.replaceState(null, '', root + '?room=' + roomId);
      localStorage.setItem('wing.last', roomId);
      localStorage.setItem('wing.name', me.name);
    }
    joining = false;
    const phaseChanged = previous?.phase !== r.phase;
    if (!poll || phaseChanged || (mine() && !wasMine)) modal.close();
    if (phaseChanged || mine()) view = r.me;
    if (phaseChanged) {
      window.scrollTo(0, 0);
      opening = { keep: [], food: [...food], bonus: 0 };
    }
    if ((mine() && !wasMine) || (r.phase === 'over' && phaseChanged)) cue('turn');
    else if (!poll && action === 'choose') cue('slide');
    render();
    if (startingScroll && r.phase === 'setup')
      main.querySelector('.starting')!.scrollLeft = startingScroll;
    if (r.phase === 'play' && previous?.phase === 'play') {
      illustrateMove(previous);
      const ids = Object.keys(me.mat).filter((k) => !previous.players[r.me].mat[+k]);
      if (ids.length) document.querySelector(`[data-placed="${ids[0]}"]`)?.classList.add('arrive');
      if (oldOp === 'feed' || data.value === 'reroll')
        document.querySelector('.dice')?.classList.add('rolling');
      if (r.round !== previous.round)
        notice('Round ' + r.round + ' · ' + r.players[r.first].name + ' goes first');
      if (mine() && innerWidth < 860 && (op() !== oldOp || !wasMine))
        document.querySelector('.decision')?.scrollIntoView({ block: 'nearest' });
    }
  } catch (e) {
    if (seq !== epoch) return;
    console.warn(e);
    if (!offline || !poll)
      notice(roomId ? 'Connection lost. Reconnecting…' : 'Could not open the table. Please retry.');
    offline = true;
  } finally {
    if (poll) polling = false;
    else {
      busy = false;
      document.body.classList.remove('sending');
    }
  }
}

function top(game = false) {
  document.querySelector('#brand')!.innerHTML = game
    ? `<span class="wordmark">Wingspan</span>`
    : `<span class="edition">${svg('feather')} A game by Elizabeth Hargrave</span>`;
  nav.innerHTML =
    (game ? btn('log', svg('history') + '<span>History</span>', 'quiet') : '') +
    btn('help', svg('book') + '<span>How to play</span>', 'quiet') +
    smallBtn('sound', muted ? 'mute' : 'sound', muted ? 'Enable sound' : 'Mute sound');
}
function heading() {
  return `<div class="hero"><img src="${root}hawk.png" alt="" class="hawk"><div class="intro"><div class="habitats">${rows.map(icon).join('')}</div><h1>Wingspan</h1>`;
}
function footer() {
  return `</div></div><footer>© 2019 Stonemaier LLC ${btn('credits', 'Art & credits', 'link')}</footer>`;
}
function settingButton() {
  return btn(
    'settings',
    `${svg('settings')} <span>Game settings</span><small>${options.packs.length ? options.packs.length + ' pack' + (options.packs.length > 1 ? 's' : '') : 'Base + Swift Start'}</small> ›`,
    'settings',
  );
}
function landing() {
  document.body.className = 'front';
  top();
  const last = localStorage.getItem('wing.last');
  main.innerHTML =
    heading() +
    `<p class="subtitle">${joining ? 'Private table · You’re invited' : '2–5 players <b>·</b> 4 rounds <b>·</b> 40–70 min'}</p>
 <form><label for="name">Your name</label><input id="name" maxlength="20" autocomplete="nickname" required placeholder="Enter your name" value="${esc(nickname)}">
 ${joining ? '' : settingButton()}
 <button class="primary large">${joining ? 'Join table' : 'Create table'} ${svg('arrow')}</button></form>
 ${!joining && last ? `<a class="return" href="${root}?room=${last}">Return to your table →</a>` : ''}
 <p class="hint">${joining ? 'Use the same browser to return to your seat.' : 'Invite friends with a link after creating your table.'}</p>` +
    footer();
}
function lobby() {
  document.body.className = 'front';
  top();
  main.innerHTML =
    heading() +
    `<p class="subtitle">Private table <b>·</b> ${r.players.length} of 5 seats</p>
 <div class="lobby">${r.players.map((p, i) => `<div>${dot(i)}<strong>${esc(p.name)}</strong>${i === r.me ? ' (you)' : ''} ${!i ? '<small>Host</small>' : !r.me ? smallBtn('remove:' + i, 'close', 'Remove player') : ''}</div>`).join('')}</div>
 ${btn('copy', svg('copy') + ' Copy invite link', 'outline large')}
 ${!r.me ? settingButton() + btn('start', 'Start game ' + svg('arrow'), 'primary large', r.players.length < 2) : `<p>${['Base + Swift Start', ...options.packs.map((k) => packs[k])].join(' · ')}</p>`}
 <p class="hint">${r.me ? 'Waiting for the host to start.' : r.players.length < 2 ? 'Invite at least one friend to start.' : 'Everyone in? Starting closes the table to new players.'}</p>` +
    footer();
}
function settings() {
  const block = (promo: boolean) =>
    Object.keys(packs)
      .filter((k) => k !== 'core' && k.startsWith('promo') === promo)
      .map(
        (k) =>
          `<label class="pack"><input type="checkbox" value="${k}" ${editing.packs.includes(k) ? 'checked' : ''}>${packs[k]}<small>${Object.values(birds).filter((x) => x.set === k).length}</small></label>`,
      )
      .join('');
  open(
    'Game settings',
    `<h3>Round goals</h3><div class="two">${['Green · Ranked', 'Blue · Individual'].map((s, i) => btn('blue:' + i, `<b>${s}</b><small>${i ? '1 point per item, up to 5' : 'Points for the top three'}</small>`, 'option ' + (editing.blue === !!i ? 'selected' : ''))).join('')}</div>
 <h3>Bird deck</h3><p>Base game + Swift Start <small>170 + 10 birds · always included</small></p><div class="two">${block(false)}</div>
 <h3>Promo packs</h3><div class="two">${block(true)}</div>
 <p class="hint">Optional packs use the base mat. Many expansion powers use shared controls. Follow the card text and agree on effects with your group. Expansion boards, Duet and Flock modes aren’t included.</p>
 ${btn('save', 'Save settings', 'primary large')}`,
  );
}
function dot(i: number) {
  return `<i class="dot p${i}"></i>`;
}
function art(id: number) {
  const [x, y, w, h] = birds[id].box || [60, 100, 356, 342];
  return `<svg viewBox="${x} ${y} ${w} ${h}" class="art" aria-hidden="true"><image width="446" height="684" href="${root}birds/${id}.webp"/></svg>`;
}
function cost(b: Bird) {
  return b.cost.map(icon).join(b.or ? ' / ' : '') || icon('no-food');
}
function powerText(b: Bird) {
  return b.power
    ? `<span class="power ${b.color}"><b>${b.pred ? icon('predator') : b.flock ? icon('flocking') : ''}${timing[b.color]}</b> ${rich(b.power)}</span>`
    : '<span class="power plain">No power</span>';
}
function stats(b: Bird) {
  return `<span class="stats"><b>${icon('point')}${b.points}</b><span>${icon(b.nest === 'wild' ? 'star' : b.nest)} ${b.limit}${icon('egg')}</span><small>${b.span || '★'} cm</small></span>`;
}
function card(id: number, full = false, m?: Mat) {
  const b = birds[id];
  return `<span class="card ${full ? 'full' : 'mini'} ${b.color || 'none'}"><span class="cardtop"><span>${b.rows.map((j) => icon(rows[j])).join('')}</span><span>${cost(b)}</span></span><strong>${esc(b.name)}</strong>${full ? `<em>${esc(b.latin)}</em>` : ''}${art(id)}${stats(b)}${full ? powerText(b) : ''}${m ? markers(m) : ''}</span>`;
}
function markers(m: Mat) {
  return `<span class="markers">${m.eggs ? icon('egg') + m.eggs : ''}${m.cache.length ? icon(m.cache[0]) + m.cache.length : ''}${m.tuck ? icon('card') + m.tuck : ''}</span>`;
}
function bonusCard(id: number) {
  const b = bonus[id];
  return `<span class="bonus"><strong>${esc(b.name)}</strong><span>${rich(b.desc)}</span><small>${rich(b.vp)}</small></span>`;
}
function setup() {
  const ready = me.ready,
    n = opening.keep.length + opening.food.length,
    can = n === 5 && opening.bonus;
  main.innerHTML = `<section class="setup"><div class="sectionTitle"><div><small>Before round one</small><h2>${ready ? 'Your starting hand' : 'Choose your starting hand'}</h2></div>${btn('goals', 'Round goals ' + svg('arrow'), 'quiet')}</div>
 <p>${
   ready
     ? 'Waiting for ' +
       r.players
         .filter((p) => !p.ready)
         .map((p) => esc(p.name))
         .join(', ') +
       '.'
     : 'Keep five birds and food combined. For each bird you keep, give up one food.'
 }</p>
 <div class="starting">${me.hand.map((id) => `<div class="pick">${btn((ready ? 'info:' : 'keep:') + id, card(id, true), 'bare ' + (ready || opening.keep.includes(id) ? 'selected' : ''))}${ready ? '' : btn('info:' + id, 'Details', 'link')}</div>`).join('')}</div>
 <div class="startbottom"><div><h3>Food to keep</h3><div class="foodpick">${food
   .filter((f) => !ready || me.food[f])
   .map((f) =>
     btn(
       'food:' + f,
       icon(f) + `<small>${cap(f)}</small>`,
       'option ' + (ready || opening.food.includes(f) ? 'selected' : ''),
       ready,
     ),
   )
   .join('')}</div>${r.nectar ? '<p>Plus one ' + icon('nectar') + ' nectar.</p>' : ''}</div>
 <div><h3>${ready ? 'Your bonus' : 'Choose one bonus'}</h3><div class="two">${me.bonus.map((id) => btn((ready ? 'info:' : 'bonus:') + id, bonusCard(id), 'bare ' + (ready || opening.bonus === id ? 'selected' : ''))).join('')}</div></div></div>
 <div class="confirm"><span>${ready ? svg('check') + ' Ready' : `<strong>${n} / 5</strong> · ${n > 5 ? 'Give up ' + (n - 5) + ' more' : n < 5 ? 'Choose ' + (5 - n) + ' more' : opening.bonus ? 'Hand complete' : 'Choose a bonus'}`}</span>${ready ? btn('goals', 'See goals', 'outline') : btn('ready', 'Confirm hand ' + svg('check'), 'primary', !can)}</div></section>`;
}

const prompts: Record<string, string> = {
  habitatDraw: 'Choose a face-up bird',
  steal: 'Choose food and player',
  emptyRow: 'Choose an empty habitat',
  countPlayer: 'Choose a player',
  tuckFood: 'Spend food to tuck a card',
  tuckMany: 'Tuck a bird',
  benefit: 'Choose one benefit',
  gift: 'Accept the shared benefit?',
  action: 'Choose an action',
  extra: 'Play another bird',
  power: 'Use this power?',
  feed: 'Choose food',
  allFood: 'Take matching food',
  egg: 'Choose a nest',
  draw: 'Draw a bird',
  pool: 'Draw for the group',
  draft: 'Keep one bird',
  tradeCard: 'Discard a bird for one more die?',
  tradeEgg: 'Spend an egg for one more card?',
  tradeFood: 'Spend food for one more egg?',
  discard: 'Discard a bird',
  tuck: 'Tuck a bird from your hand',
  spendEgg: 'Choose an egg to spend',
  trade: 'Choose food to trade',
  payTuck: 'Pay to tuck two cards',
  supply: 'Choose food from the supply',
  store: 'Cache or keep?',
  bonus: 'Keep one bonus',
  move: 'Choose a new habitat',
  repeat: 'Repeat a power',
  first: 'Who chooses first?',
  timing: 'Choose the next power',
  assist: 'Resolve the printed power',
  invite: 'Choose a player',
  share: 'Choose food for everyone',
  cache: 'Choose food to cache',
  spend: 'Spend food',
  target: 'Choose a bird',
  hummer: 'Hummingbirds',
  tuckHand: 'Tuck from hand',
  removeEgg: 'Spend an egg',
  loseBonus: 'Discard a bonus',
};
const cardOps = [
  'habitatDraw',
  'tuckMany',
  'draft',
  'tradeCard',
  'discard',
  'tuck',
  'repeat',
  'timing',
  'bonus',
  'tuckHand',
  'loseBonus',
];
function playerStrip() {
  return `<div class="strip"><div class="players">${r.players.map((p, i) => btn('view:' + i, `${dot(i)}${esc(p.name)}${i === r.first ? '<span title="First player" class="first">★</span>' : ''}${i === r.me ? ' · You' : ''} <small title="Action cubes left">${p.cubes} ◆</small>`, 'seat ' + (i === view ? 'active ' : '') + (i === r.actor ? 'acting' : ''))).join('')}</div>
 ${btn('goals', `<b>Round ${r.round} / 4</b> <span>${goalName(r.tiles[r.round - 1])}</span> ›`, 'goal')}</div>`;
}
function supply(p: Player) {
  return `<div class="supply">${Object.entries(p.food)
    .map(([f, n]) => `<span data-food="${f}" class="${n ? '' : 'empty'}">${icon(f)}${n}</span>`)
    .join('')}</div>`;
}
function mat() {
  const p = r.players[view],
    self = view === r.me;
  const act = self && mine() && op() === 'action';
  const counts = [3, 0, 1, 2]
    .map((j) =>
      p.actions[j]
        ? `<span class="track track${j}" title="${actions[j]} · ${p.actions[j]} actions">${Array(p.actions[j]).fill(dot(view)).join('')}</span>`
        : '',
    )
    .join('');
  let html = `<div class="resources">${supply(p)}${self ? btn('bonuses', icon('bonus_cards') + ' Bonuses · ' + me.bonus.length, 'quiet') : btn('view:' + r.me, 'My mat →', 'quiet')}</div>
 <div class="mat" aria-label="${esc(p.name)}’s player mat">${boardHeader()}${btn('birdList', playLabel, 'playSpot', !act)}`;
  for (let j = 0; j < 3; j++) {
    const ids = p.rows[j];
    html += `<div class="band row${j}">${btn('choose:' + j, rowLabel(j, actions[j]), 'rowName', !act)}
 ${Array.from({ length: 5 }, (_, k) => {
   const id = ids[k];
   if (id && k && ids[k - 1] === id) return '';
   if (!id)
     return btn(
       'choose:' + j,
       benefit(j, k, actions[j]),
       'space ' + (k === ids.length && act ? 'lit' : ''),
       !act || k !== ids.length,
     );
   const pick =
     self && allowed(id) && ['egg', 'spendEgg', 'tradeEgg', 'target', 'removeEgg'].includes(op());
   return `<button data-placed="${id}" data-a="${pick ? 'choose' : 'info'}:${id}" class="bare placed ${ids[k + 1] === id ? 'sideways' : ''} ${pick ? 'lit' : ''} ${r.task?.[1] === id ? 'source' : ''}">${card(id, false, p.mat[id])}</button>`;
 }).join(
   '',
 )}${btn('choose:' + j, benefit(j, 5, actions[j]), 'space finalSpace ' + (ids.length === 5 && act ? 'lit' : ''), !act || ids.length !== 5)}</div>`;
  }
  return (
    html +
    `${counts}</div>${
      p.tracks
        ? `<p>${Object.entries(p.tracks)
            .map(([k, v]) => icon(k) + v)
            .join(
              ' ',
            )} ${p.hummers?.map((h) => esc(h['Common name']) + ' · ' + esc(h.Benefit)).join(', ')}</p>`
        : ''
    }`
  );
}
function decision() {
  const [task, b, a] = r.task;
  const active = mine();
  const title = active
    ? prompts[task] +
      (r.remaining > 1 && ['feed', 'draw', 'egg', 'supply', 'pool'].includes(task)
        ? ' · ' + r.remaining + ' left'
        : '')
    : esc(r.players[r.actor].name) + ' is choosing';
  let content = '';
  if (b)
    content = btn(
      'info:' + b,
      `${art(b)}<span><strong>${esc(birds[b].name)}</strong>${powerText(birds[b])}</span>`,
      'sourceCard',
    );
  if (!active)
    content += `<p>${task === 'action' ? 'You can look at cards and other players’ mats while you wait.' : prompts[task]}</p>`;
  else if (task === 'action') {
    content = `<div class="actionGrid">${[3, 0, 1, 2]
      .map((j) => {
        const n = me.rows[j]?.length || 0;
        const count = Math.floor(n / 2) + (j === 1 ? 2 : 1);
        return btn(
          j === 3 ? 'birdList' : 'choose:' + j,
          icon(rows[j] || 'play_a_bird') +
            `<span>${actions[j]}<small>${j === 3 ? me.cards + ' in hand' : count + ' ' + ['food', 'egg' + (count > 1 ? 's' : ''), 'card' + (count > 1 ? 's' : '')][j] + (n % 2 ? ' + trade' : '')}</small></span>`,
          'action',
          j === 3 && !me.cards,
        );
      })
      .join('')}</div>`;
  } else {
    if (['feed', 'allFood'].includes(task))
      content += '<p>Pick a die below. A split face gives you one food.</p>';
    if (['draw', 'pool'].includes(task))
      content += '<p>Choose a face-up bird or draw from the deck below.</p>';
    if (task === 'assist') content += '<p>Apply only the effects on this card, then finish.</p>';
    if (task === 'extra' && a !== null) content += '<p>Choose a bird for your ' + rows[a] + '.</p>';
    content += `<div class="choices ${task === 'assist' ? 'tools' : ''}">${Object.entries(r.choices)
      .map(([key, label]) => {
        if (key.includes(':') || key === 'deck' || (['draw', 'pool'].includes(task) && birds[+key]))
          return '';
        if (cardOps.includes(task) && +key)
          return btn(
            'info:' + key,
            (birds[+key] ? art(+key) : icon('bonus_cards')) + esc(label),
            'choice preview',
          );
        return btn(
          key === 'play' ? 'birdList' : 'choose:' + key,
          ['first', 'invite', 'steal', 'countPlayer'].includes(task) ? esc(label) : rich(label),
          'choice ' + (key === 'skip' ? 'pass' : ''),
        );
      })
      .join('')}</div>`;
  }
  const feedback = `<div class="recent">${svg('history')}<span>${rich(r.log[0])}</span></div>`;
  return `<section class="decision ${active ? '' : 'waiting'}"><small>${active ? (r.turn === r.me ? 'Your turn' : 'Your decision') : 'At the table'}</small><h2 aria-live="polite">${title}</h2>${content}${feedback}</section>`;
}
function feeder() {
  const choosing = mine() && ['feed', 'allFood'].includes(op());
  return `<div class="feeder"><div class="sectionTitle"><h3>Birdfeeder</h3><small>${5 - r.dice.length} outside</small></div><div class="dice">${r.dice
    .map(
      (face, i) =>
        `<div class="die">${face
          .split('/')
          .map((f) =>
            choosing
              ? btn('choose:' + i + ':' + f, icon(f), 'face', !allowed(i + ':' + f))
              : icon(f),
          )
          .join('<i>/</i>')}</div>`,
    )
    .join('')}</div></div>`;
}
function tray() {
  const active = mine() && ['draw', 'pool'].includes(op());
  return `<div class="tray"><div class="sectionTitle"><h3>Bird tray</h3>${btn('choose:deck', icon('card') + ' ' + (active ? 'Draw · ' : 'Deck · ') + r.left, 'deck', !active || !allowed('deck'))}</div>
 <div class="traycards">${[0, 1, 2].map((k) => (r.tray[k] ? btn('info:' + r.tray[k], card(r.tray[k]), 'bare ' + (active ? 'lit' : '')) : '<div class="vacant">Refills at turn end</div>')).join('')}</div></div>`;
}
function hand() {
  return `<section class="hand"><div class="sectionTitle"><h3>Your hand · ${me.cards}</h3>${btn('birdList', 'View all ›', 'link', !me.cards)}</div><div class="scroll">${me.hand.map((id) => btn('info:' + id, card(id), 'bare ' + (allowed(id) && cardOps.includes(op()) ? 'lit' : ''))).join('') || '<p>Draw cards from the wetland to add birds to your hand.</p>'}</div></section>`;
}
function board() {
  const over = r.phase === 'over';
  main.innerHTML =
    playerStrip() +
    `<div class="board"><div class="left">${mat()}</div>${over ? `<div class="decision">${btn('score', 'Final scores', 'primary large')}</div>` : decision() + feeder() + tray()}${hand()}<div class="last">${btn('log', svg('history') + ' Table history', 'quiet')}${btn('discard', 'Discards · ' + r.discard.length, 'quiet')}</div></div>`;
  if (over && view === r.me) score();
}
function render() {
  if (r.phase === 'lobby') return lobby();
  document.body.classList.remove('front');
  top(true);
  document.title = (mine() ? 'Your turn · ' : '') + 'Wingspan';
  if (r.phase === 'setup') setup();
  else board();
}
function score() {
  const ps = r.players;
  open(
    r.winners.map((i) => esc(ps[i].name)).join(' & ') + (r.winners.length > 1 ? ' tie' : ' wins'),
    `<div class="scroll"><table><thead><tr><th></th>${ps.map((p, i) => `<th>${dot(i)} ${esc(p.name)}</th>`).join('')}</tr></thead><tbody>${Object.keys(
      me.score,
    )
      .map((k) => `<tr><th>${k}</th>${ps.map((p) => `<td>${p.score[k]}</td>`).join('')}</tr>`)
      .join('')}</tbody></table></div>
 <p>Unused food breaks ties. ${ps.map((p) => esc(p.name) + ' · ' + Object.values(p.food).reduce((a, b) => a + b, 0)).join(' / ')}</p>
 ${r.me ? '<p>Waiting for the host to start a rematch.</p>' : btn('rematch', 'Play again', 'primary large')}<a href="${root}" class="return">New table</a>`,
    true,
  );
}
function goalBoard() {
  open(
    'Round goals',
    `<p>${options.blue ? 'One point per item, up to five.' : 'Most items wins. Split tied places equally, rounding down. You need at least one item to score.'}</p>${r.tiles.map((id, i) => `<div class="goalrow ${i + 1 === r.round ? 'current' : ''}"><small>Round ${i + 1} ${options.blue ? '' : ` · ${4 + i} / ${1 + i} / ${i} pts`}</small><h3>${goalName(id)}</h3>${r.players.map((p, j) => `<span>${dot(j)} ${esc(p.name)} ${p.goals[i] != null ? p.goals[i] + ' pts' : i + 1 === r.round && r.phase === 'play' ? ' · ' + p.progress : ''}</span>`).join(' ')}</div>`).join('')}`,
  );
}

let row = 0,
  pay = 0,
  eggIds: number[] = [],
  ways: Payment[] = [];
function offer(id: number) {
  const b = birds[id];
  if (!me.hand.includes(id) || !mine() || !['action', 'extra'].includes(op())) return '';
  const extra = op() === 'extra' ? r.task[2] : null;
  const possible = b.rows.filter((j) => (extra == null || extra === j) && me.rows[j].length < 5);
  const replace = b.power.startsWith('Instead of paying any costs')
    ? b.rows.filter((j) => extra == null || extra === j).flatMap((j) => me.rows[j])
    : [];
  const swaps = replace.length
    ? '<h3>Or replace a bird</h3>' +
      replace.map((i) => btn('replace:' + i, esc(birds[i].name), 'outline')).join('')
    : '';
  if (!possible.length) return swaps || '<p>No open space in a compatible habitat.</p>';
  if (!possible.includes(row)) row = possible[0];
  const n = [0, 1, 1, 2, 2][me.rows[row].length];
  const targets = Object.keys(me.mat)
    .map(Number)
    .filter((j) => me.mat[j].eggs);
  const available = targets.reduce((s, j) => s + me.mat[j].eggs, 0);
  if (n && targets.length === 1 && available >= n) eggIds = Array(n).fill(targets[0]);
  ways = payments(
    b,
    me.food,
    me.hand.filter((x) => x !== id),
  );
  const token = (v: string | number) =>
    typeof v === 'number' ? 'Tuck ' + esc(birds[v].name) : icon(v);
  const can = ways.length > 0 && eggIds.length === n;
  return `<h3>Habitat</h3><div class="rowpick">${possible.map((j) => btn('row:' + j, icon(rows[j]) + ' ' + cap(rows[j]), 'option ' + (j === row ? 'selected' : ''))).join('')}</div>
 <h3>Food payment</h3>${supply(me)}
 ${ways.length && ways[pay].some((t) => t.length === 2) ? '<p class="hint">This payment trades two food for one.</p>' : ''}
 ${!ways.length ? '<p>Gather more food. Any two tokens can replace one required food.</p>' : `<div class="payopts">${ways.map((way, i) => btn('pay:' + i, way.map((pair) => pair.map(token).join(' + ')).join(' · ') || 'No food', 'option ' + (i === pay ? 'selected' : ''))).join('')}</div>`}
 ${n ? `<h3>Spend ${n} egg${n > 1 ? 's' : ''} · ${eggIds.length} selected</h3>${available < n ? '<p>Lay more eggs first.</p>' : targets.map((j) => btn('egg:' + j, esc(birds[j].name) + ' · ' + eggIds.filter((k) => k === j).length + '/' + me.mat[j].eggs, 'option ' + (eggIds.includes(j) ? 'selected' : ''))).join('')}` : ''}
 ${btn('place', 'Play in ' + rows[row] + ' ' + svg('arrow'), 'primary large', !can)}${swaps}`;
}
function info(id: number, reset = true) {
  const oldScroll = reset ? 0 : modal.scrollTop;
  const oldOptions = reset ? 0 : modal.querySelector('.payopts')?.scrollTop;
  if (reset) {
    row = -1;
    eggIds = [];
    pay = 0;
  }
  details = id;
  const b = birds[id],
    x = b || bonus[id];
  const titles: Record<string, string> = {
    habitatDraw: 'Draw this bird',
    tuckMany: 'Tuck this bird',
    draw: 'Draw this bird',
    pool: 'Add to draft',
    draft: 'Keep this bird',
    tradeCard: 'Discard for one die',
    discard: 'Discard',
    tuck: 'Tuck this bird',
    repeat: 'Repeat power',
    bonus: 'Keep this bonus',
    timing: 'Activate',
    loseBonus: 'Discard bonus',
    tuckHand: 'Tuck this bird',
  };
  const release =
    mine() && [76, 115].includes(id) && me.mat[id]?.cache.includes('seed')
      ? btn('release:' + id, 'Return cached seed to supply', 'outline')
      : '';
  const action =
    allowed(id) && titles[op()] ? btn('choose:' + id, titles[op()], 'primary large') : '';
  const m = b && r.players.find((p) => p.mat[id])?.mat[id];
  const plate = credits[id];
  const license = plate?.licence as Record<string, string> | undefined;
  const credit = plate
    ? `<details><summary>Illustration credit</summary><p>${esc(plate.artist)}, <em>${esc(plate.work)}</em>, ${esc(plate.year)}. ${esc(plate.scan || plate.source)}. <a href="${esc(plate.page)}" target="_blank" rel="noreferrer">Source</a>${license ? ` · Adapted from ${esc(license.author)} · <a href="${esc(license.url)}" target="_blank" rel="noreferrer">${esc(license.name)} ${esc(license.version)}</a>` : ''}</p></details>`
    : '';
  open(
    esc(x.name),
    `<div class="inspection"><div>${b ? card(id, true) : bonusCard(id)}${b ? `<p class="fact">${esc(b.fact)}</p>` : ''}</div><div><small>${x.set === 'core' ? (b?.swift ? 'Swift Start' : 'Base game') : packs[x.set] + (x.set.startsWith('promo') ? ' promo' : '')}</small>
 ${b ? `<p>${b.rows.map((j) => cap(rows[j])).join(' / ')} · ${b.nest === 'wild' ? 'Wild' : cap(b.nest)} nest · ${b.limit} egg capacity</p>${m ? `<p>${m.eggs} eggs · ${m.cache.length} cached · ${m.tuck} tucked</p>` : ''}` : `<p>${rich(bonus[id].help)}</p>`}
 ${action}${release}${b ? offer(id) : ''}
 ${notes[id] ? `<details><summary>Card notes & rulings</summary><div class="notes">${rich(notes[id])}</div></details>` : ''}${credit}</div></div>`,
    true,
  );
  if (oldScroll) modal.scrollTop = oldScroll;
  if (oldOptions && modal.querySelector('.payopts'))
    modal.querySelector('.payopts')!.scrollTop = oldOptions;
}
function list(title: string, ids: number[]) {
  open(
    title,
    `<div class="gallery">${ids.map((id) => btn('info:' + id, birds[id] ? card(id, true) : bonusCard(id) + `<small>${me.bonusScores[id] || 0} points now</small>`, 'bare')).join('') || 'No cards yet.'}</div>`,
    true,
  );
}
function help() {
  open(
    'How to play',
    `<img class="tableArt" alt="The Wingspan table" src="${root}table.png"><p>Build a wildlife preserve over four rounds. Each cube gives you one action. You start with eight cubes and use one fewer each round.</p>
 <h3>Start your collection</h3><p>Keep five birds and food combined, plus one bonus card. Try keeping two birds and three matching food. Check the goals before you choose.</p>
 ${[3, 0, 1, 2].map((j) => `<h3>${icon(rows[j] || 'play_a_bird')} ${actions[j]}</h3><p>${['Take one food per die. Choose either food on a split face. You may reroll when all remaining faces match. An empty feeder refills automatically.', 'Place eggs on any birds with room. The number next to the egg on a card is its capacity. A star nest matches any nest type.', 'Take face-up birds or draw from the deck. The tray refills after the turn. At round end all three birds are replaced.', 'Select a bird in your hand, choose a habitat and pay the printed food. A slash gives a choice. Any two food can replace one. Columns 2–3 also cost one egg, columns 4–5 cost two.'][j]}</p>`).join('')}
 <h3>Reading the table</h3><p>★ marks the first player. ◆ counts actions left. Tap a name to inspect that player’s mat. Tap a card to read its power and rulings. A gold outline marks a card you can use.</p><h3>Bird powers</h3><p>Take the leftmost uncovered benefit in the habitat. Use the extra trade if you wish, then activate brown powers from right to left. White powers trigger when played. Pink powers react once between your turns. All are optional.</p>
 <h3>Scoring</h3><p>Add bird points, bonuses, round goals, eggs, cached food and tucked cards. Each egg, cache and tucked card scores one. Most points wins, then most unused food. Remaining ties share the win.</p>
 <p class="hint">Private tables last 48 hours after the last move. Reopen the invite in the same browser to resume.</p>${btn('credits', 'Art & credits', 'link')}`,
  );
}
function toggle<T>(arr: T[], x: T) {
  const i = arr.indexOf(x);
  if (i < 0) arr.push(x);
  else arr.splice(i, 1);
}
function choose(value: string, extra = {}) {
  if (allowed(value)) void api('choose', { value, ...extra });
}
document.addEventListener('submit', (e) => {
  e.preventDefault();
  nickname = document.querySelector<HTMLInputElement>('#name')!.value.trim();
  if (nickname) void api(joining ? 'join' : 'create', { name: nickname, ...options });
  else notice('Enter your name first.');
});
document.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement;
  if (el.id === 'name') nickname = el.value;
  if (el.type === 'checkbox') toggle(editing.packs, el.value);
});
document.addEventListener('click', async (e) => {
  const el = (e.target as Element).closest('button');
  if (!el || busy) return;
  if (!muted && window.AudioContext) {
    context ??= new AudioContext();
    void context.resume();
    cue();
  }
  if (!el.dataset.a) return;
  const [cmd, ...rest] = el.dataset.a.split(':'),
    v = rest.join(':'),
    id = +v;
  switch (cmd) {
    case 'sound':
      muted = !muted;
      localStorage.setItem('wing.sound', muted ? 'off' : 'on');
      top(!!r && r.phase !== 'lobby');
      notice(muted ? 'Sound off' : 'Sound on');
      break;
    case 'close':
      modal.close();
      break;
    case 'help':
      help();
      break;
    case 'credits':
      open(
        'Art & credits',
        `<p>Wingspan was designed by Elizabeth Hargrave and illustrated by Natalia Rojas, Ana Maria Martinez Jaramillo and Beth Sobel.</p><p>Wingspan is a trademark of Stonemaier LLC. © 2019 Stonemaier LLC. All rights reserved.</p><p>Bird illustrations, icons, card data and notes from the supplied Wingsearch collection. Historical plates have been adapted for the cards.</p><p><a href="${root}credits.json" target="_blank">Full source and license records</a></p>`,
      );
      break;
    case 'settings':
      editing = { ...options, packs: [...options.packs] };
      settings();
      break;
    case 'blue':
      editing.blue = !!id;
      settings();
      break;
    case 'save':
      if (r) void api('settings', editing);
      else {
        options = editing;
        modal.close();
        landing();
      }
      break;
    case 'copy':
      try {
        await navigator.clipboard.writeText(location.href);
        notice('Invite link copied');
      } catch {
        open('Invite link', `<input readonly value="${esc(location.href)}">`);
        modal.querySelector('input')!.select();
      }
      break;
    case 'remove':
      void api('remove', { index: id });
      break;
    case 'start':
    case 'rematch':
      void api(cmd);
      break;
    case 'keep':
    case 'food':
    case 'bonus': {
      const scroll = main.querySelector('.starting')!.scrollLeft;
      if (cmd === 'keep') toggle(opening.keep, id);
      else if (cmd === 'food') toggle(opening.food, v);
      else opening.bonus = id;
      setup();
      main.querySelector('.starting')!.scrollLeft = scroll;
      break;
    }
    case 'ready':
      void api('keep', opening);
      break;
    case 'goals':
      goalBoard();
      break;
    case 'view':
      view = id;
      board();
      break;
    case 'info':
      info(id);
      break;
    case 'bonuses':
      list('Your bonuses', me.bonus);
      break;
    case 'birdList':
      list('Your hand', me.hand);
      break;
    case 'row':
      eggIds = [];
      row = id;
      info(details, false);
      break;
    case 'pay':
      pay = id;
      info(details, false);
      break;
    case 'egg': {
      const n = [0, 1, 1, 2, 2][me.rows[row].length];
      if (eggIds.filter((x) => x === id).length === me.mat[id].eggs)
        eggIds = eggIds.filter((x) => x !== id);
      else {
        if (eggIds.length >= n) eggIds.shift();
        eggIds.push(id);
      }
      info(details, false);
      break;
    }
    case 'place':
    case 'replace':
      choose(op() === 'extra' ? 'play' : '3', {
        bird: details,
        row: cmd === 'place' ? row : me.rows.findIndex((a) => a.includes(id)),
        eggs: eggIds,
        paid: ways[pay],
        replace: cmd === 'replace' ? id : null,
      });
      break;
    case 'release':
      void api('release', { bird: id });
      break;
    case 'choose':
      if (
        op() === 'action' &&
        v === '1' &&
        !Object.entries(me.mat).some(([key, m]) => birds[+key].limit > m.eggs) &&
        !me.rows[1].some((k) => birds[k].color === 'brown')
      ) {
        open(
          'No empty nests',
          `<p>You have no space for eggs and no grassland powers to use. This will spend one action cube.</p>${btn('close', 'Go back', 'primary')} ${btn('emptyEgg', 'Spend cube anyway', 'outline')}`,
        );
        break;
      }
      choose(v);
      break;
    case 'emptyEgg':
      choose('1');
      break;
    case 'score':
      score();
      break;
    case 'log':
      open(
        'Table history',
        btn('discard', 'Discard pile · ' + (r.discard?.length || 0), 'outline') +
          r.log.map((s) => `<p class="event">${rich(s)}</p>`).join(''),
      );
      break;
    case 'discard':
      list('Discard pile', r.discard || []);
      break;
  }
});
async function init() {
  const load = async (s: string) => (await fetch(root + s + '.json')).json();
  ({ birds, bonus, packs, goals } = await load('catalog'));
  if (roomId && !/^[a-f0-9]{32}$/.test(roomId)) {
    roomId = '';
    notice('Invalid invitation. Ask the host for the full link.');
  }
  if (roomId) void api('poll');
  else landing();
  void load('notes').then((v) => (notes = v));
  void load('credits').then((v) => (credits = v.plates));
  setInterval(() => {
    if (roomId && !joining && !document.hidden) void api('poll');
  }, 1450);
  document.addEventListener('visibilitychange', () => {
    if (roomId && !document.hidden) void api('poll');
  });
}
void init().catch(
  () => (main.innerHTML = '<p class="loading">Could not load the bird deck. Refresh to retry.</p>'),
);

const goalNames: Record<number, string> = {
  2000: 'Forest birds',
  2001: 'Grassland birds',
  2002: 'Wetland birds',
  2003: 'Birds in one row',
  2004: 'Birds with no eggs',
  2005: 'Birds worth 5+ points',
  2006: 'Birds with tucked cards',
  2007: 'Bowl nests with eggs',
  2008: 'Bird cards in hand',
  2009: 'Cavity nests with eggs',
  2010: 'Eggs in bowl nests',
  2011: 'Eggs in cavity nests',
  2012: 'Eggs in the forest',
  2013: 'Eggs in the grassland',
  2014: 'Eggs in ground nests',
  2015: 'Eggs in platform nests',
  2016: 'Eggs in the wetland',
  2017: 'Ground nests with eggs',
  2018: 'Platform nests with eggs',
  2019: 'Food in your supply',
  2020: 'Birds with brown powers',
  2021: 'Filled columns',
  2022: 'Food cost of played birds',
  2023: 'Egg sets · one per habitat',
  2024: 'Total birds',
  2025: 'White or no powers',
  2026: 'Play a bird actions',
  2027: 'Beaks pointing left',
  2028: 'Beaks pointing right',
  2029: 'Birds worth 0–3 points',
  2030: 'Fruit and seed in food costs',
  2031: 'Invertebrates in food costs',
  2032: 'Rodents and fish in food costs',
  2033: 'No goal',
  2046: 'Birds with even scores',
  2047: 'Birds with odd scores',
  2048: 'Different bird scores',
  2050: 'Total egg capacity',
};
function goalName(id: number) {
  return goalNames[id] || rich(goals[id]);
}
function illustrateMove(prev: Room) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) return;
  const flash = (query: string) => {
    const target = document.querySelector(query);
    target?.animate([{ scale: 1 }, { scale: 1.13, filter: 'brightness(1.12)' }, { scale: 1 }], {
      duration: 440,
      easing: 'ease-out',
    });
  };
  const p = r.players[view],
    old = prev.players[view];
  if (!old) return;
  for (const f of Object.keys(p.food))
    if (p.food[f] !== old.food[f]) flash(`.resources [data-food="${f}"]`);
  for (const [id, m] of Object.entries(p.mat)) {
    if (
      old.mat[+id] &&
      (m.eggs !== old.mat[+id].eggs ||
        m.tuck !== old.mat[+id].tuck ||
        m.cache.length !== old.mat[+id].cache.length)
    )
      flash(`[data-placed="${id}"] .markers`);
  }
  const before = prev.players[r.me];
  if (me.cards > before.cards) {
    const scroller = document.querySelector('.hand .scroll')!;
    scroller.scrollLeft = scroller.scrollWidth;
    document.querySelector('.hand .bare:last-child')?.classList.add('arrive');
  }
  if (prev.actor !== r.actor) flash('.seat.acting');
  if (r.round !== prev.round) flash('.goal');
}
