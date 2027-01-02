// Perihelion, browser side. The server owns the rules; this file draws the table and sends moves.
const API = 'api.php';
const GOLD = 5, LIMIT = 10;
const CRYSTAL = ['Frost', 'Cobalt', 'Verdite', 'Ember', 'Violet', 'Stardust'];
const TIER = { 1: ['asteroid', 'Asteroids'], 2: ['moon', 'Moons'], 3: ['planet', 'Planets'] };
const SHEET = { 1: 7, 2: 6, 3: 5 }; // columns in each art sheet
const RINGED = new Set([6, 8, 10, 12, 14, 21, 23]); // planets drawn smaller inside their rings
const ROWS = { 1: 5, 2: 5, 3: 5 };

const $ = (q, el = document) => el.querySelector(q);
const $$ = (q, el = document) => [...el.querySelectorAll(q)];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const sum = a => a.reduce((x, y) => x + y, 0);
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const store = {
  mem: {},
  get(k) { try { return localStorage.getItem('perihelion:' + k) ?? this.mem[k] ?? null; } catch { return this.mem[k] ?? null; } },
  set(k, v) { this.mem[k] = v; try { localStorage.setItem('perihelion:' + k, v); } catch {} },
  del(k) { delete this.mem[k]; try { localStorage.removeItem('perihelion:' + k); } catch {} },
};

/* ---------- crystals: each has its own outline as well as its own color ---------- */
const ring = (n, r, off = 0) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2 + off; return [24 + r * Math.sin(a), 24 - r * Math.cos(a)];
});
const SHAPE = [
  ring(6, 22),
  [[13, 4], [35, 4], [46, 18], [24, 46], [2, 18]],
  [[11, 3], [37, 3], [45, 11], [45, 37], [37, 45], [11, 45], [3, 37], [3, 11]],
  ring(14, 21.5),
  [[24, 0], [45, 24], [24, 48], [3, 24]],
  ring(16, 1).map(([x, y], i) => { const r = i % 2 ? 15.5 : 24; return [24 + (x - 24) * r, 24 + (y - 24) * r]; }),
];
const CENTER = [[24, 24], [24, 19], [24, 24], [24, 24], [24, 24], [24, 24]];
const TEXTY = [34, 30.5, 34, 34, 34, 34];
const FACE = [['#5d7f9f', '#f6fcff'], ['#173fa6', '#a9ccff'], ['#0d6b48', '#9df5c8'], ['#a5301c', '#ffc39a'], ['#5a229e', '#ecc9ff'], ['#b26a06', '#fff0ad']];
const mixHex = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const pts = p => p.map(q => q.map(v => v.toFixed(1)).join()).join(' ');
const GEM = SHAPE.map((P, c) => {
  const [cx, cy] = CENTER[c], k = c === 5 ? .42 : .56, T = P.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]);
  let s = `<polygon points="${pts(P)}" fill="${FACE[c][0]}" stroke="${mixHex(FACE[c][0], '#0d0f24', .55)}" stroke-width="2.4" stroke-linejoin="round"/>`;
  P.forEach((a, i) => {
    const b = P[(i + 1) % P.length], mx = (a[0] + b[0]) / 2 - cx, my = (a[1] + b[1]) / 2 - cy, l = Math.hypot(mx, my) || 1;
    const lit = Math.min(1, Math.max(0, .5 + .52 * (-.62 * mx / l - .78 * my / l)));
    s += `<polygon points="${pts([a, b, T[(i + 1) % T.length], T[i]])}" fill="${mixHex(FACE[c][0], FACE[c][1], lit)}"/>`;
  });
  return s + `<polygon points="${pts(T)}" fill="${mixHex(FACE[c][0], FACE[c][1], .72)}"/><polygon points="${pts([T[0], T[1], [cx, cy], T[T.length - 1]])}" fill="#fff" opacity=".28"/>`;
});
const gem = c => `<svg class="gem" viewBox="0 0 48 48" aria-hidden="true">${GEM[c]}</svg>`;
const pip = (c, n = '') => `<svg class="pip c${c}" viewBox="-2 -2 52 52" role="img" aria-label="${n === '' ? '' : n + ' '}${CRYSTAL[c].toLowerCase()}"><polygon points="${pts(SHAPE[c])}"/><text x="24" y="${TEXTY[c]}">${n}</text></svg>`;
const world = (card, cls = '') => {
  const n = card.nth, cols = SHEET[card.tier], x = n % cols, y = Math.floor(n / cols);
  return `<span class="world ${card.tier === 3 && RINGED.has(n) ? 'ringed' : ''} ${cls}" style="background-image:url(art/t${card.tier}.webp?v=1);background-size:${cols * 100}% ${ROWS[card.tier] * 100}%;background-position:${x / (cols - 1) * 100}% ${y / (ROWS[card.tier] - 1) * 100}%"></span>`;
};

/* ---------- state ---------- */
let D;                 // cards and sponsors
let S = null;          // room state from the server
let online = [], watching = 0;
let room = null, key = null;
let pick = [], back = [0, 0, 0, 0, 0, 0];
let busy = false, timer = 0, seen = 0, fails = 0, resultsShown = 0;
const viewer = store.get('viewer') || 'w' + Math.random().toString(36).slice(2, 12);
store.set('viewer', viewer);

const me = () => S?.players.find(p => p.id === S.me) || null;
const active = () => S?.phase === 'play' ? S.players[S.turn] : null;
const myTurn = () => S?.phase === 'play' && active().id === S.me;
const byId = id => S.players.find(p => p.id === id);
const nameOf = id => { const p = byId(id); return p ? (p.id === S.me ? 'You' : p.name) : 'A player'; };
const need = (p, card) => card.cost.map((c, i) => Math.max(0, c - p.b[i]));
const short = (p, card) => sum(need(p, card).map((c, i) => Math.max(0, c - p.t[i])));
const canBuy = (p, card) => !!p && short(p, card) <= p.t[GOLD];

