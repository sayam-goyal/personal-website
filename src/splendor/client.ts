import { duelBoard, bindDuel } from './duel';
import {
  chooseTimer,
  clockFields,
  clockInput,
  clockSummary,
  seatClock,
  syncClock,
  turnClock,
} from './clocks';
import {
  brandOf,
  duelGuide,
  edition,
  editions,
  expansionGuide,
  forgersGuide,
  marvelGuide,
  picker,
  wildsGuide,
} from './editions';
import { selectCatalog } from './data';
import { bonusText, isMarvel, isWilds, toneName } from './art';
import { prepareEffects } from './effects';
import { expansions, interrupts, wantsThird } from './expansions';
import { bindTilt } from './tilt';
import { hasModules, moduleFields, moduleInput, moduleSummary } from './modules';
import { latest, history, usingGems } from './moves';
import { unlockSound, playSound, soundEnabled, setSound } from './sound';
import { syncMotion } from './fx';
import { cardById, nobleById } from './data';
import { wilds } from './wilds';
import type { Addon, Host } from './addon';
import { gems, colors, type Color, type Tokens, type Room, type Player } from './types';
import { card, noble, chip, costs, gem, crest, escape, total } from './art';

const addons: Record<string, Addon> = { sun: expansions, silk: expansions, wilds };
const addon = () => addons[room?.variant ?? ''] as Addon | undefined;
const isDuel = (r: Room) => r.variant === 'duel' || r.variant === 'forgers';

const app = document.querySelector<HTMLElement>('#app')!;
const dialog = document.querySelector('dialog')!;
const notice = document.querySelector<HTMLElement>('#notice')!;
const roomId = location.hash.slice(1);
const valid = /^[0-9a-f]{32}$/.test(roomId);
const newKey = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
const token = (valid && localStorage.getItem('seat:' + roomId)) || newKey();
let room: Room | undefined;
let first = 0;
let selected: Color[] = [];
let pending = false;
let polling = false;
let generation = 0;
let timeout: number;
const mine = () => room!.players[room!.me];
const myTurn = () => room!.me === room!.turn;
const canPlay = () => myTurn() && room!.phase === 'play';
// A trading post can also hand out a single gem after a purchase.
const canPick = () => canPlay() || (myTurn() && room!.phase === 'gift');
const disabled = (value: boolean) => (value ? 'disabled' : '');
const plural = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;
const nameOf = (i: number) => escape(room!.players[i].name);
const action = (label: string, value: string, primary = false, off = false) =>
  `<button class="${primary ? 'primary' : 'secondary'}" data-action="${value}" ${disabled(off)}>${label}</button>`;

function notify(message: string, persist = false) {
  clearTimeout(timeout);
  notice.textContent = message;
  if (!persist) timeout = window.setTimeout(() => (notice.textContent = ''), 3500);
}

function show(title: string, body: string) {
  // Adjusting a payment redraws the dialog, so put the keyboard back where it was.
  const key = dialog.contains(document.activeElement)
    ? (document.activeElement as HTMLElement).dataset.do
    : undefined;
  dialog.innerHTML = `<div class="dialoghead"><h2 id="dialog-title">${title}</h2>${room && myTurn() && room.phase !== 'lobby' ? turnClock(room) : ''}<button class="close" aria-label="Close" data-action="close">×</button></div>${body}`;
  if (!dialog.open) dialog.showModal();
  if (key) dialog.querySelector<HTMLElement>(`[data-do="${key}"]`)?.focus({ preventScroll: true });
}

const settingsButton = `<button class="secondary settings" data-action="settings" aria-label="Settings" title="Settings">
<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round">
  <path d="M3 6h3m5 0h10M3 12h11m5 0h2M3 18h5m5 0h8"/>
  <circle cx="8.5" cy="6" r="2.4"/><circle cx="16.5" cy="12" r="2.4"/><circle cx="10.5" cy="18" r="2.4"/>
</svg></button>`;

