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
  if (view.decks) assert.ok(view.decks.every(Number.isInteger));
  return view;
}

await request(a, 'create', {}, { variant: 'unknown', name: 'A' }, 400);
for (const variant of ['classic', 'marvel', 'duel']) {
  let table = await request(a, 'create', {}, { name: 'A' });
  assert.deepEqual(table.clock, { seconds: 0, stopwatch: false });
  table = await request(a, 'switch', table, { variant });
  assert.equal((await request(b, 'poll', table)).variant, variant);
  table = await request(b, 'join', table, { name: 'B' });
  await request(b, 'switch', table, { variant: 'classic' }, 400);
  if (variant === 'duel') await request(c, 'join', table, { name: 'C' }, 400);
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
