<?php
declare(strict_types=1);
// Base Duel tables own no counterfeiters, so every hook in that file leaves them unchanged.
require_once __DIR__.'/forgers.php';

// With the board's token legend at the bottom, the spiral starts upward.
const DUEL_SPIRAL = [12,7,8,13,18,17,16,11,6,1,2,3,4,9,14,19,24,23,22,21,20,15,10,5,0];
// Phases that wait for the active player. The last eight only occur with The Counterfeiters.
const DUEL_PENDING = ['match', 'steal', 'second', 'draft', 'recruit', 'gild', 'set', 'haul', 'bag', 'peek'];

function duelDeal(array &$room, int $first, array $catalog): void {
    checkMove(count($room['players']) === 2 && isset($room['players'][$first]));
    $decks = [[], [], []];
    foreach ($catalog['cards'] as $card) $decks[$card['tier'] - 1][] = $card['id'];
    foreach ($decks as $i => &$deck) {
        shuffle($deck);
        $market[$i] = array_splice($deck, 0, 5 - $i);
    }
    unset($deck);
    foreach ($room['players'] as $i => &$p) {
        $p['tokens']['pearl'] = 0;
        $p += ['privileges' => (int)($i !== $first), 'crowns' => 0, 'royals' => [],
            'prestige' => array_fill_keys(GEMS, 0), 'pairs' => []];
    }
    unset($p);
    $bag = [...GEMS, ...GEMS, ...GEMS, ...GEMS, 'pearl', 'pearl', 'gold', 'gold', 'gold'];
    $room['phase'] = 'play';
    $room += [
        'first' => $first, 'turn' => $first, 'round' => 1, 'extra' => false, 'replenished' => false,
        'board' => array_fill(0, 25, null), 'bag' => $bag, 'royals' => array_keys($catalog['royals']),
        'decks' => $decks, 'market' => $market, 'log' => [], 'winners' => [], 'final' => false,
    ];
    if (isset($catalog['forgers'])) forgerDeal($room, $catalog);
    duelFill($room);
}

// Shuffle the bag onto the empty spaces, following the printed spiral from the center.
function duelFill(array &$r): void {
    shuffle($r['bag']);
    foreach (DUEL_SPIRAL as $i) {
        if (!$r['bag']) break;
        if ($r['board'][$i] === null) $r['board'][$i] = array_pop($r['bag']);
    }
}

function duelView(array $room, int $me): array {
    foreach (['bag', 'royalDeck', 'forgerDeck'] as $pile) {
        if (isset($room[$pile])) $room[$pile] = count($room[$pile]);
    }
    // Scouted cards belong to the player who paid for the look.
    if (isset($room['peek'])) {
        $room['peek'] = $me === $room['turn'] ? array_slice($room['decks'][$room['peek']], -3) : null;
    }
    return viewFor($room, $me);
}

function duelLog(array &$r, string $text): void {
    recordMove($r, 'duel', ['text' => $text]);
}

function duelPrivilege(array &$r, int $who): void {
    $p = &$r['players'][$who];
    $other = &$r['players'][1 - $who];
    if ($p['privileges'] === 3) return;
    if ($p['privileges'] + $other['privileges'] === 3) $other['privileges']--;
    $p['privileges']++;
}

function duelPick(array &$r, mixed $index, bool $gold = false): string {
    checkMove(is_int($index) && isset($r['board'][$index]), 'Choose an occupied space.');
    $color = $r['board'][$index];
    checkMove(($color === 'gold') === $gold, 'Gold is only taken with a reservation.');
    $r['board'][$index] = null;
    $r['players'][$r['turn']]['tokens'][$color]++;
    return $color;
}

function duelLine(array &$r, mixed $indices): void {
    checkMove(is_array($indices) && array_is_list($indices) && count($indices) >= 1 && count($indices) <= 3);
    $taken = [];
    foreach ($indices as $index) $taken[] = duelPick($r, $index);
    sort($indices);
    for ($i = 1; $i < count($indices); $i++) {
        $a = $indices[$i - 1];
        $b = $indices[$i];
        $step = [intdiv($b, 5) - intdiv($a, 5), $b % 5 - $a % 5];
        checkMove(max($step[0], abs($step[1])) === 1 && ($i === 1 || $step === $previous),
            'Choose adjacent tokens in a straight line.');
        $previous = $step;
    }
    $penalty = (count($taken) === 3 && count(array_unique($taken)) === 1)
        || (array_count_values($taken)['pearl'] ?? 0) === 2;
    if ($penalty) duelPrivilege($r, 1 - $r['turn']);
    duelLog($r, 'took '.implode(', ', $taken).($penalty ? ' · rival gains a privilege' : ''));
}

