<?php
// Perihelion online rooms. Each room is one small file; no database or outside service.
declare(strict_types=1);
require __DIR__ . '/engine.php';

const KEEP_DAYS = 7;      // rooms disappear this long after their last move
const MAX_ROOMS = 500;
const GUARD = "<?php exit; ?>\n"; // room files print nothing if someone opens them directly

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');
header('X-Content-Type-Options: nosniff');

function reply(array $x, int $code = 200): never { http_response_code($code); echo json_encode($x, JSON_UNESCAPED_UNICODE); exit; }

/** Prefers a folder beside the public one, so room files are never inside the website. */
function room_dir(): string {
  $root = rtrim((string)($_SERVER['DOCUMENT_ROOT'] ?? ''), '/');
  $try = [];
  if (getenv('PERIHELION_DATA')) $try[] = getenv('PERIHELION_DATA');
  if ($root !== '') $try[] = dirname($root) . '/perihelion-rooms';
  $try[] = __DIR__ . '/rooms';
  foreach ($try as $d) if ((@is_dir($d) || @mkdir($d, 0700, true)) && @is_writable($d)) return $d;
  reply(['error' => 'The server cannot save rooms. Make the perihelion folder writable.'], 500);
}
function code_of(mixed $c): string {
  $c = strtoupper(trim((string)$c));
  if (!preg_match('/^[A-Z0-9]{4}$/', $c)) fail('Room codes are 4 letters and numbers.');
  return $c;
}
function path_of(string $code, string $suffix = ''): string { return room_dir() . "/$code$suffix.php"; }

/** Opens a room under a lock, lets $fn change it, and saves if $fn returns true. */
function with_room(string $code, bool $write, callable $fn): mixed {
  $f = @fopen(path_of($code), $write ? 'r+' : 'r');
  if (!$f) fail('That room does not exist. Check the code, or start a new room.');
  flock($f, $write ? LOCK_EX : LOCK_SH);
  $s = json_decode(substr((string)stream_get_contents($f), strlen(GUARD)), true);
  if (!is_array($s)) { fclose($f); fail('That room could not be read. Start a new room.'); }
  try {
    $r = $fn($s);
    if ($write) {
      $s['v']++; $out = GUARD . json_encode($s, JSON_UNESCAPED_UNICODE);
      rewind($f); ftruncate($f, 0); fwrite($f, $out); fflush($f);
    }
    return $r;
  } finally { flock($f, LOCK_UN); fclose($f); }
}
/** Who has the page open. Returns [ids of players online, number of watchers]. */
function presence(string $code, ?string $who, ?string $was = null): array {
  $f = @fopen(path_of($code, '-here'), 'c+'); if (!$f) return [[], 0];
  flock($f, LOCK_EX); $now = time();
  $h = json_decode(substr((string)stream_get_contents($f), strlen(GUARD)), true) ?: [];
  $joined = $was !== null && $was !== $who && isset($h[$was]); // a watcher who took a seat
  if ($joined) unset($h[$was]);
  if ($joined || ($who !== null && $now - ($h[$who] ?? 0) >= 5)) {
    if ($who !== null) $h[$who] = $now; $h = array_filter($h, fn($t) => $now - $t < 60);
    if (count($h) <= 60) { rewind($f); ftruncate($f, 0); fwrite($f, GUARD . json_encode($h)); fflush($f); }
  }
  flock($f, LOCK_UN); fclose($f);
  $on = array_keys(array_filter($h, fn($t) => $now - $t < 25));
  $on = array_map('strval', $on);
  $watch = array_filter($on, fn($k) => str_starts_with($k, 'w'));
  return [array_values(array_diff($on, $watch)), count($watch)];
}
function me_in(array $s, mixed $key): ?string {
  if (!is_string($key) || strlen($key) !== 32) return null;
  foreach ($s['players'] as $p) if (hash_equals($p['key'], $key)) return $p['id'];
  return null;
}
function need_me(array $s, mixed $key): string {
  $me = me_in($s, $key); if ($me === null) fail('You are not in this game.');
  return $me;
}
function clean_name(mixed $n): string {
  $n = is_string($n) ? $n : '';
  $n = trim((string)preg_replace('/[\p{C}\s]+/u', ' ', $n));
  preg_match('/^.{1,14}/u', $n, $m); $n = trim($m[0] ?? '');
  if ($n === '') fail('Enter a name so your friends know who you are.');
  return $n;
}
function tidy(string $dir): void {
  $files = glob("$dir/*.php") ?: []; $cut = time() - KEEP_DAYS * 86400; $n = 0;
  foreach ($files as $f) { if (@filemtime($f) < $cut) @unlink($f); elseif (!str_contains($f, '-here')) $n++; }
  if ($n >= MAX_ROOMS) fail('Too many rooms are open right now. Try again later.');
}
function full(array $s, ?string $me, ?string $who): array {
  [$on, $w] = presence($s['room'], $me ?? $who, $who);
  return ['state' => view($s, $me), 'on' => $on, 'watching' => $w];
}