function settings() {
  show(
    'Settings',
    `<label class="preference">Move labels
    <select id="move-labels"><option value="colors">Colors</option><option value="gems" ${usingGems() ? 'selected' : ''}>Gems</option></select>
    </label><p class="example"></p>
    <label class="preference">Animations
    <select id="motion"><option value="system">Use device setting</option><option value="on">On</option><option value="off">Off</option></select></label>
    <label class="preference">Sound effects<input id="sound" type="checkbox" role="switch" ${soundEnabled() ? 'checked' : ''}></label>
    <p>Saved in this browser for all your tables.</p>${action('Done', 'close', true)}`,
  );
  const sample = () =>
    (dialog.querySelector('.example')!.textContent = usingGems()
      ? 'Took ruby, sapphire, onyx'
      : 'Took red, blue, black');
  sample();
  const labels = dialog.querySelector<HTMLSelectElement>('#move-labels')!;
  labels.onchange = () => {
    localStorage.setItem('splendor.names', labels.value);
    sample();
    const last = app.querySelector('.latest');
    if (last && room) last.innerHTML = latest(room);
  };
  const motion = dialog.querySelector<HTMLSelectElement>('#motion')!;
  motion.value = localStorage.getItem('splendor.motion') || 'system';
  motion.onchange = () => {
    localStorage.setItem('splendor.motion', motion.value);
    syncMotion();
  };
  const sounds = dialog.querySelector<HTMLInputElement>('#sound')!;
  sounds.onchange = () => setSound(sounds.checked);
}

function instructions() {
  const variant = document.body.dataset.game ?? 'classic';
  const guide: Record<string, string> = {
    duel: duelGuide,
    forgers: forgersGuide,
    marvel: marvelGuide,
    wilds: wildsGuide,
  };
  if (guide[variant]) return show(edition(variant)[0], guide[variant]);
  // An invitation page has no switches yet, so describe the whole box.
  const shown = moduleInput(variant);
  if (hasModules(variant))
    return show(
      edition(variant)[0],
      expansionGuide(variant, room?.modules ?? (shown?.length ? shown : undefined)),
    );
  show(
    'How to play',
    `<div class="guide">
    <p>Reach <strong>15 prestige</strong> to trigger the final round. The youngest player starts. Take one action per turn.</p>
    <h3>Take gems</h3><p>Choose three different colors, or one of each available color if fewer than three remain. To take two of the same color, tap it twice. The pile must start with at least four.</p>
    <h3>Reserve</h3><p>Choose a face-up card or draw privately from a deck. Take one gold if available. You may hold up to three reservations. Buy a reserved card to free its slot.</p>
    <h3>Buy</h3><p>Select a market card or one of your reservations. The top gem gives a permanent discount of one on future purchases. The number at the top is prestige. Colored circles show the full price. A gold border marks cards you can afford. Gold replaces any gem.</p>
    <h3>Finish your turn</h3><p>Return any tokens over ten. If your permanent bonuses meet a noble’s requirements, they visit for three prestige. Choose one if several qualify.</p>
    <h3>Winning</h3><p>Finish the round so everyone has equal turns. Highest prestige wins, then fewest purchased cards. Any remaining ties share victory.</p>
    <small>Splendor by Marc André · Space Cowboys</small></div>`,
  );
}

function shell(body: string) {
  app.innerHTML = `<div class="welcome"><div class="help">${action('How to play', 'rules')}${settingsButton}</div>
    <div class="welcome-inner">${crest()}<h1>${isWilds() ? 'Glimmerwilds' : 'Splendor'}</h1>${body}</div></div>`;
}

function entry(join = false, variant = 'classic') {
  document.body.dataset.game = variant;
  const last = localStorage.getItem('last-table');
  shell(`<p class="subtitle">${join ? edition(variant)[0] + ' · Private invitation' : 'Private tables · Invite friends by link'}</p>
    <form class="panel entry">
    ${join ? '' : picker() + `<div id="modules">${moduleFields(variant)}</div>`}<label for="name">Your nickname</label>
    <input required id="name" name="name" autocomplete="nickname" maxlength="20" placeholder="Enter your name" value="${escape(localStorage.getItem('player-name') || '')}"/>
    ${join ? '' : clockFields()}<button class="primary">${join ? 'Join' : 'Create'} table <span>→</span></button>
    <p>${join ? 'Use the same browser to return to your seat.' : 'Share the invite link with friends to play.'}</p>
    <div class="error" role="alert"></div></form>
    ${!join && last && /^[a-f0-9]{32}$/.test(last) ? `<a href="#${last}">Return to last table →</a>` : ''}`);
}