function duelSpend(array &$r, array $p, mixed $pieces, ?array $price = null): void {
    checkMove(is_array($pieces) && array_is_list($pieces) && count($pieces) <= 25);
    foreach ($pieces as $color) {
        checkMove(is_string($color) && !empty($p['tokens'][$color]));
        $p['tokens'][$color]--;
    }
    if ($price !== null) {
        $paid = array_count_values($pieces);
        $remaining = 0;
        foreach ($price as $color => $amount) {
            $due = max(0, $amount - ($p['bonuses'][$color] ?? 0));
            checkMove(($paid[$color] ?? 0) <= $due);
            $remaining += $due - ($paid[$color] ?? 0);
        }
        checkMove($remaining === ($paid['gold'] ?? 0), 'Payment does not match the price.');
    }
    $r['players'][$r['turn']]['tokens'] = $p['tokens'];
    array_push($r['bag'], ...$pieces);
}

function duelEffect(array &$r, array $card): void {
    $turn = $r['turn'];
    switch ($card['effect']) {
        case 'extra':
            $r['extra'] = true;
            duelLog($r, 'earned another turn');
            break;
        case 'privilege':
            duelPrivilege($r, $turn);
            duelLog($r, 'claimed a privilege');
            break;
        case 'match':
            if (in_array($card['bonus'], $r['board'], true) || forgerFlexible($r)) {
                $r['phase'] = 'match';
                $r['match'] = $card['bonus'];
            }
            break;
        case 'steal':
            $tokens = $r['players'][1 - $turn]['tokens'];
            if (array_sum($tokens) > $tokens['gold']) $r['phase'] = 'steal';
            break;
        default:
            if ($card['effect']) forgerRoyal($r, $card['effect']);
    }
}

function duelBuy(array &$r, array $move, array $catalog): void {
    $p = &$r['players'][$r['turn']];
    $card = takeCard($r, $p, $move, true, $catalog['cards']);
    $pieces = $move['pieces'] ?? [];
    if (isset($r['forgers'])) forgerPay($r, $pieces, $card['cost'], $move['glass'] ?? [], $catalog);
    else duelSpend($r, $p, $pieces, $card['cost']);
    $bonus = $card['bonus'];
    if ($bonus === 'wild') {
        $bonus = $move['pair'] ?? null;
        checkMove(in_array($bonus, GEMS, true) && $p['bonuses'][$bonus] > 0,
            'Pair this jewel with one of your existing bonuses.');
        $p['pairs'][$card['id']] = $bonus;
    }
    if ($bonus !== 'none') {
        $p['bonuses'][$bonus] += $card['quantity'];
        $p['prestige'][$bonus] += $card['points'];
    }
    $p['cards'][] = $card['id'];
    $p['score'] += $card['points'];
    $p['crowns'] += $card['crowns'];
    $label = $bonus === 'none' ? 'a jewel' : "a $bonus jewel";
    duelLog($r, "bought $label · +{$card['points']} prestige · +{$card['crowns']} crowns");
    duelEffect($r, $card);
}

// The ability, Royal, discard and victory check must resolve in this order.
function duelFinish(array &$r, array $catalog): void {
    if (in_array($r['phase'], DUEL_PENDING, true)) return;
    $p = $r['players'][$r['turn']];
    // A bribed Royal never uses up one of the two that crowns attract.
    $courted = count($p['royals']) - ($p['bribes'] ?? 0);
    if ($p['crowns'] >= 3 * (1 + $courted) && $courted < 2 && $r['royals']) {
        $r['phase'] = 'royal';
        return;
    }
    $won = $p['score'] >= 20 || $p['crowns'] >= forgerGoal($p, 'crowns', $catalog)
        || max($p['prestige']) >= forgerGoal($p, 'color', $catalog);
    if (!$won && empty($r['settled']) && forgerTricks($r)) {
        $r['phase'] = 'tricks';
        return;
    }
    if (duelLoad($p) > 10) {
        $r['phase'] = 'return';
        return;
    }
    if ($won) {
        $r['phase'] = 'over';
        $r['winners'] = [$r['turn']];
        return;
    }
    if (!$r['extra']) $r['turn'] = 1 - $r['turn'];
    $r['extra'] = $r['replenished'] = false;
    if (isset($r['forgers'])) $r['used'] = [];
    unset($r['settled']);
    $r['phase'] = 'play';
    $r['newTurn'] = true;
    $r['round']++;
}

