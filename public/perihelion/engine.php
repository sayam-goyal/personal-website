<?php
// Perihelion rules engine. Pure functions over a state array; no input/output here.
declare(strict_types=1);

final class RuleError extends Exception {}
function fail(string $m): never { throw new RuleError($m); }

const GOLD = 5;          // index of stardust, the wild crystal
const HAND_LIMIT = 10;
const RESERVE_LIMIT = 3;
const GOAL = 15;

function pdata(): array {
  static $d = null;
  if ($d === null) {
    $raw = json_decode((string)file_get_contents(__DIR__ . '/data.json'), true);
    $d = ['cards' => array_column($raw['cards'], null, 'id'), 'sponsors' => array_column($raw['sponsors'], null, 'id')];
  }
  return $d;
}
function shuffled(array $a): array {
  for ($i = count($a) - 1; $i > 0; $i--) { $j = random_int(0, $i); [$a[$i], $a[$j]] = [$a[$j], $a[$i]]; }
  return $a;
}
function new_player(string $name): array {
  return ['id' => bin2hex(random_bytes(4)), 'key' => bin2hex(random_bytes(16)), 'name' => $name,
    't' => [0,0,0,0,0,0], 'b' => [0,0,0,0,0], 'cards' => [], 'res' => [], 'sp' => [], 'pts' => 0, 'out' => false];
}
function new_room(string $code, string $hostName): array {
  $p = new_player($hostName);
  return ['room' => $code, 'v' => 1, 'phase' => 'lobby', 'game' => 0, 'host' => $p['id'], 'players' => [$p], 'log' => [], 'n' => 0];
}
function log_event(array &$s, string $pid, string $kind, array $x = []): void {
  $s['n']++;
  $s['log'][] = ['n' => $s['n'], 'p' => $pid, 'k' => $kind] + $x;
  if (count($s['log']) > 80) $s['log'] = array_slice($s['log'], -80);
}
function start_game(array &$s): void {
  $s['players'] = array_values(array_filter($s['players'], fn($p) => !$p['out']));
  $n = count($s['players']);
  if ($n < 2) fail('You need at least 2 players to start.');
  $d = pdata();
  $s['players'] = shuffled($s['players']);
  foreach ($s['players'] as &$p) { $p = ['t' => [0,0,0,0,0,0], 'b' => [0,0,0,0,0], 'cards' => [], 'res' => [], 'sp' => [], 'pts' => 0, 'out' => false] + $p; }
  unset($p);
  $each = [2 => 4, 3 => 5, 4 => 7][$n];
  $s['bank'] = [$each, $each, $each, $each, $each, 5];
  $s['decks'] = []; $s['rows'] = [];
  foreach ([1, 2, 3] as $t) {
    $ids = shuffled(array_keys(array_filter($d['cards'], fn($c) => $c['tier'] === $t)));
    $s['rows'][$t] = array_splice($ids, 0, 4);
    $s['decks'][$t] = $ids;
  }
  $s['sponsors'] = array_slice(shuffled(array_keys($d['sponsors'])), 0, $n + 1);
  $s['turn'] = 0; $s['step'] = 'act'; $s['round'] = 1; $s['last'] = false; $s['winners'] = [];
  $s['phase'] = 'play'; $s['game']++; $s['log'] = [];
  log_event($s, $s['players'][0]['id'], 'start');
}
function seat_of(array $s, string $pid): int {
  foreach ($s['players'] as $i => $p) if ($p['id'] === $pid) return $i;
  fail('You are not in this game.');
}
/** What a card costs this player after mines, per crystal. */
function price(array $p, array $card): array {
  $r = []; for ($i = 0; $i < 5; $i++) $r[$i] = max(0, $card['cost'][$i] - $p['b'][$i]);
  return $r;
}
function shortfall(array $p, array $card): int {
  $n = 0; foreach (price($p, $card) as $i => $c) $n += max(0, $c - $p['t'][$i]);
  return $n;
}
function can_buy(array $p, array $card): bool { return shortfall($p, $card) <= $p['t'][GOLD]; }
function has_move(array $s, array $p): bool {
  if (array_sum(array_slice($s['bank'], 0, 5)) > 0) return true;
  $open = array_filter(array_merge(...array_values($s['rows'])), fn($x) => $x !== null);
  if (count($p['res']) < RESERVE_LIMIT && ($open || array_filter($s['decks']))) return true;
  $d = pdata()['cards'];
  foreach ($open as $id) if (can_buy($p, $d[$id])) return true;
  foreach ($p['res'] as $r) if (can_buy($p, $d[$r['id']])) return true;
  return false;
}
function eligible_sponsors(array $s, array $p): array {
  $d = pdata()['sponsors']; $out = [];
  foreach ($s['sponsors'] as $id) {
    $ok = true; for ($i = 0; $i < 5; $i++) if ($p['b'][$i] < $d[$id]['req'][$i]) $ok = false;
    if ($ok) $out[] = $id;
  }
  return $out;
}
function take_from_table(array &$s, int $id): bool {
  foreach ($s['rows'] as $t => $row) foreach ($row as $i => $cid) if ($cid === $id) {
    $s['rows'][$t][$i] = $s['decks'][$t] ? array_pop($s['decks'][$t]) : null;
    return true;
  }
  return false;
}
function gain_sponsor(array &$s, int $seat, int $id): void {
  $s['sponsors'] = array_values(array_filter($s['sponsors'], fn($x) => $x !== $id));
  $s['players'][$seat]['sp'][] = $id;
  $s['players'][$seat]['pts'] += pdata()['sponsors'][$id]['pts'];
  log_event($s, $s['players'][$seat]['id'], 'sponsor', ['s' => $id]);
}
/** Runs the end-of-turn checks in order: hand limit, then one sponsor visit, then the next player. */
function finish(array &$s, int $seat, bool $sponsorDone = false): void {
  if (array_sum($s['players'][$seat]['t']) > HAND_LIMIT) { $s['step'] = 'discard'; return; }
  if (!$sponsorDone) {
    $e = eligible_sponsors($s, $s['players'][$seat]);
    if (count($e) > 1) { $s['step'] = 'sponsor'; return; }
    if ($e) gain_sponsor($s, $seat, $e[0]);
  }
  if ($s['players'][$seat]['pts'] >= GOAL && !$s['last']) {
    $s['last'] = true; log_event($s, $s['players'][$seat]['id'], 'last');
  }
  advance($s, $seat);
}
function advance(array &$s, int $seat): void {
  $n = count($s['players']); $i = $seat; $wrapped = false;
  do { $i++; if ($i >= $n) { $i = 0; $wrapped = true; } } while ($s['players'][$i]['out'] && $i !== $seat);
  if ($wrapped) {
    if ($s['last']) { end_game($s); return; }
    $s['round']++;
  }
  $s['turn'] = $i; $s['step'] = 'act';
}
function end_game(array &$s): void {
  $alive = array_filter($s['players'], fn($p) => !$p['out']);
  $best = max(array_column($alive, 'pts'));
  $top = array_filter($alive, fn($p) => $p['pts'] === $best);
  $few = min(array_map(fn($p) => count($p['cards']), $top));
  $s['winners'] = array_values(array_map(fn($p) => $p['id'], array_filter($top, fn($p) => count($p['cards']) === $few)));
  $s['phase'] = 'over'; $s['step'] = 'done';
  log_event($s, $s['winners'][0], 'over');
}
function remove_player(array &$s, string $pid, string $kind): void {
  $seat = seat_of($s, $pid);
  if ($s['phase'] === 'lobby') {
    array_splice($s['players'], $seat, 1);
  } else {
    if ($s['players'][$seat]['out']) return;
    $s['players'][$seat]['out'] = true;
    log_event($s, $pid, $kind);
    if ($s['phase'] === 'play') {
      foreach ($s['players'][$seat]['t'] as $i => $c) $s['bank'][$i] += $c;
      $s['players'][$seat]['t'] = [0,0,0,0,0,0]; $s['players'][$seat]['res'] = [];
      $alive = array_filter($s['players'], fn($p) => !$p['out']);
      if (count($alive) < 2) { if ($alive) end_game($s); else { $s['phase'] = 'over'; $s['step'] = 'done'; } }
      elseif ($s['turn'] === $seat) advance($s, $seat);
    }
  }
  if ($s['host'] === $pid) foreach ($s['players'] as $p) if (!$p['out']) { $s['host'] = $p['id']; break; }
}
function ints(mixed $a, int $max): array {
  if (!is_array($a) || count($a) > 10) fail('That move was not understood.');
  foreach ($a as $x) if (!is_int($x) || $x < 0 || $x > $max) fail('That move was not understood.');
  return array_values($a);
}
function play_move(array &$s, string $pid, array $m): void {
  if ($s['phase'] !== 'play') fail('The game is not running.');
  $seat = seat_of($s, $pid);
  if ($s['turn'] !== $seat) fail('It is not your turn.');
  $p = &$s['players'][$seat]; $cards = pdata()['cards']; $do = $m['do'] ?? '';

  if ($s['step'] === 'discard') {
    if ($do !== 'discard') fail('Return crystals until you hold 10.');
    $c = ints($m['c'] ?? null, 10); if (count($c) !== 6) fail('That move was not understood.');
    if (array_sum($c) !== array_sum($p['t']) - HAND_LIMIT) fail('Return crystals until you hold exactly 10.');
    for ($i = 0; $i < 6; $i++) if ($c[$i] > $p['t'][$i]) fail('You do not hold that many.');
    for ($i = 0; $i < 6; $i++) { $p['t'][$i] -= $c[$i]; $s['bank'][$i] += $c[$i]; }
    log_event($s, $pid, 'discard', ['c' => $c]);
    finish($s, $seat); return;
  }
  if ($s['step'] === 'sponsor') {
    $id = $m['id'] ?? null;
    if ($do !== 'sponsor' || !in_array($id, eligible_sponsors($s, $p), true)) fail('Choose one of the sponsors you qualify for.');
    gain_sponsor($s, $seat, $id); finish($s, $seat, true); return;
  }

  switch ($do) {
    case 'take':
      $c = ints($m['c'] ?? null, 4); $n = count($c); $u = count(array_unique($c));
      $avail = count(array_filter(array_slice($s['bank'], 0, 5)));
      foreach ($c as $i) if ($s['bank'][$i] < 1) fail('There are none of those left.');
      if ($n === 2 && $u === 1) {
        if ($s['bank'][$c[0]] < 4) fail('You can take 2 of a kind only when 4 or more are left.');
      } elseif ($n < 1 || $n !== $u || $n > 3) {
        fail('Take 3 different crystals, or 2 of the same.');
      } elseif ($n < 3 && $n < $avail) {
        fail('Take 3 different crystals, or 2 of the same.');
      }
      foreach ($c as $i) { $s['bank'][$i]--; $p['t'][$i]++; }
      log_event($s, $pid, 'take', ['c' => $c]);
      break;

    case 'reserve':
      if (count($p['res']) >= RESERVE_LIMIT) fail('You already hold 3 reserved cards.');
      if (isset($m['tier'])) {
        $t = $m['tier']; if (!in_array($t, [1, 2, 3], true) || !$s['decks'][$t]) fail('That deck is empty.');
        $id = array_pop($s['decks'][$t]); $blind = true;
      } else {
        $id = $m['id'] ?? null; $blind = false;
        if (!is_int($id) || !take_from_table($s, $id)) fail('That card is no longer on the table.');
        $t = $cards[$id]['tier'];
      }
      $p['res'][] = ['id' => $id, 'blind' => $blind];
      $g = $s['bank'][GOLD] > 0 ? 1 : 0; $s['bank'][GOLD] -= $g; $p['t'][GOLD] += $g;
      log_event($s, $pid, 'reserve', ['id' => $id, 'blind' => $blind, 'tier' => $t, 'g' => $g]);
      break;

    case 'buy':
      $id = $m['id'] ?? null; if (!is_int($id) || !isset($cards[$id])) fail('That card is no longer on the table.');
      $held = null; foreach ($p['res'] as $i => $r) if ($r['id'] === $id) $held = $i;
      $onTable = in_array($id, array_merge(...array_values($s['rows'])), true);
      if ($held === null && !$onTable) fail('That card is no longer on the table.');
      $need = price($p, $cards[$id]); $pay = [0,0,0,0,0,0];
      $g = isset($m['g']) ? ints($m['g'], 9) : null;
      if ($g !== null && count($g) !== 5) fail('That move was not understood.');
      for ($i = 0; $i < 5; $i++) {
        $wild = $g === null ? max(0, $need[$i] - $p['t'][$i]) : $g[$i];
        if ($wild > $need[$i] || $need[$i] - $wild > $p['t'][$i]) fail('You cannot afford that card yet.');
        $pay[$i] = $need[$i] - $wild; $pay[GOLD] += $wild;
      }
      if ($pay[GOLD] > $p['t'][GOLD]) fail('You cannot afford that card yet.');
      for ($i = 0; $i < 6; $i++) { $p['t'][$i] -= $pay[$i]; $s['bank'][$i] += $pay[$i]; }
      if ($held !== null) array_splice($p['res'], $held, 1); else take_from_table($s, $id);
      $p['cards'][] = $id; $p['b'][$cards[$id]['color']]++; $p['pts'] += $cards[$id]['pts'];
      log_event($s, $pid, 'buy', ['id' => $id, 'pay' => $pay, 'held' => $held !== null]);
      break;

    case 'pass':
      if (has_move($s, $p)) fail('You still have a move available.');
      log_event($s, $pid, 'pass');
      break;

    default: fail('That move was not understood.');
  }
  finish($s, $seat);
}
/** The state as one viewer may see it: no keys, no deck order, no peeking at blind reserves. */
function view(array $s, ?string $me): array {
  $o = ['room' => $s['room'], 'v' => $s['v'], 'phase' => $s['phase'], 'game' => $s['game'], 'host' => $s['host'], 'me' => $me];
  $over = $s['phase'] === 'over';
  $o['players'] = array_map(function ($p) use ($me, $over) {
    unset($p['key']);
    $p['res'] = array_map(fn($r) => (!$r['blind'] || $p['id'] === $me || $over) ? $r
      : ['id' => null, 'blind' => true, 'tier' => pdata()['cards'][$r['id']]['tier']], $p['res']);
    return $p;
  }, $s['players']);
  $o['log'] = array_map(function ($e) use ($me) {
    if ($e['k'] === 'reserve' && $e['blind'] && $e['p'] !== $me) $e['id'] = null;
    return $e;
  }, $s['log']);
  if ($s['phase'] === 'lobby') return $o;
  foreach (['bank', 'rows', 'sponsors', 'turn', 'step', 'round', 'last', 'winners'] as $k) $o[$k] = $s[$k];
  $o['decks'] = array_map('count', $s['decks']);
  $o['mustPass'] = $s['phase'] === 'play' && $s['step'] === 'act' && !has_move($s, $s['players'][$s['turn']]);
  return $o;
}