/* ---------- talking to the server ---------- */
async function post(body) {
  const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ room, key, w: viewer, ...body }) });
  const j = await r.json().catch(() => ({ error: 'The server sent back something unexpected. Try again.' }));
  if (j.error) throw new Error(j.error);
  return j;
}
async function send(body) {
  if (busy) return false;
  busy = true;
  try { const j = await post(body); accept(j); return true; }
  catch (e) { toast(e instanceof TypeError ? 'No connection. Check your internet and try again.' : e.message); poll(true); return false; }
  finally { busy = false; }
}
const move = m => send({ a: 'move', m });

async function poll(now) {
  clearTimeout(timer);
  if (!room) return;
  if (!now) { timer = setTimeout(() => poll(true), document.hidden ? 5000 : S?.phase === 'play' && !myTurn() ? 1100 : 2400); return; }
  const at = room;
  try {
    const q = new URLSearchParams({ room, w: viewer });
    if (S) { q.set('v', S.v); q.set('me', S.me || ''); }
    const r = await fetch(`${API}?${q}`, { headers: key ? { 'X-Seat': key } : {}, cache: 'no-store' });
    const j = await r.json();
    if (at !== room) return;
    if (j.error) { if (!S) { const c = room; leaveRoom(); home(j.error, c); return; } throw new Error(j.error); }
    if (fails > 2) toast('Connected again.');
    fails = 0; accept(j);
  } catch { if (++fails === 3) toast('Connection lost. Trying again.'); }
  poll();
}
function accept(j) {
  const was = JSON.stringify([online, watching]);
  online = j.on || online; watching = j.watching ?? watching;
  if (j.same || (S && j.state.v < S.v)) { if (was !== JSON.stringify([online, watching])) render(); return; }
  const prev = S; S = j.state;
  if (key && !S.me) { store.del('seat:' + room); key = null; } // removed from the room
  const before = prev && snapshot();
  const fresh = prev && prev.game === S.game ? S.log.filter(e => e.n > seen) : [];
  seen = S.log.length ? S.log.at(-1).n : 0;
  const turnCame = myTurn() && !(prev?.phase === 'play' && prev.turn === S.turn && prev.round === S.round && prev.step === S.step && prev.game === S.game);
  if (!myTurn() || turnCame) { pick = []; back = [0, 0, 0, 0, 0, 0]; }
  if (S.phase !== 'over') resultsShown = 0;
  if (prev && prev.phase !== S.phase) closeSheet(); else refreshSheet();
  render();
  if (before && fresh.length && fresh.length < 5) animate(fresh, before);
  if (turnCame && S.step === 'act') { chime([587, 880]); if (document.hidden) navigator.vibrate?.(120); }
  if (S.phase === 'over' && resultsShown !== S.game) { resultsShown = S.game; setTimeout(showResults, prev ? 900 : 0); }
}

