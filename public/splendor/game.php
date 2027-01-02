<?php
declare(strict_types=1);

const GEMS = ['diamond', 'sapphire', 'emerald', 'ruby', 'onyx'];
const COLORS = [...GEMS, 'gold'];

function checkMove(bool $valid, string $message = 'That move is unavailable.'): void {
    if (!$valid) throw new DomainException($message);
}

function player(string $name, string $key): array {
    $name = trim($name);
    checkMove(preg_match('/^[^\p{C}]{1,20}$/uD', $name) === 1, 'Use a name of 1–20 characters.');
    return [
        'name' => $name, 'key' => $key, 'score' => 0, 'tokens' => array_fill_keys(COLORS, 0),
        'bonuses' => array_fill_keys(GEMS, 0), 'cards' => [], 'reserved' => [], 'nobles' => [],
    ];
}

function deal(array &$room, int $first, array $catalog): void {
    $n = count($room['players']);
    checkMove($n >= 2 && $n <= 4 && isset($room['players'][$first]));
    $decks = [[], [], []];
    foreach ($catalog['cards'] as $card) $decks[$card['tier'] - 1][] = $card['id'];
    foreach ($decks as $i => &$deck) {
        shuffle($deck);
        $market[$i] = array_splice($deck, 0, 4);
    }
    unset($deck);
    $variant = $room['variant'] ?? 'classic';
    $nobles = array_keys($catalog['nobles']);
    $count = $n + 1;
    if ($variant === 'marvel') {
        // Randomly flip each physical tile before selecting one per player.
        $nobles = array_map(fn($i) => $i + 4 * random_int(0, 1), range(0, 3));
        $count = $n;
        foreach ($room['players'] as &$seat) {
            $seat += ['avengers' => 0, 'time' => false, 'assemble' => false];
        }
        unset($seat);
    }
    shuffle($nobles);
    $room = [
        'id' => $room['id'], 'version' => $room['version'], 'players' => $room['players'],
        'turn' => $first, 'first' => $first, 'round' => 1, 'phase' => 'play', 'final' => false,
        'bank' => array_fill_keys(GEMS, [2 => 4, 3 => 5, 4 => 7][$n]) + ['gold' => 5],
        'variant' => $variant,
        'decks' => $decks, 'market' => $market, 'nobles' => array_slice($nobles, 0, $count),
        'log' => [], 'winners' => [],
    ];
}

function viewFor(array $room, int $me): array {
    $room['me'] = $me;
    foreach ($room['players'] as $i => &$p) {
        unset($p['key']);
        if ($i !== $me) $p['reserved'] = array_fill(0, count($p['reserved']), null);
    }
    if (isset($room['decks'])) $room['decks'] = array_map('count', $room['decks']);
    return $room;
}

function transfer(array &$from, array &$to, array $pieces): void {
    foreach ($pieces as $color) {
        checkMove(is_string($color) && isset($from[$color]) && $from[$color] > 0);
        $from[$color]--;
        $to[$color]++;
    }
}

function takeCard(array &$room, array &$p, array $move, bool $buy, array $cards): array {
    $tier = $move['tier'] ?? null;
    if ($tier !== null) {
        checkMove(!$buy && is_int($tier) && !empty($room['decks'][$tier - 1]));
        return $cards[array_pop($room['decks'][$tier - 1])];
    }
    $id = $move['card'] ?? null;
    checkMove(is_int($id) && isset($cards[$id]));
    $row = $cards[$id]['tier'] - 1;
    $pos = array_search($id, $room['market'][$row], true);
    if ($pos !== false) {
        $room['market'][$row][$pos] = array_pop($room['decks'][$row]);
    } else {
        $pos = array_search($id, $p['reserved'], true);
        checkMove($buy && $pos !== false);
        array_splice($p['reserved'], $pos, 1);
    }
    return $cards[$id];
}

function eligible(array $p, array $noble): bool {
    foreach ($noble['requirement'] as $color => $amount) {
        if ($p['bonuses'][$color] < $amount) return false;
    }
    return true;
}

