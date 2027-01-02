// Run with Node against a local PHP preview serving dist. Each table has two private seats.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
const base = 'http://127.0.0.1:' + Number(process.env.SPLENDOR_PORT ?? 8080) + '/splendor/api.php';
const key = () => randomBytes(24).toString('hex');
const a = key(),
  b = key(),
  c = key();

async function request(token, action, room = {}, data = {}, expected = 200) {
  const response = await fetch(base, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, action, id: room.id, version: room.version, ...data }),
  });
  const view = await response.json();
  assert.equal(response.status, expected, JSON.stringify(view.error));
  for (const player of view.players ?? []) assert.ok(!('key' in player));
  // Only the size of a face-down pile may ever leave the server.
  for (const pile of ['decks', 'bag', 'royalDeck', 'forgerDeck'])
    if (view[pile] !== undefined) assert.ok([view[pile]].flat().every(Number.isInteger), pile);
  assert.ok(!('steps' in view));
  return view;
}

await request(a, 'create', {}, { variant: 'unknown', name: 'A' }, 400);
for (const variant of ['classic', 'marvel', 'duel', 'sun', 'silk', 'wilds', 'forgers']) {
  const pair = variant === 'duel' || variant === 'forgers';
  let table = await request(a, 'create', {}, { name: 'A' });
  assert.deepEqual(table.clock, { seconds: 0, stopwatch: false });
  table = await request(a, 'switch', table, { variant });
  assert.equal((await request(b, 'poll', table)).variant, variant);
  table = await request(b, 'join', table, { name: 'B' });
  await request(b, 'switch', table, { variant: 'classic' }, 400);
  if (pair) await request(c, 'join', table, { name: 'C' }, 400);
  table = await request(a, 'start', table, { first: 0 });
  assert.equal(table.variant, variant);
  assert.equal(table.me, 0);
  assert.equal(table.turn, 0);
  await request(b, 'start', table, { first: 0 }, 400);
  assert.equal((await request(c, 'poll', table)).open, false);
  const data = { tier: 1 };
  if (table.board) data.index = table.board.indexOf('gold');
  const after = await request(a, 'reserve', table, data);
  assert.ok(Number.isInteger(after.players[0].reserved[0]));
  const other = await request(b, 'poll', table);
  assert.deepEqual(other.players[0].reserved, [null]);
  assert.equal(other.turn, 1);
  await request(b, 'reserve', table, data, 400);
  console.log(variant, 'passed');
}

// The host picks modules for the two big boxes, at creation or later in the lobby.
for (const [variant, own, other] of [
  ['sun', ['orient', 'strongholds'], 'cities'],
  ['silk', ['cities', 'posts'], 'strongholds'],
]) {
  let table = await request(a, 'create', {}, { name: 'A', variant });
  assert.deepEqual(table.modules, own, 'Both modules start on');
  table = await request(b, 'join', table, { name: 'B' });
  for (const module of own) {
    table = await request(a, 'modules', table, { modules: [module] });
    assert.deepEqual(table.modules, [module]);
    assert.deepEqual((await request(b, 'poll', table, { version: 0 })).modules, [module]);
  }
  await request(b, 'modules', table, { modules: own }, 400);
  await request(a, 'modules', table, { modules: [] }, 400);
  await request(a, 'modules', table, { modules: [other] }, 400);
  await request(a, 'modules', table, { modules: ['dragons', own[0]] }, 400);
  table = await request(a, 'modules', table, { modules: [...own, other] });
  table = await request(a, 'start', table, { first: 1 });
  await request(a, 'modules', table, { modules: own }, 400);
  assert.equal(table.market[0].length, variant === 'sun' ? 6 : 4);
  assert.equal(table.cities.length, 3, 'The mixed-in cities are in play');
  assert.deepEqual(table.nobles, []);
  // Switching to another game and back restores the defaults.
  table = await request(a, 'create', {}, { name: 'A', variant, modules: [own[0]] });
  assert.deepEqual(table.modules, [own[0]]);
  table = await request(a, 'switch', table, { variant: 'classic' });
  assert.deepEqual(table.modules, []);
  table = await request(a, 'switch', table, { variant });
  assert.deepEqual(table.modules, own);
  console.log(variant, 'modules passed');
}