function lobby(r: Room) {
  clearTimeout(waiting);
  if (first >= r.players.length) first = 0;
  shell(`<p class="subtitle">${edition(r.variant)[0]} · ${r.players.length} of ${edition(r.variant)[1]} seated</p>
    <section class="panel lobby">
    ${
      r.me === 0
        ? `<label class="first">Game <select id="switch-game">${Object.entries(editions)
            .map(
              ([id, [label, n]]) =>
                `<option value="${id}" ${id === (r.variant || 'classic') ? 'selected' : ''} ${disabled(n < r.players.length)}>${label}</option>`,
            )
            .join('')}</select></label>`
        : ''
    }
    ${r.me === 0 ? moduleFields(r.variant, r.modules) : moduleSummary(r.modules)}
    ${clockSummary(r)}
    ${r.players
      .map(
        (
          p,
          i,
        ) => `<div class="seat">${gem(gems[i])}<strong>${escape(p.name)}</strong><small>${i === r.me ? 'You' : ''}${!i ? ' ♛ Host' : ''}</small>
    ${!r.me && i ? `<button data-remove="${i}" title="Remove player" aria-label="Remove ${nameOf(i)}">×</button>` : ''}</div>`,
      )
      .join('')}
    ${r.players.length < edition(r.variant)[1] ? action('Copy invite link', 'copy', r.players.length === 1) : ''}
    ${
      r.me === 0 && r.players.length > 1
        ? `<label class="first">Goes first <select id="first">${r.players.map((p, i) => `<option value="${i}" ${i === first ? 'selected' : ''}>${escape(p.name)}</option>`).join('')}<option value="-1" ${first < 0 ? 'selected' : ''}>Random</option></select></label>${action('Start game', 'start', true)}`
        : `<p>${r.me === 0 ? 'Waiting for at least one friend…' : 'Waiting for the host to start…'}</p>`
    }</section>
    <a href="./">Back to home</a>`);
}

function payment(id: number) {
  const cost = cardById(id).cost;
  const { bonuses, tokens } = mine();
  const pieces: Color[] = [];
  for (const c of gems) {
    const due = Math.max(0, cost[c] - bonuses[c]);
    for (let i = 0; i < due; i++) pieces.push(i < tokens[c] ? c : 'gold');
  }
  // Rare creatures ask for a moon charm outright, whatever bonuses you have.
  return pieces.concat(Array<Color>(cost.gold ?? 0).fill('gold'));
}
const count = (pieces: Color[], c: Color) => pieces.filter((x) => x === c).length;
const affordable = (id: number) => count(payment(id), 'gold') <= mine().tokens.gold;
// Some expansions count cards rather than bonuses toward a noble.
const toward = () => addon()?.counts?.(mine()) ?? mine().bonuses;
const eligible = (id: number) => gems.every((c) => toward()[c] >= nobleById(id).requirement[c]);

function playerPanel(p: Player, i: number) {
  const r = room!;
  const active = r.phase !== 'over' && i === r.turn;
  const own = i === r.me;
  return `<section data-seat="${i}" class="player ${own ? 'own' : ''} ${active ? 'active' : ''}">
    <button class="who" data-player="${i}"><span class="dot"></span>
    <strong>${nameOf(i)}${own ? ' <small>(you)</small>' : ''}</strong>
    ${seatClock(r, i)}<span title="Reserved cards" class="hand">${p.reserved.length} <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" aria-label="reserved"><rect x="6" y="3" height="12" width="8" rx="1.5"/><path d="M4 13H2V1H10"/></svg></span>
    <b title="Prestige">${p.score} <small>${addon() ? addon()!.goal(r) : isMarvel() ? '/ 16' : '/ 15'}</small></b></button>
    ${addon()?.panel(r, p, own) ?? ''}
    ${isMarvel() ? `<div class="quest"><span>${p.avengers || 0} A ${p.assemble ? '· Assemble +3' : ''}</span><span>${gems.filter((c) => p.bonuses[c]).length}/5 colors</span><span class="${p.time ? 'lit' : ''}">${p.time ? '◆' : '◇'} Time</span></div>` : ''}
    <div class="inventory"><span></span>${colors.map((c) => gem(c)).join('')}
    <small>Tokens</small>${colors.map((c) => `<span data-token="${c}" class="${!p.tokens[c] ? 'zero' : ''}">${p.tokens[c]}</span>`).join('')}
    <small>Bonus</small>${gems.map((c) => `<span data-bonus="${c}" class="${!p.bonuses[c] ? 'zero' : ''}">${p.bonuses[c]}</span>`).join('')}<span class="zero">–</span></div>
    ${own && p.reserved.length ? `<div class="reserved">${p.reserved.map((id) => card(id!, addon()?.affordable?.(r, id!) ?? affordable(id!))).join('')}</div>` : ''}</section>`;
}

function market(r: Room) {
  return `<section class="market">
    <div class="nobles">${r.nobles.map(noble).join('') || '<small>All claimed</small>'}</div>
    ${[2, 1, 0]
      .map(
        (i) => `<div class="tier">
    <button data-tier="${i + 1}" class="deck d${i}" ${disabled(!r.decks[i])} aria-label="Reserve from level ${i + 1}, ${r.decks[i]} left">
    <strong>${['I', 'II', 'III'][i]}</strong><small>${r.decks[i]} left</small></button>
    ${r.market[i].map((id) => (id === null ? '<div class="empty"></div>' : card(id, affordable(id)))).join('')}</div>`,
      )
      .join('')}
  </section>`;
}

