<?php
declare(strict_types=1);

// Glimmerwilds: befriend creatures, then help one grow for free at the end of each turn.
// Market rows 0-2 are the three stages. Rows 3 and 4 show one rare and one legendary creature.
const WILDS_GOAL = 18;

function wildsDeal(array &$room, int $first, array $catalog): void {
    $n = count($room['players']);
    checkMove($n >= 2 && $n <= 4 && isset($room['players'][$first]));
    $decks = array_fill(0, 5, []);
    foreach ($catalog['cards'] as $card) $decks[$card['tier'] - 1][] = $card['id'];
    foreach ($decks as $i => &$deck) {
        shuffle($deck);
        $market[$i] = array_splice($deck, 0, $i < 3 ? 4 : 1);
    }
    unset($deck);
    foreach ($room['players'] as &$p) $p += ['grown' => []];
    unset($p);
    $room = [
        'id' => $room['id'], 'version' => $room['version'], 'players' => $room['players'],
        'variant' => $room['variant'],
        'turn' => $first, 'first' => $first, 'round' => 1, 'phase' => 'play', 'final' => false,
        'bank' => array_fill_keys(GEMS, [2 => 4, 3 => 5, 4 => 7][$n]) + ['gold' => 5],
        'decks' => $decks, 'market' => $market, 'nobles' => [], 'log' => [], 'winners' => [],
    ];
}

// Pairs of [creature in play, next stage] the player may choose between. Only bonuses count
// toward growth, and the next stage can wait on the table or in the player's own hand.
function growthOptions(array $room, array $p, array $cards): array {
    $waiting = array_filter(array_merge($p['reserved'], ...$room['market']), 'is_int');
    $options = [];
    foreach ($p['cards'] as $id) {
        $grows = $cards[$id]['grows'] ?? null;
        if (!$grows || $p['bonuses'][$grows['color']] < $grows['amount']) continue;
        foreach ($waiting as $next) {
            if ($cards[$next]['creature'] === $grows['into']) $options[] = [$id, $next];
        }
    }
    return $options;
}

function befriend(array &$p, array $card, int $sign = 1): void {
    $p['bonuses'][$card['bonus']] += $sign * ($card['quantity'] ?? 1);
    $p['score'] += $sign * $card['points'];
}

function canBefriend(array $p, array $card): bool {
    $wilds = $card['cost']['gold'] ?? 0;
    foreach (GEMS as $c) $wilds += max(0, $card['cost'][$c] - $p['bonuses'][$c] - $p['tokens'][$c]);
    return $wilds <= $p['tokens']['gold'];
}

// No charms to take, no room to reserve and nothing affordable.
function wildsStranded(array $room, array $p, array $cards): bool {
    if (array_sum($room['bank']) > $room['bank']['gold']) return false;
    $stages = array_filter(array_merge(...array_slice($room['market'], 0, 3)), 'is_int');
    if (count($p['reserved']) < 3 && $stages) return false;
    foreach (array_filter(array_merge($p['reserved'], ...$room['market']), 'is_int') as $id) {
        if (canBefriend($p, $cards[$id])) return false;
    }
    return true;
}

function wildsClose(array &$room, array $catalog, bool $grow = true): void {
    $p = &$room['players'][$room['turn']];
    if (array_sum($p['tokens']) > 10) {
        $room['phase'] = 'return';
        return;
    }
    if ($grow && growthOptions($room, $p, $catalog['cards'])) {
        $room['phase'] = 'grow';
        return;
    }
    $room['phase'] = 'play';
    $room['final'] = $room['final'] || $p['score'] >= WILDS_GOAL;
    $room['turn'] = ($room['turn'] + 1) % count($room['players']);
    if ($room['turn'] !== $room['first']) return;
    if (!$room['final']) {
        $room['round']++;
        return;
    }
    $room['phase'] = 'over';
    $best = null;
    foreach ($room['players'] as $i => $player) {
        // Ties go to whoever raised more creatures, then to the larger group of companions.
        $rank = [$player['score'], count($player['grown']), count($player['cards'])];
        if ($best === null || $rank > $best) {
            $best = $rank;
            $room['winners'] = [];
        }
        if ($best === $rank) $room['winners'][] = $i;
    }
}