try {
  if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $code = code_of($_GET['room'] ?? '');
    $s = with_room($code, false, fn($s) => $s);
    $me = me_in($s, $_SERVER['HTTP_X_SEAT'] ?? null);
    $who = preg_match('/^w[a-z0-9]{6,16}$/', (string)($_GET['w'] ?? '')) ? (string)$_GET['w'] : null;
    if ((int)($_GET['v'] ?? 0) === $s['v'] && (string)($_GET['me'] ?? '') === (string)$me) {
      [$on, $w] = presence($code, $me ?? $who, $who); reply(['same' => true, 'on' => $on, 'watching' => $w]);
    }
    reply(full($s, $me, $who));
  }
  if ($_SERVER['REQUEST_METHOD'] !== 'POST') reply(['error' => 'Not allowed.'], 405);
  $who = null;
  $raw = (string)file_get_contents('php://input', false, null, 0, 4096);
  $q = json_decode($raw, true); if (!is_array($q)) fail('That request was not understood.');
  $do = $q['a'] ?? ''; $key = $q['key'] ?? null;
  if (is_string($q['w'] ?? null) && preg_match('/^w[a-z0-9]{6,16}$/', $q['w'])) $who = $q['w'];

  if ($do === 'create') {
    $name = clean_name($q['name'] ?? ''); $dir = room_dir(); tidy($dir);
    $abc = 'BCDFGHJKMNPQRSTVWXZ23456789';
    for ($i = 0; $i < 40; $i++) {
      $code = ''; for ($k = 0; $k < 4; $k++) $code .= $abc[random_int(0, strlen($abc) - 1)];
      $f = @fopen(path_of($code), 'x'); if (!$f) continue;
      $s = new_room($code, $name); flock($f, LOCK_EX); fwrite($f, GUARD . json_encode($s, JSON_UNESCAPED_UNICODE)); fflush($f); flock($f, LOCK_UN); fclose($f);
      @chmod(path_of($code), 0600);
      reply(['key' => $s['players'][0]['key']] + full($s, $s['players'][0]['id'], null));
    }
    fail('Could not open a room. Try again.');
  }

  $code = code_of($q['room'] ?? '');
  $out = with_room($code, true, function (array &$s) use ($do, $key, $q) {
    if ($do === 'join') {
      $name = clean_name($q['name'] ?? '');
      if ($s['phase'] !== 'lobby') fail('This game has already started. You can still watch.');
      if (count($s['players']) >= 4) fail('This room is full. You can still watch.');
      foreach ($s['players'] as $p) if (strcasecmp($p['name'], $name) === 0) fail('Someone here already has that name. Pick another.');
      $p = new_player($name); $s['players'][] = $p;
      return ['key' => $p['key'], 'me' => $p['id'], 's' => $s];
    }
    $me = need_me($s, $key);
    $host = function () use ($s, $me) { if ($s['host'] !== $me) fail('Only the host can do that.'); };
    switch ($do) {
      case 'move': play_move($s, $me, is_array($q['m'] ?? null) ? $q['m'] : []); break;
      case 'start': $host(); if ($s['phase'] === 'play') fail('The game has already started.'); start_game($s); break;
      case 'lobby': $host(); if ($s['phase'] !== 'over') fail('Finish this game first.');
        $s['players'] = array_values(array_filter($s['players'], fn($p) => !$p['out'])); $s['phase'] = 'lobby'; $s['log'] = []; break;
      case 'leave': remove_player($s, $me, 'left'); break;
      case 'remove': $host(); remove_player($s, (string)($q['id'] ?? ''), 'removed'); break;
      default: fail('That request was not understood.');
    }
    return ['s' => $s, 'me' => me_in($s, $key)];
  });
  $out['s']['v']++; // the saved copy is one version ahead of the one captured above
  reply((isset($out['key']) ? ['key' => $out['key']] : []) + full($out['s'], $out['me'], $who));
} catch (RuleError $e) {
  reply(['error' => $e->getMessage()], 400);
} catch (Throwable $e) {
  error_log('perihelion: ' . $e->getMessage()); reply(['error' => 'Something went wrong on the server. Try again.'], 500);
}