function table(r: Room) {
  clearTimeout(waiting);
  const duel = isDuel(r);
  const extra = addon();
  const over = r.phase === 'over';
  const returning = myTurn() && r.phase === 'return';
  const choosing = myTurn() && r.phase === 'noble' && !extra;
  const pendingHint = !over && extra ? extra.hint(r, myTurn()) : '';
  const status = over ? 'Game over' : myTurn() ? 'Your turn' : nameOf(r.turn) + '’s turn';
  const last = latest(r);
  const hint = duel
    ? ''
    : pendingHint
      ? pendingHint
      : returning
        ? 'Choose tokens to return'
        : choosing
          ? isMarvel()
            ? 'Choose a location'
            : 'Choose a noble'
          : last
            ? ''
            : myTurn()
              ? 'Take gems, buy or reserve a card'
              : 'Waiting for the first move';
  document.title = (over || myTurn() ? status : r.players[r.turn].name + '’s turn') + ' · Splendor';
  const header = `<div class="game">
    <header><div class="brand"><img src="./gem.svg" alt="" />${brandOf(r.variant)}</div>
    <div class="round">${over ? 'Finished' : r.final ? 'Final round' : (duel ? 'Turn ' : 'Round ') + r.round}</div>
    <nav>${action('History', 'history')}${action('Rules', 'rules')}${action('Table', 'menu')}${settingsButton}</nav></header>
    <div class="turn"><strong>${status}${turnClock(r)}</strong>${hint ? `<span>${hint}</span>` : ''}${last ? `<div class="latest" role="status">${last}</div>` : ''}${over ? action('Results', 'results', true) : ''}</div>
    `;
  if (duel) {
    app.innerHTML = header + duelBoard(r, host) + '</div>';
    bindDuel();
    bindTilt();
    if (over) soon(results);
    return;
  }
  app.innerHTML =
    header +
    `<div class="board">
    <div class="bank">${colors
      .map(
        (
          c,
        ) => `<button class="pile ${c}" data-take="${c}" aria-label="${toneName(c)}, ${r.bank[c]} available" title="${c === 'gold' ? 'Reserve to take a wild' : toneName(c)}" ${disabled(!canPick() || !r.bank[c] || c === 'gold')}>
      <span class="coin">${gem(c)}</span><b>${r.bank[c]}</b></button>`,
      )
      .join('')}</div>
    ${extra ? extra.market(r) : market(r)}
    <aside>${r.players.map(playerPanel).join('')}</aside></div>
    <div id="selection"></div></div>`;
  extra?.ready(r, host);
  bindTilt();
  if (over) soon(results);
  else if (returning) soon(() => returnTokens());
  else if (choosing)
    soon(() =>
      show(
        isMarvel() ? 'Choose a location' : 'Choose a noble',
        `<p>You qualify for more than one visit. Choose one for 3 prestige.</p><div class="options">${r.nobles
          .filter(eligible)
          .map((id) => `<div>${noble(id)}<p>${nobleById(id).name}</p></div>`)
          .join('')}</div>`,
      ),
    );
}

function results() {
  const r = room!;
  show(
    r.winners.map(nameOf).join(' &amp; ') + (r.winners.length === 1 ? ' wins!' : ' share victory!'),
    `<p>Final standings · ${isDuel(r) ? 'Turn' : 'Round'} ${r.round}</p>` +
      [...r.players]
        .sort(
          (a, b) =>
            Number(r.winners.includes(r.players.indexOf(b))) -
              Number(r.winners.includes(r.players.indexOf(a))) ||
            b.score - a.score ||
            (isWilds()
              ? b.grown!.length - a.grown!.length || b.cards.length - a.cards.length
              : a.cards.length - b.cards.length),
        )
        .map(
          (p) =>
            `<div class="seat"><strong>${escape(p.name)}</strong><small>${p.crowns !== undefined ? plural(p.crowns, 'crown') : (addon()?.note(r, p) ?? plural(p.cards.length, 'card'))}</small><b>${p.score} pts</b></div>`,
        )
        .join('') +
      (r.me === 0
        ? action('Set up a rematch', 'rematch', true)
        : '<p>The host can set up a rematch.</p>') +
      action('View board', 'close'),
  );
}

const isPair = () => selected.length > 1 && selected[0] === selected[1];
function select(c: Color) {
  if (!canPick() || c === 'gold') return;
  playSound('select');
  const bank = room!.bank;
  if (room!.phase === 'gift') selected = selected[0] === c ? [] : [c];
  else if (isPair() && c !== selected[0] && addon() && wantsThird(room!))
    selected = selected[2] === c ? selected.slice(0, 2) : [selected[0], selected[0], c];
  else if (selected.includes(c)) {
    if (selected.length === 1 && bank[c] >= 4) selected.push(c);
    else selected = selected.filter((x) => x !== c);
  } else if (selected.length === 3 || isPair()) selected = [c];
  else selected.push(c);
  drawSelection();
}

