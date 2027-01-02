<?php
declare(strict_types=1);

// Splendor Duel: The Counterfeiters. Ids match the archive's card numbers minus one.
// Cards 0-7 turn glassware into gems or pearls while buying. The rest have their own rule.
const FORGE_SCROLL = 8;   // The first privilege each turn takes two tokens.
const FORGE_EXTRA = 9;    // Glass and a privilege buy another turn.
const FORGE_THEFT = 10;   // Glass and a privilege steal a token.
const FORGE_BRIBE = 11;   // Glass buys a Royal, one more for each Royal already owned.
const FORGE_LIMIT = 12;   // Glass is ignored by the ten-token limit.
const FORGE_SCOUT = 13;   // Two glass reserve the best of three hidden cards.
const FORGE_CROWNS = 14;  // Two crowns, once.
const FORGE_HANDS = 15;   // Hold five reservations and reserve two at a time.
const FORGE_MATCH = 16;   // Matching takes two tokens, or any one.

function owns(array $p, int $forger): bool {
    return in_array($forger, $p['forgers'] ?? [], true);
}

// Each counterfeiter works once per turn.
function forgerReady(array $r, int $forger): bool {
    return owns($r['players'][$r['turn']], $forger) && !in_array($forger, $r['used'], true);
}

function duelLoad(array $p): int {
    return array_sum($p['tokens']) - (owns($p, FORGE_LIMIT) ? $p['tokens']['glass'] : 0);
}

function duelHands(array $p): int {
    return owns($p, FORGE_HANDS) ? 5 : 3;
}

// Two Royals lower one victory condition from ten to nine.
function forgerGoal(array $p, string $goal, array $catalog): int {
    foreach ($p['royals'] as $id) {
        if ($catalog['royals'][$id]['effect'] === $goal.'9') return 9;
    }
    return 10;
}

function forgerLoose(array $r): bool {
    return (bool) array_filter($r['board'], fn($c) => $c && $c !== 'gold');
}

function forgerFlexible(array $r): bool {
    return forgerReady($r, FORGE_MATCH) && forgerLoose($r);
}

function forgerCanReserve(array $r): bool {
    $p = $r['players'][$r['turn']];
    return count($p['reserved']) < duelHands($p) &&
        (array_filter($r['decks']) || array_filter(array_merge(...$r['market']), 'is_int'));
}

function forgerDeal(array &$r, array $catalog): void {
    array_push($r['bag'], 'glass', 'glass', 'glass', 'glass');
    foreach ($r['players'] as &$p) {
        $p['tokens']['glass'] = 0;
        $p += ['forgers' => [], 'bribes' => 0];
    }
    unset($p);
    // Twelve Royals are shuffled together and four attend the court.
    $royals = array_keys($catalog['royals']);
    shuffle($royals);
    $r['royals'] = array_splice($royals, 0, 4);
    $forgers = array_keys($catalog['forgers']);
    shuffle($forgers);
    $r['forgers'] = array_splice($forgers, 0, 3);
    $r += ['royalDeck' => $royals, 'forgerDeck' => $forgers, 'used' => []];
}

// Pay for a jewel or a counterfeiter. Bonuses apply first, then glassware conversions, then
// tokens. Gold stands in for anything, including the glass a conversion asks for.
function forgerPay(array &$r, mixed $pieces, array $price, mixed $glass, array $catalog): void {
    $p = $r['players'][$r['turn']];
    checkMove(is_array($glass) && array_is_list($glass) && count($glass) <= 14);
    $due = ['glass' => 0, 'gold' => 0];
    foreach ($price as $c => $amount) $due[$c] = max(0, $amount - ($p['bonuses'][$c] ?? 0));
    $times = [];
    foreach ($glass as $entry) {
        $id = is_array($entry) ? $entry[0] ?? null : null;
        $power = is_int($id) ? $catalog['forgers'][$id]['convert'] ?? null : null;
        checkMove($power && forgerReady($r, $id), 'That counterfeiter cannot help here.');
        $times[$id] = ($times[$id] ?? 0) + 1;
        $color = $power['color'] ?? $entry[1] ?? null;
        checkMove($times[$id] <= $power['times'] && is_string($color) && ($due[$color] ?? 0) > 0 &&
            (isset($power['color']) || in_array($color, GEMS, true)), 'That glassware is not needed.');
        $due[$color] = max(0, $due[$color] - $power['worth']);
        $due['glass'] += $power['glass'];
    }
    duelSpend($r, $p, $pieces);
    $paid = array_count_values($pieces);
    $wilds = $due['gold'];
    unset($due['gold']);
    foreach ($due as $c => $amount) {
        checkMove(($paid[$c] ?? 0) <= $amount, 'Payment does not match the price.');
        $wilds += $amount - ($paid[$c] ?? 0);
    }
    checkMove(!array_diff_key($paid, $due, ['gold' => 0]) && $wilds === ($paid['gold'] ?? 0),
        'Payment does not match the price.');
    array_push($r['used'], ...array_keys($times));
}