function wildsPlay(array &$room, int $me, array $move, array $catalog): void {
    checkMove($room['turn'] === $me, 'It’s another player’s turn.');
    $p = &$room['players'][$me];
    $bank = &$room['bank'];
    $cards = $catalog['cards'];
    $phase = $room['phase'];
    $action = $move['action'];
    $id = $move['card'] ?? null;
    $pieces = $move['pieces'] ?? [];
    checkMove(is_array($pieces) && array_is_list($pieces) && count($pieces) <= 13);
    $grow = true;
    if ($phase === 'play' && $action === 'take') {
        takeTokens($bank, $p, $pieces);
        recordMove($room, 'take', ['pieces' => $pieces]);
    } elseif ($phase === 'play' && $action === 'reserve') {
        $tier = $move['tier'] ?? (is_int($id) ? $cards[$id]['tier'] ?? 0 : 0);
        checkMove($tier <= 3, 'Rare and legendary creatures cannot be reserved.');
        reserveCard($room, $p, $move, $cards);
    } elseif ($phase === 'play' && $action === 'buy') {
        $hand = in_array($id, $p['reserved'], true);
        $card = takeCard($room, $p, $move, true, $cards);
        transfer($p['tokens'], $bank, $pieces);
        checkMove(wildsDue($card['cost'], $p['bonuses'], $pieces) === count(array_keys($pieces, 'gold', true)),
            'Payment does not match the price.');
        $p['cards'][] = $id;
        befriend($p, $card);
        recordMove($room, 'buy', ['card' => $id, 'hand' => $hand, 'pieces' => $pieces]);
    } elseif ($phase === 'play' && $action === 'pass') {
        checkMove(wildsStranded($room, $p, $cards), 'You can still make a move.');
        recordMove($room, 'pass', []);
    } elseif ($phase === 'grow' && $action === 'grow') {
        $into = $move['into'] ?? null;
        checkMove(in_array([$id, $into], growthOptions($room, $p, $cards), true), 'That creature cannot grow right now.');
        // The earlier stage is tucked away. It stops scoring but still breaks ties.
        befriend($p, $cards[$id], -1);
        array_splice($p['cards'], array_search($id, $p['cards'], true), 1);
        $p['grown'][] = $id;
        $hand = in_array($into, $p['reserved'], true);
        takeCard($room, $p, ['card' => $into], true, $cards);
        $p['cards'][] = $into;
        befriend($p, $cards[$into]);
        recordMove($room, 'grow', ['card' => $id, 'into' => $into, 'hand' => $hand]);
        $grow = false;
    } elseif ($phase === 'grow' && $action === 'pass') {
        $grow = false;
    } elseif ($phase === 'return' && $action === 'return') {
        checkMove(count($pieces) === array_sum($p['tokens']) - 10);
        transfer($p['tokens'], $bank, $pieces);
        recordMove($room, 'return', ['pieces' => $pieces]);
    } else {
        throw new DomainException('Finish the current choice first.');
    }
    if (array_key_exists('returns', $move)) {
        $back = $move['returns'];
        checkMove(in_array($action, ['take', 'reserve'], true) && is_array($back) && array_is_list($back) &&
            $back && count($back) === array_sum($p['tokens']) - 10);
        transfer($p['tokens'], $bank, $back);
        recordMove($room, 'return', ['pieces' => $back]);
    }
    wildsClose($room, $catalog, $grow);
    $room['log'] = array_slice($room['log'], -40);
}

// Growing is optional, so an expired turn only settles the token limit.
function wildsTimeout(array &$room, array $catalog): void {
    $p = &$room['players'][$room['turn']];
    $back = largestPiles($p['tokens'], 10);
    transfer($p['tokens'], $room['bank'], $back);
    if ($back) recordMove($room, 'return', ['pieces' => $back]);
    wildsClose($room, $catalog, false);
}