function drawSelection() {
  const gift = room!.phase === 'gift';
  const colorsLeft = gems.filter((c) => room!.bank[c] > 0);
  const target = gift ? 1 : Math.min(3, colorsLeft.length);
  const pair = isPair();
  // One trading post turns every pair into a pair plus one more color.
  const third = pair && !!addon() && wantsThird(room!) && colorsLeft.some((c) => c !== selected[0]);
  const ready = pair ? selected.length === (third ? 3 : 2) : selected.length === target;
  const hint = third
    ? 'Balkh adds one gem of another color'
    : selected.length === 1 && room!.bank[selected[0]] >= 4
      ? 'Tap again for a pair'
      : `Choose ${target - selected.length} more`;
  document.querySelectorAll<HTMLElement>('[data-take]').forEach((el) => {
    const n = count(selected, el.dataset.take as Color);
    el.classList.toggle('picked', !!n);
    el.querySelector('b')!.textContent = n ? '+' + n : String(room!.bank[el.dataset.take as Color]);
  });
  const noun = isWilds() ? 'charms' : 'gems';
  tray(
    selected.length
      ? `<div>${selected.map(gem).join('')}</div>
    <span>${ready ? 'Ready to take' : hint}</span>${action('Clear', 'clear')}${action(gift ? 'Take gem' : 'Take ' + noun, 'take', true, !ready)}`
      : gift
        ? '<span>Your trading post gives you one gem. Tap a color above.</span>'
        : '',
  );
}
// Choices wait for the animation that led to them, unless the table is redrawn first.
let hold = 0;
let waiting: number;
function soon(run: () => void) {
  clearTimeout(waiting);
  if (hold) waiting = window.setTimeout(run, hold);
  else run();
}
function tray(html: string) {
  const bar = document.querySelector('#selection');
  if (bar) bar.innerHTML = html ? `<div class="tray">${html}</div>` : '';
}

// Do not send the action, draw a private card, or advance the room until confirmed.
function propose(
  action: 'take' | 'reserve',
  data: { pieces?: Color[]; card?: number; tier?: number },
) {
  const tokens = { ...mine().tokens };
  const incoming: Color[] = data.pieces ?? (room!.bank.gold ? ['gold'] : []);
  for (const c of incoming) tokens[c]++;
  if (total(tokens) + Number(!!mine().time) <= 10) return send(action, data);
  if (room!.forts && interrupts(room!, data.tier !== undefined)) return send(action, data);
  selected = [];
  drawSelection();
  returnTokens(tokens, { action, data, incoming });
}

function returnTokens(
  tokens: Tokens = mine().tokens,
  draft?: { action: 'take' | 'reserve'; data: object; incoming: Color[] },
) {
  const excess = total(tokens) + Number(!!mine().time) - 10;
  let back: Color[] = [];
  function render() {
    show(
      'Return ' + excess + (excess === 1 ? ' token' : ' tokens'),
      `${draft ? `<p class="incoming">${draft.action === 'take' ? 'Taking' : 'Reserving a card and taking'} ${draft.incoming.map(gem).join('')}</p>` : ''}
      <p>Choose ${excess} to put back to stay at 10 tokens.${mine().time ? ' Time counts as one.' : ''}</p>
      <div class="choices">${colors
        .filter((c) => tokens[c])
        .map(
          (c) =>
            `<button data-return="${c}" aria-label="Return ${c}, ${count(back, c)} of ${tokens[c]} selected" class="${back.includes(c) ? 'chosen' : ''}">${gem(c)}${count(back, c)} / ${tokens[c]}</button>`,
        )
        .join('')}</div>
      <div class="return-controls">${draft ? action('Undo move', 'undo') : ''}${action('Clear', 'reset-return', false, !back.length)}</div>
      ${action(draft ? 'Confirm move' : 'Return selected', 'confirm-return', true, back.length !== excess)}`,
    );
    dialog.querySelectorAll<HTMLButtonElement>('[data-return]').forEach(
      (el) =>
        (el.onclick = () => {
          const c = el.dataset.return as Color;
          if (count(back, c) === tokens[c] || (back.length === excess && back.includes(c)))
            back = back.filter((x) => x !== c);
          else if (back.length < excess) back.push(c);
          else back[back.length - 1] = c;
          render();
          dialog
            .querySelector<HTMLButtonElement>(`[data-return="${c}"]`)
            ?.focus({ preventScroll: true });
        }),
    );
    dialog.querySelector<HTMLButtonElement>('[data-action=reset-return]')!.onclick = () => {
      back = [];
      render();
    };
    dialog.querySelector<HTMLButtonElement>('[data-action=confirm-return]')!.onclick = () => {
      if (draft) void send(draft.action, { ...draft.data, returns: back });
      else void send('return', { pieces: back });
    };
  }
  render();
}