// Settle a fee in glassware. Gold may replace it.
function forgerFee(array &$r, mixed $pieces, int $amount): void {
    checkMove(is_array($pieces) && count($pieces) === $amount, 'That costs exactly '.$amount.' glassware.');
    foreach ($pieces as $c) checkMove($c === 'glass' || $c === 'gold');
    duelSpend($r, $r['players'][$r['turn']], $pieces);
}

function forgerGain(array &$r, int $id, array $catalog, string $verb): void {
    $p = &$r['players'][$r['turn']];
    $p['forgers'][] = $id;
    duelLog($r, $verb.' '.$catalog['forgers'][$id]['name']);
    if ($id === FORGE_CROWNS) {
        $p['crowns'] += 2;
        duelLog($r, 'forged 2 crowns');
    }
}

// Resolve a new Royal. The two that change a victory condition need no immediate step.
function forgerRoyal(array &$r, string $effect): void {
    $open = match ($effect) {
        'draft' => forgerCanReserve($r),
        'recruit' => $r['forgerDeck'] || array_filter($r['forgers'], 'is_int'),
        'gild' => in_array('gold', $r['board'], true),
        'set', 'haul' => forgerLoose($r),
        'bag' => (bool) $r['bag'],
        default => false,
    };
    if ($open) $r['phase'] = $effect;
}

// End-of-turn offers the player can afford right now, before the token limit is checked.
function forgerTricks(array $r): array {
    $p = $r['players'][$r['turn']];
    if (empty($p['forgers'])) return [];
    $funds = $p['tokens']['glass'] + $p['tokens']['gold'];
    $rival = $r['players'][1 - $r['turn']]['tokens'];
    $offers = [
        FORGE_EXTRA => $funds >= 1 && $p['privileges'] > 0 && !$r['extra'],
        FORGE_THEFT => $funds >= 1 && $p['privileges'] > 0 && array_sum($rival) > $rival['gold'],
        FORGE_BRIBE => $r['royals'] && $funds >= 1 + count($p['royals']),
        FORGE_SCOUT => $funds >= 2 && count($p['reserved']) < duelHands($p) && array_filter($r['decks']),
    ];
    return array_values(array_filter(array_keys(array_filter($offers)), fn($id) => forgerReady($r, $id)));
}

function forgerTrick(array &$r, array $move, array $catalog): void {
    $id = $move['forger'] ?? null;
    checkMove(in_array($id, forgerTricks($r), true), 'That offer is not available.');
    $p = &$r['players'][$r['turn']];
    forgerFee($r, $move['pieces'] ?? null, match ($id) {
        FORGE_BRIBE => 1 + count($p['royals']),
        FORGE_SCOUT => 2,
        default => 1,
    });
    $r['used'][] = $id;
    $r['phase'] = 'play';
    switch ($id) {
        case FORGE_EXTRA:
            $p['privileges']--;
            duelEffect($r, ['effect' => 'extra']);
            break;
        case FORGE_THEFT:
            $p['privileges']--;
            duelEffect($r, ['effect' => 'steal']);
            break;
        case FORGE_BRIBE:
            $p['bribes']++;
            // Only a bribed Royal is replaced from the deck.
            duelRoyal($r, $move['royal'] ?? null, $catalog);
            if ($r['royalDeck']) $r['royals'][] = array_pop($r['royalDeck']);
            break;
        case FORGE_SCOUT:
            $tier = $move['tier'] ?? null;
            checkMove(is_int($tier) && !empty($r['decks'][$tier - 1]), 'Choose a deck with cards left.');
            $r['peek'] = $tier - 1;
            $r['phase'] = 'peek';
            duelLog($r, "scouted the level $tier deck");
            break;
    }
}