// Store only public facts. Both the live board and history use these events.
// The API increments version once the entire request succeeds.
function recordMove(array &$room, string $action, array $details): void {
    $room['log'][] = [
        'version' => $room['version'] + 1, 'actor' => $room['turn'], 'action' => $action,
    ] + $details;
}

function tokenLimit(array $p): int {
    // Time occupies a slot but can never be spent or returned.
    return empty($p['time']) ? 10 : 9;
}

// Which tokens to hand back when nobody is there to choose: always from the tallest pile.
function largestPiles(array $tokens, int $limit): array {
    $back = [];
    while (array_sum($tokens) > $limit) {
        $back[] = $color = array_search(max($tokens), $tokens, true);
        $tokens[$color]--;
    }
    return $back;
}

function gauntlet(array $p): bool {
    return $p['time'] && min($p['bonuses']) >= 1 && $p['score'] >= 16;
}

function recruit(array &$room, array &$p, array $card): array {
    $earned = [];
    if ($card['time'] && !$p['time']) $earned['time'] = $p['time'] = true;
    $p['avengers'] += $card['avengers'];
    if ($p['assemble'] || $p['avengers'] < 3) return $earned;
    foreach ($room['players'] as &$seat) {
        if (!$seat['assemble']) continue;
        if ($seat['avengers'] >= $p['avengers']) return $earned;
        $seat['assemble'] = false;
        $seat['score'] -= 3;
        break;
    }
    $earned['assemble'] = $p['assemble'] = true;
    $p['score'] += 3;
    return $earned;
}

function endTurn(array &$room, array &$p, array $nobles, ?int $choice): void {
    if (array_sum($p['tokens']) > tokenLimit($p)) {
        $room['phase'] = 'return';
        return;
    }
    $options = array_filter($room['nobles'], fn($id) => eligible($p, $nobles[$id]));
    if (count($options) > 1 && $choice === null) {
        $room['phase'] = 'noble';
        return;
    }
    if ($options) {
        $id = $choice ?? reset($options);
        checkMove(in_array($id, $options, true));
        array_splice($room['nobles'], array_search($id, $room['nobles'], true), 1);
        $p['nobles'][] = $id;
        $p['score'] += $nobles[$id]['points'];
        recordMove($room, 'noble', ['noble' => $id]);
    }

    $room['phase'] = 'play';
    $marvel = ($room['variant'] ?? '') === 'marvel';
    // Stealing Assemble can remove the only qualifying player.
    $room['final'] = $marvel ? (bool)array_filter($room['players'], 'gauntlet')
                             : $room['final'] || $p['score'] >= 15;
    $room['turn'] = ($room['turn'] + 1) % count($room['players']);
    if ($room['turn'] !== $room['first']) return;
    if (!$room['final']) {
        $room['round']++;
        return;
    }

    $room['phase'] = 'over';
    $best = null;
    foreach ($room['players'] as $i => $candidate) {
        if ($marvel && !gauntlet($candidate)) continue;
        $rank = [$candidate['score'], (int)($marvel && $candidate['assemble']), -count($candidate['cards'])];
        if ($best === null || $rank > $best) {
            $best = $rank;
            $room['winners'] = [];
        }
        if ($best === $rank) $room['winners'][] = $i;
    }
}

// Three different gems (one of each if fewer colors remain) or a pair from a pile of four.
function takeTokens(array &$bank, array &$p, array $pieces): void {
    foreach ($pieces as $c) checkMove(in_array($c, GEMS, true));
    $available = count(array_filter(array_intersect_key($bank, $p['bonuses'])));
    $pair = count($pieces) === 2 && $pieces[0] === $pieces[1];
    checkMove($pair ? $bank[$pieces[0]] >= 4 :
        ($available && count($pieces) === min(3, $available) && count(array_unique($pieces)) === count($pieces)));
    transfer($bank, $p['tokens'], $pieces);
}