function inspect(id: number, pieces = payment(id)) {
  if (addon()?.tap(id, room!, host)) return;
  const { points, cost } = cardById(id);
  const reserved = mine().reserved.includes(id);
  const wild = count(pieces, 'gold');
  const gold = mine().tokens.gold;
  const shortage = wild - gold;
  const missing = gems
    .flatMap((c) => {
      const n = cost[c] - mine().bonuses[c] - mine().tokens[c];
      return n > 0 ? [chip(c, n)] : [];
    })
    .join(' ');
  const rare = cardById(id).tier > 3;
  const canSwap = gems.some(
    (c) =>
      (count(pieces, c) > 0 && wild < gold) ||
      count(pieces, c) < Math.min(mine().tokens[c], cost[c] - mine().bonuses[c]),
  );
  const detail =
    shortage > 0
      ? `<p>Still needed ${missing}${cost.gold && !gold ? ' ' + chip('gold', 1) : ''}${gold ? '<br>Your ' + gold + ' wild can cover part of this.' : ''}</p>`
      : `<p>Pay ${
          pieces.length
            ? colors
                .filter((c) => pieces.includes(c))
                .map((c) => chip(c, count(pieces, c)))
                .join(' ')
            : 'nothing · fully discounted'
        }</p>
    ${
      canSwap
        ? `<div class="swap">${gems
            .map((c) => {
              const used = count(pieces, c);
              const canAdd = used < Math.min(mine().tokens[c], cost[c] - mine().bonuses[c]);
              if (!canAdd && !(used && wild < gold)) return '';
              return `<div>${gem(c)} <span>${toneName(c)}</span>
        <button data-less="${c}" ${disabled(!used || wild >= gold)}>Use wild</button>
        <button data-more="${c}" ${disabled(!canAdd)}>Use gem</button></div>`;
            })
            .join('')}</div>`
        : ''
    }`;
  show(
    cardById(id).name || (reserved ? 'Reserved card' : 'Market card'),
    `<div class="preview">${card(id, false, true, { cls: isWilds() && rare ? 'wide' : '' })}<div><strong>${bonusText(cardById(id))}</strong><p>${points} points</p>${addon()?.detail?.(room!, id) ?? ''}${isMarvel() ? `<small>${cardById(id).avengers || 0} Avengers symbols ${cardById(id).time && !mine().time ? '· Gain Time' : ''}</small>` : ''}</div></div>
    ${detail}${canPlay() ? action(isWilds() ? 'Befriend' : 'Buy card', 'buy', true, shortage > 0) + (reserved || rare ? '' : action(mine().reserved.length === 3 ? 'All 3 reservations used' : room!.bank.gold ? 'Reserve & take wild' : 'Reserve · no wild left', 'reserve', false, mine().reserved.length === 3)) : '<p>You can act on your turn.</p>'}`,
  );
  dialog.querySelectorAll<HTMLButtonElement>('[data-less],[data-more]').forEach(
    (el) =>
      (el.onclick = () => {
        const c = (el.dataset.less || el.dataset.more) as Color;
        pieces[pieces.indexOf(el.dataset.less ? c : 'gold')] = el.dataset.less ? 'gold' : c;
        inspect(id, pieces);
      }),
  );
  const buy = dialog.querySelector<HTMLButtonElement>('[data-action=buy]');
  if (buy) buy.onclick = () => send('buy', { card: id, pieces });
  const reserve = dialog.querySelector<HTMLButtonElement>('[data-action=reserve]');
  if (reserve) reserve.onclick = () => propose('reserve', { card: id });
}

function inspectNoble(id: number) {
  if (myTurn() && room!.phase === 'noble' && eligible(id)) {
    void send('noble', { noble: id });
    return;
  }
  const n = nobleById(id);
  show(
    n.name,
    `<p>Worth 3 prestige. Collect these permanent bonuses:</p><div class="large-costs">${costs(n.requirement)}</div>
    <p>${
      eligible(id)
        ? 'You qualify for a visit at the end of your turn.'
        : 'Still needed · ' +
          gems
            .filter((c) => toward()[c] < n.requirement[c])
            .map((c) => chip(c, n.requirement[c] - toward()[c]))
            .join(' ')
    }</p>`,
  );
}

