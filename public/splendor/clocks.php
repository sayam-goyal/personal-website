<?php
declare(strict_types=1);

function clockNow(): int {
    return (int) floor(microtime(true) * 1000);
}

// Off, or any whole number of seconds from ten to an hour.
function clockSettings(array $input): array {
    $seconds = $input['seconds'] ?? 0;
    $stopwatch = $input['stopwatch'] ?? false;
    checkMove(($seconds === 0 || (is_int($seconds) && $seconds >= 10 && $seconds <= 3600)) && is_bool($stopwatch),
        'Choose a valid time control.');
    return compact('seconds', 'stopwatch');
}

// Bill the player only once the entire turn is complete, including follow-up choices.
function finishClock(array &$room, int $seat, int $now): void {
    $clock = &$room['clock'];
    if ($clock['stopwatch']) {
        $elapsed = max(0, $now - $clock['started']);
        if ($clock['seconds']) $elapsed = min($elapsed, $clock['seconds'] * 1000);
        $clock['totals'][$seat] += $elapsed;
    }
    if ($room['phase'] === 'over') unset($clock['started']);
    else $clock['started'] = $now;
}

function clockUpdate(array &$room, int $me, array $input, string $key): int {
    $clock = $room['clock'] ?? clockSettings([]);
    $seat = $room['turn'] ?? null;
    $round = $room['round'] ?? null;
    $now = clockNow();
    $me = updateTable($room, $me, $input, $key);
    $newTurn = $room['newTurn'] ?? false;
    unset($room['newTurn']);
    if ($input['action'] === 'rematch') {
        $room['clock'] = clockSettings($clock);
    } elseif ($input['action'] === 'start') {
        $room['clock'] = clockSettings($clock);
        if ($clock['seconds'] || $clock['stopwatch']) $room['clock']['started'] = $now;
        if ($clock['stopwatch']) $room['clock']['totals'] = array_fill(0, count($room['players']), 0);
    } elseif (isset($clock['started']) &&
        ($newTurn || $room['turn'] !== $seat || $room['round'] !== $round || $room['phase'] === 'over')) {
        finishClock($room, $seat, $now);
    }
    return $me;
}

function finishTimeout(array &$room, array $catalog): void {
    $p = &$room['players'][$room['turn']];
    $back = largestPiles($p['tokens'], tokenLimit($p));
    transfer($p['tokens'], $room['bank'], $back);
    if ($back) recordMove($room, 'return', ['pieces' => $back]);
    $choice = null;
    foreach ($room['nobles'] as $id) {
        if (eligible($p, $catalog['nobles'][$id])) {
            $choice = $id;
            break;
        }
    }
    endTurn($room, $p, $catalog['nobles'], $choice);
}

// Called under the table lock, before accepting a move or returning an unchanged poll.
// Advance only one turn on reconnect, so the next seat always has a full turn.
function expireClock(array &$room, callable $catalog, ?callable $finish = null): bool {
    $clock = $room['clock'] ?? null;
    if (!isset($clock['started']) || !$clock['seconds']) return false;
    $now = clockNow();
    if ($now < $clock['started'] + $clock['seconds'] * 1000) return false;
    $seat = $room['turn'];
    recordMove($room, 'timeout', []);
    ($finish ?? 'finishTimeout')($room, $catalog());
    unset($room['newTurn']);
    $room['log'] = array_slice($room['log'], -40);
    finishClock($room, $seat, $now);
    return true;
}