function duelPlay(array &$r, int $me, array $move, array $catalog): void {
    checkMove($r['turn'] === $me, 'It’s another player’s turn.');
    $p = &$r['players'][$me];
    $action = $move['action'];
    $index = $move['index'] ?? null;
    $phase = $r['phase'];
    unset($r['newTurn']);
    $r['log'] = array_slice($r['log'], -38);
    if ($phase === 'play' && $action === 'privilege') {
        checkMove(!$r['replenished'] && $p['privileges'] > 0, 'Use privileges before replenishing.');
        // One counterfeiter lets the first scroll spent each turn take two tokens.
        $indices = $move['indices'] ?? [$index];
        $double = owns($p, FORGE_SCROLL) && !in_array(FORGE_SCROLL, $r['used'], true);
        checkMove(is_array($indices) && array_is_list($indices) && count($indices) >= 1 && count($indices) <= ($double ? 2 : 1));
        if ($double) $r['used'][] = FORGE_SCROLL;
        $taken = [];
        foreach ($indices as $i) $taken[] = duelPick($r, $i);
        $p['privileges']--;
        duelLog($r, 'spent a privilege for '.implode(', ', $taken));
        return;
    }
    if ($phase === 'play' && $action === 'replenish') {
        checkMove(!$r['replenished'] && $r['bag'], 'The bag is empty.');
        duelFill($r);
        $r['replenished'] = true;
        duelPrivilege($r, 1 - $me);
        duelLog($r, 'refilled the board · rival gains a privilege');
        return;
    }
    if ($phase === 'play' && $action === 'take') {
        duelLine($r, $move['indices'] ?? null);
    } elseif ($phase === 'play' && $action === 'reserve') {
        duelPick($r, $index, true);
        $card = duelReserve($r, $move, $catalog);
        duelLog($r, "took gold and reserved a level {$card['tier']} jewel");
        if (owns($p, FORGE_HANDS) && forgerCanReserve($r)) $r['phase'] = 'second';
    } elseif ($phase === 'play' && $action === 'buy') {
        duelBuy($r, $move, $catalog);
    } elseif ($phase === 'match' && $action === 'match') {
        $indices = $move['indices'] ?? [$index];
        checkMove(is_array($indices) && array_is_list($indices) && count($indices) <= 2);
        // Without a matching token on the board, the counterfeiter's offer may be declined.
        checkMove($indices || !in_array($r['match'], $r['board'], true), 'Take a matching token.');
        $flexible = forgerFlexible($r);
        $taken = [];
        foreach ($indices as $i) $taken[] = duelPick($r, $i);
        if ($taken && $taken !== [$r['match']]) {
            checkMove($flexible && (count($taken) === 1 || $taken === [$r['match'], $r['match']]));
            $r['used'][] = FORGE_MATCH;
        }
        unset($r['match']);
        $r['phase'] = 'play';
        if ($taken) duelLog($r, 'took '.implode(', ', $taken).' from the board');
    } elseif ($phase === 'steal' && $action === 'steal') {
        $color = $move['color'] ?? null;
        checkMove($color !== 'gold');
        transfer($r['players'][1 - $me]['tokens'], $p['tokens'], [$color]);
        $r['phase'] = 'play';
        duelLog($r, "stole $color");
    } elseif ($phase === 'royal' && $action === 'royal') {
        duelRoyal($r, $move['royal'] ?? null, $catalog);
    } elseif ($phase === 'return' && $action === 'return') {
        $pieces = $move['pieces'] ?? null;
        checkMove(is_array($pieces) && count($pieces) === duelLoad($p) - 10);
        checkMove(!owns($p, FORGE_LIMIT) || !in_array('glass', $pieces, true), 'Glassware is not part of your limit.');
        duelSpend($r, $p, $pieces);
        duelLog($r, 'returned '.implode(', ', $pieces));
    } elseif (!isset($r['forgers']) || !forgerPlay($r, $move, $catalog)) {
        throw new DomainException('Finish the current action first.');
    }
    duelFinish($r, $catalog);
}

function duelReserve(array &$r, array $move, array $catalog): array {
    $p = &$r['players'][$r['turn']];
    checkMove(count($p['reserved']) < duelHands($p), 'Your hand of reserved jewels is full.');
    $card = takeCard($r, $p, $move, false, $catalog['cards']);
    $p['reserved'][] = $card['id'];
    return $card;
}

function duelRoyal(array &$r, mixed $id, array $catalog): void {
    $p = &$r['players'][$r['turn']];
    $pos = array_search($id, $r['royals'], true);
    checkMove($pos !== false);
    array_splice($r['royals'], $pos, 1);
    $card = $catalog['royals'][$id];
    $p['royals'][] = $id;
    $p['score'] += $card['points'];
    $r['phase'] = 'play';
    duelLog($r, "claimed a Royal · +{$card['points']} prestige");
    duelEffect($r, $card);
}

function duelTimeout(array &$r, array $catalog): void {
    // A missed main action is skipped. Mandatory choices already earned still resolve.
    if ($r['phase'] === 'play') {
        // Time is up, so offers that cost something are not made either.
        $r['settled'] = true;
        duelFinish($r, $catalog);
    }
    while (!isset($r['newTurn']) && $r['phase'] !== 'over') {
        $tokens = $r['players'][1 - $r['turn']]['tokens'];
        unset($tokens['gold']);
        $p = $r['players'][$r['turn']];
        $hand = $p['tokens'];
        if (owns($p, FORGE_LIMIT)) unset($hand['glass']);
        $choice = match ($r['phase']) {
            'steal' => ['color' => array_search(max($tokens), $tokens, true)],
            'match' => ['index' => duelFind($r, $r['match'])],
            'royal' => ['royal' => $r['royals'][0]],
            'return' => ['pieces' => largestPiles($hand, 10)],
            default => forgerDefault($r),
        };
        duelPlay($r, $r['turn'], $choice + ['action' => $r['phase']], $catalog);
    }
}

// The first token of a color, or the first of any color but gold.
function duelFind(array $r, string $color): int {
    $at = array_search($color, $r['board'], true);
    return $at !== false ? $at : array_key_first(array_filter($r['board'], fn($c) => $c && $c !== 'gold'));
}