function inspectPlayer(i: number) {
  const p = room!.players[i];
  show(
    nameOf(i),
    `<p>${p.score} prestige · ${total(p.tokens) + Number(!!p.time)}/10 tokens · ${p.reserved.length}/3 reserved</p>
    <h3>${plural(p.cards.length, 'purchased card')}</h3>
    <div class="collection">${p.cards.map((id) => card(id, false, true, { pair: p.pairs?.[id] })).join('')}</div>
    ${addon()?.gallery(room!, p) ?? `<h3>${isMarvel() ? 'Locations' : 'Nobles'}</h3><p>${p.nobles.map((id) => nobleById(id).name).join(', ') || 'None yet'}</p>`}`,
  );
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(location.href);
    notify('Invite link copied');
  } catch {
    show(
      'Invite friends',
      `<p>Copy this private link</p><input readonly value="${escape(location.href)}" />`,
    );
    dialog.querySelector('input')?.select();
  }
}

const host: Host = { send, show, propose, tray, notify, soon };

const handlers: Record<string, () => void> = {
  settings,
  rules: instructions,
  copy: copyLink,
  results,
  start: () =>
    send('start', {
      first: first < 0 ? Math.floor(Math.random() * room!.players.length) : first,
    }),
  rematch: () => send('rematch'),
  close: () => dialog.close(),
  clear: () => {
    selected = [];
    drawSelection();
  },
  take: () =>
    room!.phase === 'gift'
      ? send('gift', { pieces: selected })
      : propose('take', { pieces: selected }),
  undo: () => dialog.close(),
  history: () => show('Recent moves', `<ol>${history(room!) || 'No moves yet.'}</ol>`),
  menu: () =>
    show(
      'Private table',
      `<p>${nameOf(room!.first)} starts.</p>${moduleSummary(room!.modules)}${clockSummary(room!)}<p>Open this link in the same browser to return within 48 hours of the last move.</p><a href="./">Go to the lobby</a>`,
    ),
};
document.addEventListener('pointerdown', unlockSound);
document.addEventListener('keydown', unlockSound);
document.addEventListener('click', (e) => {
  const el = (e.target as Element).closest('button');
  if (!el || pending) return;
  const d = el.dataset;
  if (d.action) handlers[d.action]?.();
  else if (d.remove) void send('remove', { index: Number(d.remove) });
  else if (d.take) select(d.take as Color);
  else if (d.player) inspectPlayer(Number(d.player));
  else if (d.noble) inspectNoble(Number(d.noble));
  else if (d.card) inspect(Number(d.card));
  else if (d.tier) {
    const full = mine().reserved.length >= 3;
    const tier = Number(d.tier);
    show(
      (tier > 3 ? 'Orient level ' : 'Level ') + 'I'.repeat(((tier - 1) % 3) + 1) + ' deck',
      `<p>Reserve the top card face down. Only you can see it.</p>` +
        action(
          !canPlay()
            ? 'Wait for your turn'
            : full
              ? 'All 3 reservations used'
              : room!.bank.gold
                ? 'Reserve & take wild'
                : 'Reserve · no wild left',
          'blind',
          true,
          full || !canPlay(),
        ),
    );
    dialog.querySelector<HTMLButtonElement>('[data-action=blind]')!.onclick = () =>
      propose('reserve', { tier: Number(d.tier) });
  }
});
app.addEventListener('change', (e) => {
  const el = e.target as HTMLSelectElement;
  if (el.id === 'switch-game') void send('switch', { variant: el.value });
  if (el.id === 'turn-seconds') chooseTimer(el.value);
  if (el.id === 'variant') {
    document.body.dataset.game = el.value;
    document.querySelector('#synopsis')!.textContent = edition(el.value)[2];
    document.querySelector('#modules')!.innerHTML = moduleFields(el.value);
    document.querySelector('.crest')!.outerHTML = crest();
    playSound('select');
  }
  if (el.dataset.module) {
    const variant = room?.variant ?? document.body.dataset.game!;
    const before = el as unknown as HTMLInputElement;
    const wanted = before.checked;
    const modules = moduleInput(variant, before);
    if (before.checked !== wanted) notify('Keep at least one module from this expansion.');
    else if (room) void send('modules', { modules });
    playSound('select');
  }
  if (el.id === 'first') first = Number(el.value);
});
// Reveal a rejected field that sits inside a folded section.
app.addEventListener(
  'invalid',
  (e) => (e.target as Element).closest('details')?.setAttribute('open', ''),
  true,
);
app.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = String(new FormData(e.target as HTMLFormElement).get('name')).trim();
  void send(valid ? 'join' : 'create', {
    name,
    ...(valid
      ? {}
      : {
          variant: document.body.dataset.game,
          modules: moduleInput(document.body.dataset.game!),
          ...clockInput(),
        }),
  });
});
dialog.addEventListener('click', (e) => {
  if (e.target !== dialog) return;
  const { left, top, bottom, right } = dialog.getBoundingClientRect();
  if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom)
    dialog.close();
});
// Closing a required choice leaves a button to bring it back.
const reopen: Partial<Record<Room['phase'], string>> = {
  return: 'Return tokens',
  noble: 'Choose a noble',
  conquest: 'Decide on the conquest',
  peek: 'Choose a card to keep',
  post: 'Choose a trading post',
  grow: 'Choose who grows',
};
dialog.addEventListener('close', () => {
  if (dialog.open || !room || !myTurn()) return;
  if (room.board || !reopen[room.phase]) return;
  const label = isMarvel() && room.phase === 'noble' ? 'Choose a location' : reopen[room.phase]!;
  tray(action(label, 'continue', true));
  handlers.continue = () => table(room!);
});

