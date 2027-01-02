<?php
// Run with php tests/splendor-clocks.php after the site build.
declare(strict_types=1);
require __DIR__.'/../dist/splendor/game.php';
require __DIR__.'/../dist/splendor/clocks.php';
$catalog = json_decode(file_get_contents(__DIR__.'/../dist/splendor/catalog.json'), true, 512, JSON_THROW_ON_ERROR);

function expectClock(bool $condition): void {
    if (!$condition) throw new RuntimeException('Failed at line '.debug_backtrace()[0]['line']);
}

// Exercise the clock wrapper separately from HTTP request handling.
function updateTable(array &$room, int $me, array $input, string $key): int {
    global $catalog;
    if ($input['action'] === 'start') deal($room, 0, $catalog);
    elseif ($input['action'] === 'rematch') $room = ['phase' => 'lobby'];
    else play($room, $me, $input, $catalog);
    return $me;
}

function clockTable(array $input): array {
    $r = ['id' => 'test', 'version' => 0, 'phase' => 'lobby', 'variant' => 'classic',
          'players' => [player('Alice', 'a'), player('Bob', 'b')], 'clock' => clockSettings($input)];
    clockUpdate($r, 0, ['action' => 'start'], 'a');
    return $r;
}

foreach ([['seconds' => -1], ['seconds' => '30'], ['stopwatch' => 1],
    ['seconds' => 9], ['seconds' => 3601], ['seconds' => 45.5]] as $bad) {
    try { clockSettings($bad); }
    catch (DomainException $e) { continue; }
    throw new RuntimeException('Invalid clock accepted');
}

foreach ([0, 10, 45, 3600] as $seconds) expectClock(clockSettings(compact('seconds'))['seconds'] === $seconds);

$r = clockTable([]);
expectClock(!isset($r['clock']['started']) && !expireClock($r, fn() => $catalog));

$r = clockTable(['stopwatch' => true]);
$r['clock']['started'] -= 120000;
expectClock(!expireClock($r, fn() => $catalog));
clockUpdate($r, 0, ['action' => 'reserve', 'tier' => 1], 'a');
expectClock($r['clock']['totals'][0] >= 120000 && $r['clock']['totals'][1] === 0);

$options = ['seconds' => 30, 'stopwatch' => true];
$r = clockTable($options);
$r['clock']['started'] -= 35000;
expectClock(expireClock($r, fn() => $catalog));
expectClock($r['turn'] === 1 && $r['clock']['totals'] === [30000, 0]);
expectClock(!expireClock($r, fn() => $catalog) && $r['log'][0]['action'] === 'timeout');
$r['clock']['started'] -= 30000;
$r['final'] = true;
expectClock(expireClock($r, fn() => $catalog) && $r['phase'] === 'over');
expectClock(!isset($r['clock']['started']) && $r['clock']['totals'] === [30000, 30000]);
clockUpdate($r, 0, ['action' => 'rematch'], 'a');
expectClock($r['clock'] === $options);

$r = clockTable($options);
$r['players'][0]['tokens']['ruby'] = 10;
$r['players'][0]['bonuses'] = array_fill_keys(GEMS, 4);
$start = $r['clock']['started'];
clockUpdate($r, 0, ['action' => 'reserve', 'tier' => 1], 'a');
expectClock($r['phase'] === 'return' && $r['clock']['started'] === $start);
$r['clock']['started'] -= 30000;
expectClock(expireClock($r, fn() => $catalog));
expectClock(array_sum($r['players'][0]['tokens']) === 10 && count($r['players'][0]['nobles']) === 1);
expectClock($r['phase'] === 'play' && $r['turn'] === 1);

$r = clockTable(['seconds' => 60]);
$r['players'][0]['bonuses'] = array_fill_keys(GEMS, 4);
clockUpdate($r, 0, ['action' => 'reserve', 'tier' => 1], 'a');
expectClock($r['phase'] === 'noble');
$r['clock']['started'] -= 60000;
expectClock(expireClock($r, fn() => $catalog));
expectClock($r['turn'] === 1 && count($r['players'][0]['nobles']) === 1 && !isset($r['clock']['totals']));
echo "Clock tests passed.\n";