/* ---------- joining and leaving ---------- */
function enter(code, k) {
  room = code; key = k ?? store.get('seat:' + code); S = null; seen = 0;
  if (k) store.set('seat:' + code, k);
  store.set('last', code);
  if (location.hash !== '#' + code) history.replaceState(null, '', '#' + code);
}
function leaveRoom() { clearTimeout(timer); room = null; key = null; S = null; history.replaceState(null, '', location.pathname); document.title = 'Perihelion'; closeSheet(); }
const invite = () => `${location.origin}${location.pathname}#${room}`;
async function copy(text, done) {
  try { await navigator.clipboard.writeText(text); toast(done); }
  catch { openSheet('copy', () => `<h2 id="sheet-title">Copy this link</h2><p><input type="text" readonly value="${esc(text)}"></p>`); $('#sheet input').select(); }
}
async function share() {
  if (navigator.share && matchMedia('(pointer:coarse)').matches) {
    try { await navigator.share({ title: 'Perihelion', text: 'Join my game', url: invite() }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  copy(invite(), 'Invite link copied.');
}

/* ---------- drawing ---------- */
const app = $('#app');
function put(el, html) { if (el && el._h !== html) { el._h = html; el.innerHTML = html; return true; } return false; }
function shell(kind, html) { if (app.dataset.kind !== kind) { app.dataset.kind = kind; app._h = null; put(app, html); return true; } return false; }

function render() {
  if (!S) return;
  if (S.phase === 'lobby') lobby(); else table();
  document.title = myTurn() ? 'Your turn | Perihelion' : S.phase === 'play' ? `${active().name}'s turn | Perihelion` : 'Perihelion';
}
const deco = `<div class="orbits" aria-hidden="true">${[[3, 11, '6%', 'auto', '4%', '15vmin'], [2, 16, 'auto', '5%', '9%', '9vmin'], [1, 4, 'auto', '24%', '2.5%', '6vmin']].map(([t, n, top, bottom, right, w]) => {
  const c = SHEET[t]; return `<i style="top:${top};bottom:${bottom};right:${right};width:${w};height:${w};background-image:url(art/t${t}.webp?v=1);background-size:${c * 100}% 500%;background-position:${(n % c) / (c - 1) * 100}% ${Math.floor(n / c) / 4 * 100}%"></i>`;
}).join('')}</div>`;

function home(error = '', code = '') {
  app.dataset.kind = 'home'; app._h = null;
  const last = store.get('last'), back = last && store.get('seat:' + last) ? last : null;
  put(app, `<div class="home">${deco}<main>
    <h1>Perihelion</h1>
    <p class="lead">Buy worlds, build mines and win over sponsors. First to 15 points wins. For 2 to 4 players.</p>
    <form data-form="create" class="stack">
      <label class="field"><span>Your name</span><input type="text" id="name" maxlength="14" autocomplete="nickname" value="${esc(store.get('name') || '')}"></label>
      <button class="btn main">Start a room</button>
    </form>
    <form data-form="find" class="or">
      <label class="field"><span>Have a room code?</span><input type="text" id="code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(code)}"></label>
      <button class="btn">Go to room</button>
    </form>
    <div class="foot">${back ? `<button data-do="rejoin" data-code="${esc(back)}">Return to room ${esc(back)}</button>` : ''}<button data-do="rules">How to play</button><button data-do="credits">Credits</button></div>
  </main></div>`);
  if (error) toast(error);
}
function lobby() {
  const mine = me(), host = S.host === S.me, n = S.players.length, hostName = byId(S.host)?.name || 'the host';
  shell('lobby', `<div class="home waiting">${deco}<main></main></div>`);
  const draft = $('#name')?.value, focused = document.activeElement?.id === 'name';
  const changed = put($('main', app), `<h1>${mine ? 'Waiting room' : `Join ${esc(hostName)}'s room`}</h1>
    <div class="roomcode"><b>${esc(S.room)}</b><button class="btn" data-do="share">Invite friends</button></div>
    <p class="note">Anyone with the link or code can join.</p>
    <ul class="seats">${S.players.map(p => `<li>${esc(p.name)}<small>${[p.id === S.me ? 'you' : '', p.id === S.host ? 'host' : ''].filter(Boolean).join(', ')}</small>${host && p.id !== S.me ? `<button data-do="remove" data-id="${p.id}">Remove</button>` : ''}</li>`).join('')}${n < 4 ? `<li class="empty">${n < 2 ? 'Waiting for at least one more player' : 'Room for ' + plural(4 - n, 'more player')}</li>` : ''}</ul>
    ${mine ? (host ? `<div class="stack"><button class="btn main" data-do="start" ${n < 2 ? 'disabled' : ''}>Start the game</button></div>` : `<p><b>Waiting for ${esc(hostName)} to start.</b></p>`)
      : n < 4 ? `<form data-form="join" class="stack"><label class="field"><span>Your name</span><input type="text" id="name" maxlength="14" autocomplete="nickname" value="${esc(draft ?? store.get('name') ?? '')}"></label><button class="btn main">Join the game</button></form><p class="note" style="margin-top:12px">Or stay on this page to watch.</p>`
      : `<p>All 4 seats are taken. Stay on this page to watch.</p>`}
    <div class="foot"><button data-do="rules">How to play</button><button data-do="${mine ? 'leave' : 'exit'}">Leave room</button>${watching ? `<span class="note" style="padding:8px 0">${plural(watching, 'person', 'people')} watching</span>` : ''}</div>`);
  if (changed && focused && $('#name')) { $('#name').focus(); $('#name').setSelectionRange(99, 99); }
}

const cardFace = c => `${world(c)}${c.pts ? `<span class="pts">${c.pts}</span>` : ''}<span class="gives">${gem(c.color)}</span><span class="cost">${c.cost.map((n, i) => n ? pip(i, n) : '').join('')}</span>`;
const cardLabel = c => `${c.name}, ${TIER[c.tier][0]}. Gives ${CRYSTAL[c.color]}, ${plural(c.pts, 'point')}. Costs ${c.cost.map((n, i) => n ? n + ' ' + CRYSTAL[i] : '').filter(Boolean).join(', ')}.`;
const mines = p => p.b.map((n, i) => `<i class="mine c${i} ${n ? '' : 'zero'}" style="font-style:normal" role="img" aria-label="${n} ${CRYSTAL[i]} mines">${n}</i>`).join('');
const reserved = p => p.res.length ? `${p.res.length} reserved` : '';
function table() {
  shell('table', `<div class="game">
    <header class="brand"><h1>Perihelion</h1><span class="code"></span><div class="right"><button class="btn" data-do="share">Invite</button><button class="btn" data-do="rules">How to play</button><button class="btn" data-do="menu">Menu</button></div></header>
    <aside class="side"><nav class="players" aria-label="Players"></nav><section class="moves"><h2>Moves</h2><ul class="log"></ul></section></aside>
    <section class="spons" aria-label="Sponsors"></section>
    <section class="grid" aria-label="Worlds for sale">${[3, 2, 1].map(t => `<div class="slot" data-deck="${t}"></div>${[0, 1, 2, 3].map(i => `<div class="slot" data-slot="${t}-${i}"></div>`).join('')}`).join('')}</section>
    <section class="bank" aria-label="Crystals"></section>
    <section class="dock" aria-label="Your side of the table"><div class="act"></div><div class="hand"></div></section></div>`);
  const mine = me(), act = active(), my = myTurn(), acting = my && S.step === 'act';
  put($('.code'), `Room <b>${esc(S.room)}</b>${watching ? `, ${watching} watching` : ''}`);

  // players
  put($('.players'), S.players.map(p => `<button class="pl ${act === p ? 'turn' : ''} ${p.out ? 'out' : ''} ${!p.out && p.id !== S.me && !online.includes(p.id) ? 'away' : ''}" data-do="player" data-id="${p.id}">
      <span class="nm">${p.id === S.me ? 'You' : esc(p.name)}</span><span class="sc" aria-label="${p.pts} points">${p.pts}</span>
      <span class="sub" aria-label="${plural(p.cards.length, 'mine')}, ${plural(sum(p.t), 'crystal')}">${p.out ? 'left' : `<i class="ic m"></i>${p.cards.length}<i class="ic g"></i>${sum(p.t)}`}</span>
      ${p.id === S.me ? '' : `<span class="hold">${mines(p)}<i></i>${p.t.map((n, i) => `<span class="own ${n ? '' : 'zero'}">${pip(i, n)}</span>`).join('')}</span>`}
      <span class="info">${p.out ? 'Left the game' : [plural(sum(p.t), 'crystal'), reserved(p), p.sp.length ? plural(p.sp.length, 'sponsor') : ''].filter(Boolean).join(', ')}</span>
    </button>`).join('') + `<button class="menu" data-do="menu" aria-label="Menu"><i></i></button>`);

  // sponsors
  const choose = my && S.step === 'sponsor' ? S.sponsors.filter(id => D.sponsors[id].req.every((r, i) => mine.b[i] >= r)) : [];
  put($('.spons'), `<h2>Sponsors</h2>` + S.sponsors.map(id => { const s = D.sponsors[id];
    return `<button class="sp ${choose.includes(id) ? 'pick' : ''}" data-do="${choose.includes(id) ? 'choose' : 'sponsor'}" data-id="${id}" aria-label="${esc(s.name)}, 3 points. Wants ${s.req.map((n, i) => n ? n + ' ' + CRYSTAL[i] : '').filter(Boolean).join(', ')} mines."><b class="worth">3</b><span class="nm">${esc(s.name)}</span><span class="wants">${s.req.map((n, i) => n ? pip(i, n) : '').join('')}</span></button>`; }).join(''));

  // worlds
  for (const t of [3, 2, 1]) {
    put($(`[data-deck="${t}"]`), `<button class="deck" data-tier="${TIER[t][1]}" data-do="deck" data-t="${t}" ${S.decks[t] ? '' : 'disabled'} aria-label="${TIER[t][1]} deck, ${S.decks[t]} left">${world({ tier: t, nth: { 1: 14, 2: 15, 3: 10 }[t] }).replace('world', 'stack3')}<b>${S.decks[t]}</b><span>${TIER[t][1]}</span></button>`);
    for (let i = 0; i < 4; i++) {
      const id = S.rows[t][i], el = $(`[data-slot="${t}-${i}"]`), c = id == null ? null : D.cards[id];
      el.classList.toggle('none', !c);
      put(el, c ? `<button class="card t${t} c${c.color} ${acting && canBuy(mine, c) ? 'can' : ''}" data-do="card" data-id="${id}" aria-label="${esc(cardLabel(c))}">${cardFace(c)}</button>` : '');
    }
  }

  // crystals in the middle
  put($('.bank'), `<h2>Crystals</h2>` + S.bank.map((n, c) => {
    const k = pick.filter(x => x === c).length, ok = acting && c !== GOLD && n > 0;
    return `<button class="bk c${c} ${k ? 'sel' : ''} ${n && (!acting || ok || c === GOLD) ? '' : 'dimmed'}" data-do="gem" data-c="${c}" aria-label="${CRYSTAL[c]}, ${n} left${k ? `, ${k} picked` : ''}" ${acting ? '' : 'disabled'}>${gem(c)}<b>${n - k}</b>${k ? `<span class="got">+${k}</span>` : ''}</button>`;
  }).join(''));

  dock(mine, act, my);
  put($('.log'), S.log.slice().reverse().map(line).join(''));
}

function dock(mine, act, my) {
  const giving = my && S.step === 'discard', extra = mine ? sum(mine.t) - LIMIT : 0, give = sum(back);
  const final = S.last && S.phase === 'play' ? 'Last round. ' : '';
  let text = '', btns = '';
  if (S.phase === 'over') {
    text = resultLine(); btns = `<button class="btn main" data-do="results">See results</button>`;
  } else if (giving) {
    text = `You hold ${sum(mine.t)} crystals. Tap ${extra} below to return.`;
    btns = `${give ? `<button class="btn quiet" data-do="unback">Clear</button>` : ''}<button class="btn main" data-do="return" ${give === extra ? '' : 'disabled'}>Return ${extra}</button>`;
  } else if (my && S.step === 'sponsor') {
    text = 'More than one sponsor wants to back you. Tap the one you want.';
  } else if (my && S.mustPass) {
    text = 'You have no move to make this turn.'; btns = `<button class="btn main" data-do="pass">Pass</button>`;
  } else if (my && pick.length) {
    const avail = S.bank.slice(0, 5).filter(Boolean).length, pair = pick.length === 2 && pick[0] === pick[1];
    const ready = pair || pick.length === Math.min(3, avail), c = pick[0];
    text = ready ? `Take ${pair ? '2 ' + CRYSTAL[c] : pick.map(x => CRYSTAL[x]).join(', ')}?`
      : `Pick ${Math.min(3, avail) - pick.length} more${pick.length === 1 && S.bank[c] >= 4 ? `, or tap ${CRYSTAL[c]} again for a pair` : ''}.`;
    const over = sum(mine.t) + pick.length - LIMIT; if (ready && over > 0) text += `<small>You'll return ${over} after.</small>`;
    btns = `<button class="btn quiet" data-do="clear">Clear</button><button class="btn main" data-do="take" ${ready ? '' : 'disabled'}>Take ${pair ? 2 : Math.min(3, avail)}</button>`;
  } else if (my) {
    text = `${final}Your turn.<small>Pick crystals, or tap a world to buy or reserve it.</small>`;
  } else {
    const last = S.log.findLast(e => !['last', 'start'].includes(e.k));
    text = `${final}${esc(act.name)} is choosing.${last ? `<small class="log">${line(last).replace(/<\/?li[^>]*>/g, '')}</small>` : ''}`;
    if (!mine) text = text.replace(' is choosing.', ' is choosing. You are watching.');
  }
  put($('.act'), `<p>${text}</p>${btns}`);
  const hand = $('.hand'); hand.hidden = !mine || mine.out; hand.style.display = hand.hidden ? 'none' : '';
  if (hand.hidden) { put(hand, ''); return; }
  const acting = my && S.step === 'act';
  put(hand, `<div class="hold"><span>Mines</span>${mines(mine)}<i></i>
    <span>Crystals</span>${mine.t.map((n, i) => giving
      ? `<button class="own ${n ? '' : 'zero'}" data-do="give" data-c="${i}" ${n ? '' : 'disabled'} aria-label="Return a ${CRYSTAL[i]}, holding ${n - back[i]}">${pip(i, n - back[i])}${back[i] ? `<span class="back">-${back[i]}</span>` : ''}</button>`
      : `<span class="own ${n ? '' : 'zero'}" data-own="${i}">${pip(i, n)}</span>`).join('')}</div>
    <div class="held">${[0, 1, 2].map(i => { const r = mine.res[i]; if (!r) return `<span class="hc none">${i === mine.res.length ? 'Reserve slot' : ''}</span>`; const c = D.cards[r.id];
      return `<button class="hc c${c.color} ${acting && canBuy(mine, c) ? 'can' : ''}" data-do="card" data-id="${r.id}" aria-label="Reserved: ${esc(cardLabel(c))}">${world(c)}<b>${c.pts || ''}</b><span class="cost">${c.cost.map((n, k) => n ? pip(k, n) : '').join('')}</span></button>`; }).join('')}</div>`);
}

function line(e) {
  const who = `<b>${esc(nameOf(e.p))}</b>`, pips = c => c.map((n, i) => n ? pip(i, n) : '').join('');
  const card = id => id == null ? '' : `<b>${esc(D.cards[id].name)}</b>`;
  switch (e.k) {
    case 'start': return `<li>${who} ${e.p === S.me ? 'go' : 'goes'} first.</li>`;
    case 'take': { const n = [0, 0, 0, 0, 0]; e.c.forEach(i => n[i]++); return `<li>${who} took ${pips(n)}</li>`; }
    case 'reserve': return `<li>${who} reserved ${e.id == null ? `a hidden ${TIER[e.tier][0]}` : card(e.id)}${e.g ? ` and took ${pip(5, 1)}` : ''}</li>`;
    case 'buy': { const c = D.cards[e.id]; return `<li>${who} bought ${card(e.id)}, ${CRYSTAL[c.color]} mine${c.pts ? ` and ${plural(c.pts, 'point')}` : ''}</li>`; }
    case 'discard': return `<li>${who} returned ${pips(e.c)}</li>`;
    case 'sponsor': return `<li>${who} won over <b>${esc(D.sponsors[e.s].name)}</b> for 3 points</li>`;
    case 'last': return `<li class="big">${esc(nameOf(e.p))} reached 15 points. This is the last round.</li>`;
    case 'pass': return `<li>${who} passed</li>`;
    case 'left': return `<li>${who} left the game</li>`;
    case 'removed': return `<li>${who} ${e.p === S.me ? 'were' : 'was'} removed from the game</li>`;
    case 'over': return `<li class="big">Game over.</li>`;
  }
  return '';
}
function resultLine() {
  const w = S.winners || []; if (!w.length) return 'The game has ended.';
  if (w.length > 1) return `${w.map(id => esc(nameOf(id))).join(' and ')} share the win.`;
  return w[0] === S.me ? 'You won!' : `${esc(nameOf(w[0]))} won.`;
}

/* ---------- sheets ---------- */
const sheet = $('#sheet'); let sheetKind = null, sheetDraw = null;
function openSheet(kind, draw) {
  sheetKind = kind; sheetDraw = draw; sheet._h = null; drawSheet();
  if (!sheet.open) sheet.showModal();
}
function drawSheet() {
  const html = sheetDraw(); if (html == null) { closeSheet(); return; }
  const at = $('.scroll', sheet)?.scrollTop || 0;
  if (put(sheet, `<button class="x" data-do="close" aria-label="Close">&times;</button><div class="scroll" tabindex="-1" autofocus>${html.startsWith('<div class="scene') ? html : `<div class="in">${html}</div>`}</div>`)) $('.scroll', sheet).scrollTop = at;
}
function refreshSheet() { if (sheet.open && sheetDraw && ['card', 'deck', 'player', 'sponsor', 'results'].includes(sheetKind)) drawSheet(); }
function closeSheet() { sheetDraw = null; sheetKind = null; if (sheet.open) sheet.close(); }
sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });
sheet.addEventListener('close', () => { sheetDraw = null; sheetKind = null; });

let wild = [0, 0, 0, 0, 0]; // extra stardust the player chose to spend, per crystal
function showCard(id) {
  wild = [0, 0, 0, 0, 0];
  openSheet('card', () => {
    const c = D.cards[id], p = me(), held = p?.res.some(r => r.id === id), onTable = Object.values(S.rows).some(r => r.includes(id));
    if (!held && !onTable) return null;
    const acting = myTurn() && S.step === 'act', open = S.phase === 'play';
    let body = '';
    if (p && !p.out) {
      const nd = need(p, c), forced = nd.map((n, i) => Math.max(0, n - p.t[i])), lack = sum(forced), ok = lack <= p.t[GOLD];
      wild = wild.map((w, i) => Math.min(w, nd[i] - forced[i]));
      const spare = p.t[GOLD] - lack - sum(wild);
      body = `<table class="pay"><tr><th>Cost</th><th>Your mines</th><th>You hold</th><th>You pay</th></tr>${c.cost.map((n, i) => {
        if (!n) return ''; const g = forced[i] + wild[i], own = nd[i] - g, lackNow = forced[i] > 0 && !ok;
        const pay = !nd[i] ? 'free' : lackNow ? `<span class="short">${forced[i]} short</span>` : `${own ? own : ''}${g ? `${own ? ' + ' : ''}${g} stardust` : ''}`;
        const swap = ok && acting && own > 0 && spare > 0 ? ` <button class="swap" data-do="swap" data-c="${i}">Use stardust</button>` : wild[i] ? ` <button class="swap" data-do="unswap" data-c="${i}">Undo</button>` : '';
        return `<tr><td><span>${pip(i, n)}${CRYSTAL[i]}</span></td><td>${p.b[i]}</td><td>${p.t[i]}</td><td>${pay}${swap}</td></tr>`; }).join('')}</table>`;
      if (!ok) body += `<p class="why">You are ${plural(lack - p.t[GOLD], 'crystal')} short${p.t[GOLD] ? `, counting your ${p.t[GOLD]} stardust` : ''}.</p>`;
      if (open) {
        const full = p.res.length >= 3;
        body += `<div class="acts">${held ? '' : `<button class="btn" data-do="reserve" data-id="${id}" ${acting && !full ? '' : 'disabled'}>Reserve${S.bank[GOLD] ? '<small>and take 1 stardust</small>' : ''}</button>`}<button class="btn main" data-do="buy" data-id="${id}" ${acting && ok ? '' : 'disabled'}>Buy</button></div>`;
        if (!acting) body += `<p class="why">You can do this on your turn.</p>`; else if (!held && full) body += `<p class="why">You already hold 3 reserved cards, the most allowed.</p>`;
      }
    } else body = `<div class="legend">${c.cost.map((n, i) => n ? `<span>${pip(i, n)} ${CRYSTAL[i]}</span>` : '').join('')}</div>`;
    return `<div class="scene c${c.color}">${world(c)}${c.pts ? `<span class="pts">${c.pts}<small>${c.pts === 1 ? 'point' : 'points'}</small></span>` : ''}<span class="gives">${gem(c.color)}${CRYSTAL[c.color]} mine</span></div>
      <div class="in"><h2 id="sheet-title">${esc(c.name)}</h2>${body}</div>`;
  });
}
function showDeck(t) {
  openSheet('deck', () => {
    const p = me(), ok = myTurn() && S.step === 'act' && p.res.length < 3 && S.decks[t] > 0;
    return `<h2 id="sheet-title">Reserve an unseen ${TIER[t][0]}</h2><p>You take the top card of the deck. Only you can see it.${S.bank[GOLD] ? ' You also get 1 stardust.' : ' There is no stardust left to take.'}</p><p class="why">${plural(S.decks[t], 'card')} left in this deck.</p>
      ${p && !p.out ? `<div class="acts"><button class="btn main" data-do="blind" data-t="${t}" ${ok ? '' : 'disabled'}>Reserve it</button></div>${ok ? '' : `<p class="why">${p.res.length >= 3 ? 'You already hold 3 reserved cards, the most allowed.' : 'You can do this on your turn.'}</p>`}` : ''}`;
  });
}
function showSponsor(id) {
  openSheet('sponsor', () => { const s = D.sponsors[id], p = me();
    return `<h2 id="sheet-title">${esc(s.name)}</h2><p>Worth 3 points. Joins the first player who owns these mines at the end of their turn.</p>
    <table class="pay"><tr><th>Mines wanted</th><th>${p ? 'You own' : ''}</th></tr>${s.req.map((n, i) => n ? `<tr><td><span>${pip(i, n)}${CRYSTAL[i]}</span></td><td>${p ? `${p.b[i]} of ${n}` : ''}</td></tr>` : '').join('')}</table>`; });
}
function showPlayer(id) {
  openSheet('player', () => { const p = byId(id); if (!p) return null; const mine = p.id === S.me;
    return `<h2 id="sheet-title">${mine ? 'You' : esc(p.name)}, ${plural(p.pts, 'point')}</h2>${!mine && !p.out && !online.includes(p.id) ? '<p class="note">Away right now.</p>' : ''}
      <h3>Mines and crystals</h3><div class="hold"><span>Mines</span>${mines(p)}<i></i><span>Crystals</span>${p.t.map((n, i) => `<span class="own ${n ? '' : 'zero'}">${pip(i, n)}</span>`).join('')}</div>
      <h3>Reserved, ${p.res.length} of 3</h3>${p.res.length ? `<div class="cards3">${p.res.map(r => r.id == null ? `<div class="deck" data-tier=""><b>?</b><span style="display:block">Hidden ${TIER[r.tier][0]}</span></div>` : `<div class="card t${D.cards[r.id].tier} c${D.cards[r.id].color}">${cardFace(D.cards[r.id])}</div>`).join('')}</div>` : '<p class="note">Nothing reserved.</p>'}
      <h3>Sponsors</h3><p class="note">${p.sp.length ? p.sp.map(x => esc(D.sponsors[x].name)).join(', ') : 'None yet.'}</p>
      <h3>Worlds bought, ${p.cards.length}</h3><p class="note">${p.cards.length ? p.cards.map(x => esc(D.cards[x].name)).join(', ') : 'None yet.'}</p>
      ${S.host === S.me && !mine && !p.out && S.phase === 'play' ? `<div class="acts"><button class="btn" data-do="confirm-remove" data-id="${p.id}">Remove ${esc(p.name)} from the game</button></div>` : ''}`; });
}
function showResults() {
  if (S?.phase !== 'over') return;
  openSheet('results', () => {
    const ps = S.players.slice().sort((a, b) => a.out - b.out || b.pts - a.pts || a.cards.length - b.cards.length);
    return `<h2 id="sheet-title">${resultLine()}</h2><ol class="rank">${ps.map((p, i) => `<li class="${S.winners.includes(p.id) ? 'win' : ''}"><span class="pos">${p.out ? '' : S.winners.includes(p.id) ? 1 : i + 1}</span><span><b>${p.id === S.me ? 'You' : esc(p.name)}</b><small>${p.out ? 'Left the game' : `${plural(p.cards.length, 'world')}, ${plural(p.sp.length, 'sponsor')}`}</small></span><span class="tot">${p.pts}</span></li>`).join('')}</ol>
      <p class="why">A tie goes to whoever bought fewer worlds.</p>
      <div class="acts">${S.host === S.me ? `<button class="btn" data-do="tolobby">Change players</button><button class="btn main" data-do="start">Play again</button>` : `<button class="btn" data-do="close">See the table</button>`}</div>${S.host === S.me ? '' : `<p class="why">${esc(byId(S.host)?.name || 'The host')} can start another game.</p>`}`;
  });
}
function showMenu() {
  const p = me();
  openSheet('menu', () => `<h2 id="sheet-title">Room ${esc(S.room)}</h2>${watching ? `<p class="note">${plural(watching, 'person', 'people')} watching</p>` : ''}<div class="menuacts">
    <button class="btn" data-do="share">Share the invite link</button>
    <button class="btn" data-do="moves">Moves so far</button>
    <button class="btn" data-do="rules">How to play</button>
    <button class="btn" data-do="sound">${store.get('sound') === 'off' ? 'Turn sound on' : 'Turn sound off'}</button>
    ${p && !p.out ? `<button class="btn" data-do="seatlink">Copy my link for another device</button>` : ''}
    <button class="btn" data-do="credits">Credits</button>
    <button class="btn" data-do="${p && !p.out && S.phase === 'play' ? 'confirm-leave' : 'exit'}">${p && !p.out && S.phase === 'play' ? 'Leave the game' : 'Back to the start page'}</button></div>`);
}
const confirmSheet = (title, text, yes, act, id = '') => openSheet('confirm', () => `<h2 id="sheet-title">${title}</h2><p>${text}</p><div class="acts"><button class="btn" data-do="close">Cancel</button><button class="btn main" data-do="${act}" data-id="${id}">${yes}</button></div>`);
function showRules() {
  openSheet('rules', () => `<h2 id="sheet-title">How to play</h2>
    <p>Buy worlds to build mines. Mines make later worlds cheaper. Reach 15 points to trigger the last round, and the highest score wins.</p>
    <h3>On your turn, do one thing</h3>
    <ul><li><b>Take 3 crystals</b> of different kinds.</li><li><b>Take 2 of the same</b> kind, if at least 4 of it are left.</li><li><b>Reserve a world</b>, face up or from the top of a deck, and take 1 stardust. You can hold 3 reserved.</li><li><b>Buy a world</b> from the table or from your reserved cards.</li></ul>
    <div class="legend">${CRYSTAL.map((n, i) => `<span>${gem(i)}${n}</span>`).join('')}</div>
    <h3>Buying</h3><p>Pay the crystals shown at the bottom of the card. Each mine you own takes 1 off that crystal's cost, every time. Stardust stands in for any crystal. Worlds you can buy now have a gold outline.</p>
    <h3>Crystal limit</h3><p>You can end a turn with at most 10 crystals, counting stardust. Return any extras.</p>
    <h3>Sponsors</h3><p>At the end of your turn, a sponsor joins you if you own the mines it wants. Each is worth 3 points. Crystals don't count, and you can gain one per turn.</p>
    <h3>Ending</h3><p>When someone reaches 15 points, finish the round so everyone has had the same number of turns. Ties go to whoever bought fewer worlds.</p>
    <h3>Setup by player count</h3><p>2 players use 4 of each crystal, 3 use 5, and 4 use 7. There are always 5 stardust, and one more sponsor than players.</p>`);
}
function showCredits() {
  openSheet('credits', () => `<h2 id="sheet-title">Credits</h2><div class="credits">
    <p>Perihelion is an original game with its own cards and art, made for playing with friends.</p>
    <p>Planet, moon, sun and star maps by <a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noopener">Solar System Scope</a>, based on NASA data, used under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. They were recolored, lit and reshaped to make the worlds here.</p>
    <p>Typefaces: Unbounded and Instrument Sans, both under the SIL Open Font License.</p></div>`);
}
function showMoves() { openSheet('moves', () => `<h2 id="sheet-title">Moves so far</h2><ul class="log" style="margin-top:14px">${S.log.slice().reverse().map(line).join('')}</ul>`); }

/* ---------- picking crystals ---------- */
function pickGem(c) {
  if (!(myTurn() && S.step === 'act')) return;
  if (c === GOLD) { toast('Stardust comes only from reserving a world.'); return; }
  const n = S.bank[c], count = pick.filter(x => x === c).length;
  if (count === 2) pick = [];
  else if (count === 1 && pick.length === 1) { if (n >= 4) pick = [c, c]; else { pick = []; } }
  else if (count === 1) pick = pick.filter(x => x !== c);
  else if (!n) return;
  else if (pick.length === 2 && pick[0] === pick[1]) pick = [c];
  else if (pick.length === 3) { toast('3 is the most you can take. Tap one to swap it out.'); return; }
  else pick = [...pick, c];
  chime([c * 60 + 420], .05); render();
}

/* ---------- actions ---------- */
const DO = {
  close: closeSheet, rules: showRules, credits: showCredits, menu: showMenu, moves: showMoves, results: showResults, share,
  gem: d => pickGem(+d.c), clear: () => { pick = []; render(); },
  take: () => move({ do: 'take', c: pick }),
  card: d => showCard(+d.id), deck: d => showDeck(+d.t), sponsor: d => showSponsor(+d.id), player: d => showPlayer(d.id),
  swap: d => { wild[+d.c]++; drawSheet(); }, unswap: d => { wild[+d.c] = 0; drawSheet(); },
  buy: async d => { const c = D.cards[+d.id], p = me(), nd = need(p, c), g = nd.map((n, i) => Math.max(0, n - p.t[i]) + wild[i]); closeSheet(); await move({ do: 'buy', id: +d.id, g }); },
  reserve: async d => { closeSheet(); await move({ do: 'reserve', id: +d.id }); },
  blind: async d => { closeSheet(); await move({ do: 'reserve', tier: +d.t }); },
  give: d => { const c = +d.c, p = me(), extra = sum(p.t) - LIMIT; if (sum(back) >= extra) { toast(`That's enough. Return ${extra}, or clear to start over.`); return; } if (p.t[c] > back[c]) { back[c]++; render(); } },
  unback: () => { back = [0, 0, 0, 0, 0, 0]; render(); },
  return: () => move({ do: 'discard', c: back }),
  choose: d => move({ do: 'sponsor', id: +d.id }), pass: () => move({ do: 'pass' }),
  start: async () => { closeSheet(); await send({ a: 'start' }); }, tolobby: async () => { closeSheet(); await send({ a: 'lobby' }); },
  remove: async d => { closeSheet(); await send({ a: 'remove', id: d.id }); },
  'confirm-remove': d => confirmSheet(`Remove ${esc(byId(d.id).name)}?`, 'Their crystals go back to the table and their turns are skipped. They can still watch.', 'Remove', 'remove', d.id),
  'confirm-leave': () => confirmSheet('Leave the game?', 'Your crystals go back to the table and your turns are skipped. You can watch, but you can’t rejoin this game.', 'Leave', 'leave'),
  leave: async () => { const c = room; try { await post({ a: 'leave' }); } catch {} store.del('seat:' + c); leaveRoom(); home(); },
  exit: () => { leaveRoom(); home(); },
  rejoin: d => go(d.code),
  seatlink: () => copy(`${invite()}.${key}`, 'Private link copied. Open it only on your own devices.'),
  sound: () => { store.set('sound', store.get('sound') === 'off' ? 'on' : 'off'); showMenu(); chime([587, 880]); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-do]'); if (!b || b.disabled) return;
  DO[b.dataset.do]?.(b.dataset);
});
document.addEventListener('submit', async e => {
  e.preventDefault(); if (busy) return;
  const f = e.target.dataset.form;
  if (f === 'find') { const c = $('#code').value.trim().toUpperCase(); if (c.length !== 4) return toast('Room codes are 4 letters and numbers.'); return go(c); }
  const name = $('#name').value.trim(); if (!name) { $('#name').focus(); return toast('Enter a name so your friends know who you are.'); }
  store.set('name', name); busy = true;
  try { const j = await post({ a: f, name }); enter(j.state.room, j.key); accept(j); poll(); }
  catch (x) { toast(x instanceof TypeError ? 'No connection. Check your internet and try again.' : x.message); }
  finally { busy = false; }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(true); });