let reconnecting = false;
async function send(action: string, data: Record<string, unknown> = {}) {
  const poll = action === 'poll';
  if (pending || (poll && polling)) return;
  if (poll) polling = true;
  else {
    pending = true;
    generation++;
    document.body.setAttribute('aria-busy', 'true');
  }
  const current = generation;
  const controller = new AbortController();
  const deadline = window.setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch('./api.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: roomId,
        token,
        version: room?.version,
        action,
        ...data,
      }),
      signal: controller.signal,
    });
    const result = await response.json();
    if (current !== generation) return;
    if (reconnecting) {
      notify('Reconnected');
      reconnecting = false;
    }
    if (result.error) throw new Error(result.error);
    if (result.unchanged) return;
    if (result.expired || result.join) {
      dialog.close();
      room = undefined;
      if (result.expired || !result.open) {
        if (localStorage.getItem('last-table') === roomId) localStorage.removeItem('last-table');
        shell(
          `<p>${result.expired ? 'This invitation has expired.' : 'This table is full or already playing.'}</p><a href="./">Create another table</a>`,
        );
      } else entry(true, result.variant);
      return;
    }
    const r: Room = result;
    localStorage.setItem('seat:' + r.id, token);
    localStorage.setItem('last-table', r.id);
    localStorage.setItem('player-name', r.players[r.me].name);
    if (action === 'create') {
      location.hash = r.id;
      return;
    }
    document.body.dataset.game = r.variant || 'classic';
    selectCatalog(r.variant || 'classic');
    syncMotion();
    syncClock(r, refresh);
    let effects: ReturnType<typeof prepareEffects>;
    try {
      effects = prepareEffects(room, r);
    } catch {
      // Carry on without them.
    }
    // The chime follows the move that led here instead of competing with it.
    if (
      r.me === r.turn &&
      r.phase === 'play' &&
      room &&
      (room.turn !== r.turn || room.round !== r.round || room.phase === 'lobby')
    )
      playSound('turn', 350 + Math.min(effects?.length ?? 0, 1500));
    // A long lobby may have been scrolled before the table replaces it.
    if (room?.phase === 'lobby' && r.phase !== 'lobby') scrollTo(0, 0);
    room = r;
    selected = [];
    if (!dialog.open || !dialog.querySelector('#move-labels')) dialog.close();
    hold = Math.min(effects?.length ?? 0, 2800);
    if (r.phase === 'lobby') lobby(r);
    else table(r);
    hold = 0;
    try {
      effects?.play();
    } catch {
      // A visual slip must never hold up the game.
    }
  } catch (err) {
    if (current !== generation) return;
    const message =
      err instanceof Error &&
      !(err instanceof SyntaxError || err instanceof TypeError || err instanceof DOMException)
        ? err.message
        : 'Could not reach the game server.';
    if (poll) {
      reconnecting = true;
      notify(message + ' Retrying…', true);
    } else {
      const error = dialog.open
        ? dialog.appendChild(document.createElement('p'))
        : app.querySelector('.error');
      if (error) error.textContent = message;
      else notify(message);
    }
  } finally {
    clearTimeout(deadline);
    if (poll) polling = false;
    else {
      pending = false;
      document.body.removeAttribute('aria-busy');
    }
  }
}
window.addEventListener('hashchange', () => location.reload());
const refresh = () => {
  if (valid && (room || reconnecting) && (!document.hidden || soundEnabled())) void send('poll');
};
document.addEventListener('visibilitychange', refresh);
window.setInterval(refresh, 2000);
syncMotion();
if (valid) void send('poll');
else entry();