// Handles every action that only exists with the expansion. Returns false if it is not one.
function forgerPlay(array &$r, array $move, array $catalog): bool {
    $p = &$r['players'][$r['turn']];
    $phase = $r['phase'];
    $action = $move['action'];
    if ($phase === 'play' && $action === 'hire') {
        $id = $move['forger'] ?? null;
        $pos = array_search($id, $r['forgers'], true);
        checkMove(is_int($id) && $pos !== false, 'Choose one of the face-up counterfeiters.');
        forgerPay($r, $move['pieces'] ?? [], $catalog['forgers'][$id]['cost'], $move['glass'] ?? [], $catalog);
        $r['forgers'][$pos] = array_pop($r['forgerDeck']);
        forgerGain($r, $id, $catalog, 'hired');
    } elseif ($phase === 'recruit' && $action === 'recruit') {
        // Leave out the card to take the unseen top of the deck instead.
        $id = $move['forger'] ?? null;
        $pos = $id === null ? null : array_search($id, $r['forgers'], true);
        checkMove($pos !== false && ($id !== null || $r['forgerDeck']));
        $next = array_pop($r['forgerDeck']);
        if ($id === null) $id = $next;
        else $r['forgers'][$pos] = $next;
        $r['phase'] = 'play';
        forgerGain($r, $id, $catalog, 'recruited');
    } elseif (($phase === 'second' || $phase === 'draft') && $action === 'draft') {
        $card = duelReserve($r, $move, $catalog);
        $r['phase'] = 'play';
        duelLog($r, "reserved a level {$card['tier']} jewel");
    } elseif ($phase === 'second' && $action === 'pass') {
        $r['phase'] = 'play';
    } elseif ($phase === 'gild' && $action === 'gild') {
        duelPick($r, $move['index'] ?? null, true);
        $r['phase'] = 'play';
        duelLog($r, 'took gold from the board');
    } elseif (($phase === 'set' || $phase === 'haul') && $action === $phase) {
        $indices = $move['indices'] ?? null;
        checkMove(is_array($indices) && array_is_list($indices) && count($indices) <= ($phase === 'set' ? 4 : 3));
        $taken = [];
        foreach ($indices as $i) $taken[] = duelPick($r, $i);
        checkMove($phase === 'haul' || count(array_unique($taken)) <= 1, 'Those tokens must all match.');
        $r['phase'] = 'play';
        if ($taken) duelLog($r, 'took '.implode(', ', $taken).' from the board');
    } elseif ($phase === 'bag' && $action === 'bag') {
        $count = $move['count'] ?? null;
        checkMove(is_int($count) && $count >= 0 && $count <= 2, 'Draw up to two tokens.');
        shuffle($r['bag']);
        $drawn = array_splice($r['bag'], 0, $count);
        foreach ($drawn as $c) $p['tokens'][$c]++;
        $r['phase'] = 'play';
        if ($drawn) duelLog($r, 'drew '.implode(', ', $drawn).' from the bag');
    } elseif ($phase === 'tricks' && $action === 'trick') {
        forgerTrick($r, $move, $catalog);
    } elseif ($phase === 'tricks' && $action === 'done') {
        $r['settled'] = true;
        $r['phase'] = 'play';
    } elseif ($phase === 'peek' && $action === 'keep') {
        $deck = &$r['decks'][$r['peek']];
        $drawn = array_splice($deck, -3);
        $pos = array_search($move['card'] ?? null, $drawn, true);
        checkMove($pos !== false, 'Choose one of the scouted cards.');
        $p['reserved'][] = $drawn[$pos];
        array_splice($drawn, $pos, 1);
        array_unshift($deck, ...$drawn);
        unset($deck, $r['peek']);
        $r['phase'] = 'play';
        duelLog($r, 'kept one scouted jewel');
    } else {
        return false;
    }
    return true;
}

// Plain choices for a player whose time ran out.
function forgerDefault(array $r): array {
    $loose = array_keys(array_filter($r['board'], fn($c) => $c && $c !== 'gold'));
    $jewels = array_values(array_filter(array_merge(...$r['market']), 'is_int'));
    return match ($r['phase']) {
        'tricks' => ['action' => 'done'],
        'second' => ['action' => 'pass'],
        'bag' => ['action' => 'bag', 'count' => 2],
        'draft' => ['action' => 'draft'] + ($jewels ? ['card' => $jewels[0]]
            : ['tier' => array_key_first(array_filter($r['decks'])) + 1]),
        'recruit' => ['action' => 'recruit', 'forger' => array_values(array_filter($r['forgers'], 'is_int'))[0] ?? null],
        'gild' => ['action' => 'gild', 'index' => array_search('gold', $r['board'], true)],
        'set' => ['action' => 'set', 'indices' => array_slice(array_keys($r['board'], $r['board'][$loose[0]], true), 0, 4)],
        'haul' => ['action' => 'haul', 'indices' => array_slice($loose, 0, 3)],
        'peek' => ['action' => 'keep', 'card' => array_slice($r['decks'][$r['peek']], -1)[0]],
    };
}