function reserveCard(array &$room, array &$p, array $move, array $cards): void {
    checkMove(count($p['reserved']) < 3, 'You already have three reserved cards.');
    $card = takeCard($room, $p, $move, false, $cards);
    $p['reserved'][] = $card['id'];
    $gold = $room['bank']['gold'] > 0;
    if ($gold) transfer($room['bank'], $p['tokens'], ['gold']);
    // Never expose a blind draw, even via an animation or a later history request.
    recordMove($room, 'reserve', [
        'tier' => $card['tier'], 'card' => isset($move['tier']) ? null : $card['id'],
        'gold' => $gold,
    ]);
}

// Wild tokens still owed once bonuses and the offered gems are counted. A few powers make
// each wild worth two of one color, and some prices ask for a wild outright.
function wildsDue(array $cost, array $bonuses, array $pieces, int $worth = 1): int {
    $paid = array_count_values($pieces);
    $wilds = $cost['gold'] ?? 0;
    foreach (GEMS as $c) {
        $due = max(0, $cost[$c] - $bonuses[$c]) - ($paid[$c] ?? 0);
        checkMove($due >= 0, 'Payment does not match the price.');
        $wilds += intdiv($due + $worth - 1, $worth);
    }
    return $wilds;
}

// The caller persists a turn only when every validation succeeds.
function play(array &$room, int $me, array $move, array $catalog): void {
    checkMove($room['turn'] === $me, 'It’s another player’s turn.');
    $p = &$room['players'][$me];
    $bank = &$room['bank'];
    $action = $move['action'];
    $pieces = $move['pieces'] ?? [];
    checkMove(is_array($pieces) && array_is_list($pieces) && count($pieces) <= 13);
    $choice = null;
    if ($room['phase'] === 'return') {
        checkMove($action === 'return' && count($pieces) === array_sum($p['tokens']) - tokenLimit($p));
        transfer($p['tokens'], $bank, $pieces);
        recordMove($room, $action, ['pieces' => $pieces]);
    } elseif ($room['phase'] === 'noble') {
        $choice = $move['noble'] ?? null;
        checkMove($action === 'noble' && is_int($choice));
    } elseif ($room['phase'] === 'play' && $action === 'take') {
        takeTokens($bank, $p, $pieces);
        recordMove($room, $action, ['pieces' => $pieces]);
    } elseif ($room['phase'] === 'play' && $action === 'reserve') {
        reserveCard($room, $p, $move, $catalog['cards']);
    } elseif ($room['phase'] === 'play' && $action === 'buy') {
        $hand = in_array($move['card'] ?? null, $p['reserved'], true);
        $card = takeCard($room, $p, $move, true, $catalog['cards']);
        transfer($p['tokens'], $bank, $pieces);
        checkMove(wildsDue($card['cost'], $p['bonuses'], $pieces) === count(array_keys($pieces, 'gold', true)),
            'Payment does not match the price.');
        $p['cards'][] = $card['id'];
        $p['bonuses'][$card['bonus']]++;
        $p['score'] += $card['points'];
        $earned = ($room['variant'] ?? '') === 'marvel' ? recruit($room, $p, $card) : [];
        recordMove($room, 'buy', ['card' => $card['id'], 'hand' => $hand, 'pieces' => $pieces] + $earned);
    } else {
        throw new DomainException('That action is unavailable.');
    }
    // A new client previews over-limit actions and commits both choices at once.
    // Existing sessions may still be waiting for a separate return action.
    if (array_key_exists('returns', $move)) {
        $back = $move['returns'];
        checkMove((in_array($action, ['take', 'reserve'], true) || !empty($earned['time'])) && is_array($back) &&
            array_is_list($back) && count($back) === array_sum($p['tokens']) - tokenLimit($p) && count($back) > 0);
        transfer($p['tokens'], $bank, $back);
        recordMove($room, 'return', ['pieces' => $back]);
    }
    endTurn($room, $p, $catalog['nobles'], $choice);
    $room['log'] = array_slice($room['log'], -40);
}