addEventListener('hashchange', () => route());

/* ---------- motion: pieces travel from where they were to where they went ---------- */
const still = matchMedia('(prefers-reduced-motion:reduce)');
const box = el => el?.getBoundingClientRect();
function snapshot() {
  const r = { cards: {} };
  $$('.slot [data-do="card"],.held [data-do="card"]').forEach(el => { r.cards[el.dataset.id] = { b: box(el), h: el.outerHTML }; });
  return r;
}
function fly(html, from, to, delay = 0, size) {
  if (!from || !to || !from.width || !to.width) return;
  const el = document.createElement('div'), w = size || from.width, h = size || from.height;
  el.style.cssText = `width:${w}px;height:${h}px`; el.innerHTML = html; $('#fx').append(el);
  const c = b => [b.left + b.width / 2 - w / 2, b.top + b.height / 2 - h / 2], [x0, y0] = c(from), [x1, y1] = c(to), end = size ? .8 : Math.min(.45, to.width / w);
  el.animate([{ transform: `translate(${x0}px,${y0}px)` }, { transform: `translate(${(x0 + x1) / 2}px,${(y0 + y1) / 2 - 26}px) scale(${(1 + end) / 2})`, offset: .5 }, { transform: `translate(${x1}px,${y1}px) scale(${end})`, opacity: .6 }],
    { duration: 520, delay, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'backwards' }).finished.finally(() => el.remove());
}
function animate(events, was) {
  if (still.matches || document.hidden || app.dataset.kind !== 'table') return;
  const bank = c => box($(`.bk[data-c="${c}"] .gem`)), panel = id => box($(`.pl[data-id="${id}"]`));
  for (const e of events) {
    const mine = e.p === S.me, home = c => (mine && box($(`[data-own="${c}"]`))) || panel(e.p); let i = 0;
    const gems = (c, n, out) => { for (let k = 0; k < n; k++) fly(gem(c), out ? home(c) : bank(c), out ? bank(c) : home(c), 70 * i++, 30); };
    if (e.k === 'take') e.c.forEach(c => gems(c, 1));
    if (e.k === 'discard') e.c.forEach((n, c) => gems(c, n, true));
    if (e.k === 'buy') { e.pay.forEach((n, c) => gems(c, n, true)); const w = was.cards[e.id]; if (w) fly(w.h, w.b, mine ? box($('.hold')) : panel(e.p)); }
    if (e.k === 'reserve') { if (e.g) gems(GOLD, 1); const w = was.cards[e.id], slot = mine ? box($$('.held .hc')[me().res.length - 1]) : panel(e.p); if (w) fly(w.h, w.b, slot); else fly(`<div class="deck" data-tier=""></div>`, box($(`[data-deck="${e.tier}"]`)), slot); }
  }
  $$('.slot [data-do="card"]').forEach(el => { if (!was.cards[el.dataset.id]) el.animate([{ transform: 'translateX(-18px) scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, delay: 260, fill: 'backwards', easing: 'ease-out' }); });
}

/* ---------- sound and messages ---------- */
let audio;
function chime(notes, len = .22) {
  if (store.get('sound') === 'off') return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume();
    notes.forEach((f, i) => { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .13;
      o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.09, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len + .12);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len + .15); });
  } catch {}
}
let toastTimer;
function toast(m) {
  const t = $('#toast'); if (sheet.open && t.parentElement !== sheet) sheet.append(t); else if (!sheet.open && t.parentElement !== document.body) document.body.append(t);
  t.textContent = m; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 3200);
}

/* ---------- start ---------- */
function go(code, k) { enter(code, k); app.dataset.kind = ''; put(app, '<p class="loading">Opening the room</p>'); poll(true); }
function route() {
  const m = location.hash.slice(1).match(/^([A-Za-z0-9]{4})(?:\.([0-9a-f]{32}))?$/);
  if (m) { const c = m[1].toUpperCase(); if (c === room && !m[2]) return; go(c, m[2]); } else if (!room) home();
}
const raw = await (await fetch('data.json?v=1')).json();
const nth = { 1: 0, 2: 0, 3: 0 };
raw.cards.forEach(c => { c.nth = nth[c.tier]++; });
D = { cards: Object.fromEntries(raw.cards.map(c => [c.id, c])), sponsors: Object.fromEntries(raw.sponsors.map(s => [s.id, s])) };
route();
