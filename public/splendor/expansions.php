<?php
declare(strict_types=1);

// The Sun Never Sets and The Silk Road. Four modules stack on the base game in any mix.
// Decks 0-2 and market columns 0-3 hold base cards. Decks 3-5 and columns 4-5 hold the Orient.
const MODULES = ['sun' => ['orient', 'strongholds'], 'silk' => ['cities', 'posts']];
const POST_PAIR = 0;  // A pair also draws one gem of another color.
const POST_GIFT = 1;  // Every purchase returns one gem.
const POST_GOLD = 2;  // Each wild covers two of one color.
const POST_SCOUT = 3; // Blind reservations choose between two cards.
const POST_FAME = 4;  // One prestige per trading post.

// Both modules of the chosen box are on unless the host picks a different mix.
function moduleList(string $variant, mixed $wanted = null): array {
    $box = MODULES[$variant] ?? [];
    if ($wanted === null || !$box) return $box;
    $all = array_merge(...array_values(MODULES));
    checkMove(is_array($wanted) && count($wanted) <= count($all));
    foreach ($wanted as $name) checkMove(is_string($name) && in_array($name, $all, true));
    checkMove((bool) array_intersect($box, $wanted), 'Keep at least one module from this expansion.');
    return array_values(array_intersect($all, $wanted));
}

function using(array $room, string $module): bool {
    return in_array($module, $room['modules'] ?? [], true);
}

function hasPost(array $p, int $post): bool {
    return in_array($post, $p['posts'] ?? [], true);
}

function expansionDeal(array &$room, int $first, array $catalog): void {
    $n = count($room['players']);
    checkMove($n >= 2 && $n <= 4 && isset($room['players'][$first]));
    $modules = $room['modules'] ?? moduleList($room['variant']);
    $orient = in_array('orient', $modules, true);
    $decks = array_fill(0, 6, []);
    foreach ($catalog['cards'] as $card) $decks[$card['tier'] + (empty($card['orient']) ? -1 : 2)][] = $card['id'];
    foreach ($decks as &$deck) shuffle($deck);
    unset($deck);
    $market = [];
    for ($i = 0; $i < 3; $i++) {
        $market[$i] = array_splice($decks[$i], 0, 4);
        if ($orient) array_push($market[$i], ...array_splice($decks[$i + 3], 0, 2));
    }
    // Each box adds its own noble to the usual ten. Cities replace nobles altogether.
    $nobles = range(0, 9);
    foreach (array_keys(MODULES) as $i => $box) {
        if (array_intersect(MODULES[$box], $modules)) $nobles[] = 10 + $i;
    }
    shuffle($nobles);
    $cities = [];
    if (in_array('cities', $modules, true)) {
        $nobles = [];
        $tiles = range(0, 6);
        shuffle($tiles);
        // Three tiles, each on a random side.
        $cities = array_map(fn($tile) => $tile * 2 + random_int(0, 1), array_slice($tiles, 0, 3));
    }
    foreach ($room['players'] as &$p) {
        $p += ['pairs' => [], 'posts' => [], 'forts' => in_array('strongholds', $modules, true) ? 3 : 0];
    }
    unset($p);
    $room = [
        'id' => $room['id'], 'version' => $room['version'], 'players' => $room['players'],
        'variant' => $room['variant'], 'modules' => $modules,
        'turn' => $first, 'first' => $first, 'round' => 1, 'phase' => 'play', 'final' => false,
        'bank' => array_fill_keys(GEMS, [2 => 4, 3 => 5, 4 => 7][$n]) + ['gold' => 5],
        'decks' => $orient ? $decks : array_slice($decks, 0, 3), 'market' => $market,
        'nobles' => array_slice($nobles, 0, $n + 1), 'cities' => $cities,
        'forts' => [], 'steps' => [], 'log' => [], 'winners' => [],
    ];
}

function expansionView(array $room, int $me): array {
    $view = viewFor($room, $me);
    unset($view['steps']);
    if ($room['phase'] === 'peek') {
        // Only the scouting player learns which two cards came off the deck.
        $view['peek'] = $me === $room['turn'] ? array_slice($room['decks'][$room['peek']], -2) : null;
    }
    return $view;
}

// Nobles, cities and trading posts count cards, so a double bonus is still one card.
function cardCounts(array $p, array $cards): array {
    $counts = array_fill_keys(GEMS, 0);
    foreach ($p['cards'] as $id) {
        $color = $p['pairs'][$id] ?? $cards[$id]['bonus'];
        if (isset($counts[$color])) $counts[$color]++;
    }
    return $counts;
}

function meets(array $counts, array $requirement): bool {
    foreach ($requirement as $color => $amount) if ($counts[$color] < $amount) return false;
    return true;
}

function cityReached(array $p, array $city, array $counts): bool {
    if ($p['score'] < $city['points'] || !meets($counts, $city['requirement'])) return false;
    if (!$city['any']) return true;
    // "Any one color" has to differ from every color the tile already names.
    foreach (GEMS as $c) {
        if (!$city['requirement'][$c] && $counts[$c] >= $city['any']) return true;
    }
    return false;
}

function reachesCity(array $room, array $p, array $catalog): bool {
    $counts = cardCounts($p, $catalog['cards']);
    foreach ($room['cities'] as $id) if (cityReached($p, $catalog['cities'][$id], $counts)) return true;
    return false;
}

function expansionScore(array $p, array $catalog): int {
    $score = hasPost($p, POST_FAME) ? count($p['posts']) : 0;
    foreach ($p['cards'] as $id) $score += $catalog['cards'][$id]['points'];
    foreach ($p['nobles'] as $id) $score += $catalog['nobles'][$id]['points'];
    return $score;
}

// Level I caravan cards have no color. Each can be given up during a purchase for two wilds.
function caravans(array $p, array $cards): array {
    return array_values(array_filter($p['cards'], fn($id) => $cards[$id]['bonus'] === 'none'));
}

function canAfford(array $p, array $card, array $cards): bool {
    if ($card['bonus'] === 'wild' && !max($p['bonuses'])) return false;
    if (isset($card['toll'])) return cardCounts($p, $cards)[$card['toll']] >= 2;
    $worth = hasPost($p, POST_GOLD) ? 2 : 1;
    $wilds = 0;
    foreach (GEMS as $c) {
        $wilds += intdiv(max(0, $card['cost'][$c] - $p['bonuses'][$c] - $p['tokens'][$c]) + $worth - 1, $worth);
    }
    return $wilds <= $p['tokens']['gold'] + 2 * count(caravans($p, $cards));
}

// Lift a card off the table or out of hand. Its slot stays empty until the turn's purchases
// are finished, because strongholds are placed before replacements are revealed.
function liftCard(array &$room, int $me, int $id, bool $fromHand): void {
    $p = &$room['players'][$me];
    $fort = $room['forts'][$id] ?? null;
    if ($fort) {
        checkMove($fort[0] === $me, 'A rival stronghold holds this card.');
        $p['forts'] += $fort[1];
        unset($room['forts'][$id]);
    }
    foreach ($room['market'] as &$row) {
        $pos = array_search($id, $row, true);
        if ($pos === false) continue;
        $row[$pos] = null;
        return;
    }
    unset($row);
    $pos = array_search($id, $p['reserved'], true);
    checkMove($fromHand && $pos !== false);
    array_splice($p['reserved'], $pos, 1);
}

function refill(array &$room): void {
    foreach ($room['market'] as $i => &$row) {
        foreach ($row as $j => &$slot) {
            if ($slot === null) $slot = array_pop($room['decks'][$j < 4 ? $i : $i + 3]);
        }
        unset($slot);
    }
}

// Remove one of the player's own cards from the game, along with its bonus.
function retire(array &$p, int $id, array $cards): void {
    $pos = array_search($id, $p['cards'], true);
    checkMove($pos !== false, 'Choose a card you own.');
    $color = $p['pairs'][$id] ?? $cards[$id]['bonus'];
    if (isset($p['bonuses'][$color])) $p['bonuses'][$color] -= $cards[$id]['quantity'] ?? 1;
    array_splice($p['cards'], $pos, 1);
    unset($p['pairs'][$id]);
}

// Some level III cards cost two of the player's own cards. Paired wilds of that color go first.
function payToll(array &$p, array $spent, string $color, array $cards): void {
    $owned = array_filter($p['cards'], fn($id) => ($p['pairs'][$id] ?? $cards[$id]['bonus']) === $color);
    $wilds = array_intersect($owned, array_keys($p['pairs']));
    checkMove(count($spent) === 2 && count(array_intersect($owned, $spent)) === 2, "Give up two $color cards.");
    checkMove(count(array_intersect($wilds, $spent)) === min(2, count($wilds)), 'Paired wild cards must be given up first.');
    foreach ($spent as $id) retire($p, $id, $cards);
}

function payPrice(array &$room, array &$p, array $card, array $pieces, array $spent, array $cards): void {
    transfer($p['tokens'], $room['bank'], $pieces);
    $wilds = wildsDue($card['cost'], $p['bonuses'], $pieces, hasPost($p, POST_GOLD) ? 2 : 1);
    $virtual = $wilds - count(array_keys($pieces, 'gold', true));
    // Each caravan gives two wilds. The second may go to waste, but never a whole caravan.
    checkMove($virtual >= 0 && count($spent) === intdiv($virtual + 1, 2), 'Payment does not match the price.');
    foreach ($spent as $id) {
        checkMove(in_array($id, caravans($p, $cards), true));
        retire($p, $id, $cards);
    }
}

function gainCard(array &$p, array $card, mixed $pair, array $catalog): void {
    $bonus = $card['bonus'];
    if ($bonus === 'wild') {
        checkMove(is_string($pair) && ($p['bonuses'][$pair] ?? 0) > 0, 'Pair this card with a color you already own.');
        $p['pairs'][$card['id']] = $bonus = $pair;
    }
    if ($bonus !== 'none') $p['bonuses'][$bonus] += $card['quantity'] ?? 1;
    $p['cards'][] = $card['id'];
    $p['score'] = expansionScore($p, $catalog);
}

function expansionBuy(array &$room, array $move, array $pieces, array $catalog, bool $conquest): void {
    $me = $room['turn'];
    $p = &$room['players'][$me];
    $cards = $catalog['cards'];
    $id = $move['card'] ?? null;
    $spent = $move['spent'] ?? [];
    checkMove(is_int($id) && isset($cards[$id]) && is_array($spent) && array_is_list($spent) && count($spent) <= 5);
    foreach ($spent as $i) checkMove(is_int($i));
    checkMove(count(array_unique($spent)) === count($spent));
    $card = $cards[$id];
    $hand = in_array($id, $p['reserved'], true);
    liftCard($room, $me, $id, true);
    if (isset($card['toll'])) {
        checkMove(!$pieces, 'This card is paid for with cards, not gems.');
        payToll($p, $spent, $card['toll'], $cards);
    } else payPrice($room, $p, $card, $pieces, $spent, $cards);
    gainCard($p, $card, $move['pair'] ?? null, $catalog);
    $p['bought'] = ($p['bought'] ?? 0) + 1;
    recordMove($room, 'buy', ['card' => $id, 'hand' => $hand, 'pieces' => $pieces]
        + ($spent ? ['spent' => $spent] : [])
        + ($card['bonus'] === 'wild' ? ['pair' => $move['pair']] : [])
        + ($conquest ? ['conquest' => true] : []));
    // Resolve in order: free card, trading post gem, then one stronghold for the purchase.
    if (isset($card['claim'])) $room['steps'][] = 'claim'.$card['claim'];
    if (hasPost($p, POST_GIFT)) $room['steps'][] = 'gift';
    if (using($room, 'strongholds')) $room['steps'][] = 'fort';
}

// Cards in one market row that no rival stronghold protects.
function openCards(array $room, int $row): array {
    return array_values(array_filter($room['market'][$row], fn($id) =>
        $id !== null && ($room['forts'][$id][0] ?? $room['turn']) === $room['turn']));
}

function canFortify(array $room): bool {
    $me = $room['turn'];
    $mine = array_keys(array_filter($room['forts'], fn($f) => $f[0] === $me));
    foreach ($room['forts'] as [$owner, $n]) if ($owner !== $me && $n === 1) return true;
    foreach (array_merge(openCards($room, 0), openCards($room, 1), openCards($room, 2)) as $id) {
        if ($room['players'][$me]['forts'] > 0 || array_diff($mine, [$id])) return true;
    }
    return false;
}

// Every gem is in someone's hands, the reserve is full and nothing can be bought.
function stranded(array $room, array $catalog): bool {
    $p = $room['players'][$room['turn']];
    $open = array_merge(openCards($room, 0), openCards($room, 1), openCards($room, 2));
    if (array_sum($room['bank']) > $room['bank']['gold']) return false;
    if (count($p['reserved']) < 3 && ($open || array_filter($room['decks']))) return false;
    foreach ([...$open, ...$p['reserved']] as $id) {
        if (canAfford($p, $catalog['cards'][$id], $catalog['cards'])) return false;
    }
    return true;
}

function conquestTarget(array $room, array $catalog): ?int {
    foreach ($room['forts'] as $id => [$owner, $n]) {
        if ($owner === $room['turn'] && $n === 3) {
            return canAfford($room['players'][$owner], $catalog['cards'][$id], $catalog['cards']) ? $id : null;
        }
    }
    return null;
}

// Move through the queued follow-ups, pausing on the first that needs a decision.
function continueTurn(array &$room, array $catalog, bool $conquest = true): void {
    while ($room['steps']) {
        $step = $room['steps'][0];
        $open = match ($step) {
            'claim1' => openCards($room, 0),
            'claim2' => openCards($room, 1),
            'gift' => array_sum($room['bank']) > $room['bank']['gold'],
            'fort' => canFortify($room),
        };
        if ($open) {
            $room['phase'] = $step;
            return;
        }
        array_shift($room['steps']);
    }
    if ($conquest && conquestTarget($room, $catalog) !== null) {
        $room['phase'] = 'conquest';
        return;
    }
    refill($room);
    closeTurn($room, $catalog);
}

// The end of a turn always runs in this order: ten-token limit, one noble, one trading post,
// then the check for the final round.
function closeTurn(array &$room, array $catalog, ?int $choice = null): void {
    $p = &$room['players'][$room['turn']];
    $answered = $room['phase'];
    if (array_sum($p['tokens']) > 10) {
        $room['phase'] = 'return';
        return;
    }
    $counts = cardCounts($p, $catalog['cards']);
    if ($answered !== 'post') {
        $options = array_values(array_filter($room['nobles'], fn($id) => meets($counts, $catalog['nobles'][$id]['requirement'])));
        $noble = $answered === 'noble' ? $choice : (count($options) === 1 ? $options[0] : null);
        if ($noble === null && $options) {
            $room['phase'] = 'noble';
            return;
        }
        if ($noble !== null) {
            checkMove(in_array($noble, $options, true));
            $room['nobles'] = array_values(array_diff($room['nobles'], [$noble]));
            $p['nobles'][] = $noble;
            recordMove($room, 'noble', ['noble' => $noble]);
        }
    }
    if (using($room, 'posts')) {
        $options = array_values(array_filter(array_keys($catalog['posts']), fn($id) =>
            !hasPost($p, $id) && meets($counts, $catalog['posts'][$id]['requirement'])));
        $post = $answered === 'post' ? $choice : (count($options) === 1 ? $options[0] : null);
        if ($post === null && $options) {
            $room['phase'] = 'post';
            $p['score'] = expansionScore($p, $catalog);
            return;
        }
        if ($post !== null) {
            checkMove(in_array($post, $options, true));
            $p['posts'][] = $post;
            recordMove($room, 'post', ['post' => $post]);
        }
    }
    $p['score'] = expansionScore($p, $catalog);

    $cities = using($room, 'cities');
    $room['phase'] = 'play';
    $room['final'] = $room['final'] || ($cities ? reachesCity($room, $p, $catalog) : $p['score'] >= 15);
    $room['turn'] = ($room['turn'] + 1) % count($room['players']);
    if ($room['turn'] !== $room['first']) return;
    if (!$room['final']) {
        $room['round']++;
        return;
    }
    $room['phase'] = 'over';
    $best = null;
    foreach ($room['players'] as $i => $player) {
        if ($cities && !reachesCity($room, $player, $catalog)) continue;
        // Cities compare the cards in front of each player. Otherwise only purchases count.
        $held = count($player['cards']);
        $rank = [$player['score'], -($cities ? $held : $player['bought'] ?? $held)];
        if ($best === null || $rank > $best) {
            $best = $rank;
            $room['winners'] = [];
        }
        if ($best === $rank) $room['winners'][] = $i;
    }
}

function expansionTake(array &$room, array &$p, array $pieces): void {
    $pair = count($pieces) >= 2 && $pieces[0] === $pieces[1];
    if (!$pair || !hasPost($p, POST_PAIR)) {
        takeTokens($room['bank'], $p, $pieces);
        return;
    }
    takeTokens($room['bank'], $p, array_slice($pieces, 0, 2));
    $others = array_filter(array_diff_key($room['bank'], ['gold' => 0, $pieces[0] => 0]));
    $extra = array_slice($pieces, 2);
    checkMove(count($extra) === min(1, count($others)), 'Your trading post adds one gem of another color.');
    if ($extra) {
        checkMove(is_string($extra[0]) && isset($others[$extra[0]]), 'Choose a different color for the third gem.');
        transfer($room['bank'], $p['tokens'], $extra);
    }
}

// Returns true when the player still has to pick between two scouted cards.
function expansionReserve(array &$room, array &$p, array $move, array $catalog): bool {
    checkMove(count($p['reserved']) < 3, 'You already have three reserved cards.');
    $tier = $move['tier'] ?? null;
    $id = null;
    $scout = false;
    if ($tier !== null) {
        checkMove(is_int($tier) && !empty($room['decks'][$tier - 1]));
        $scout = hasPost($p, POST_SCOUT) && count($room['decks'][$tier - 1]) > 1;
        if (!$scout) $p['reserved'][] = array_pop($room['decks'][$tier - 1]);
    } else {
        $id = $move['card'] ?? null;
        checkMove(is_int($id) && isset($catalog['cards'][$id]));
        liftCard($room, $room['turn'], $id, false);
        $p['reserved'][] = $id;
        $tier = $catalog['cards'][$id]['tier'] + (empty($catalog['cards'][$id]['orient']) ? 0 : 3);
    }
    $gold = $room['bank']['gold'] > 0;
    if ($gold) transfer($room['bank'], $p['tokens'], ['gold']);
    // Tiers 4-6 are the Orient decks. A blind draw stays unnamed for everyone else.
    recordMove($room, 'reserve', ['tier' => $tier, 'card' => $id, 'gold' => $gold]);
    if ($scout) {
        $room['peek'] = $tier - 1;
        $room['phase'] = 'peek';
    }
    return $scout;
}

function expansionPlay(array &$room, int $me, array $move, array $catalog): void {
    checkMove($room['turn'] === $me, 'It’s another player’s turn.');
    $p = &$room['players'][$me];
    $phase = $room['phase'];
    $action = $move['action'];
    $id = $move['card'] ?? null;
    $pieces = $move['pieces'] ?? [];
    checkMove(is_array($pieces) && array_is_list($pieces) && count($pieces) <= 13);
    $conquest = true;
    if ($phase === 'play' && $action === 'take') {
        expansionTake($room, $p, $pieces);
        recordMove($room, 'take', ['pieces' => $pieces]);
    } elseif ($phase === 'play' && $action === 'reserve') {
        if (expansionReserve($room, $p, $move, $catalog)) return;
    } elseif ($phase === 'play' && $action === 'buy') {
        expansionBuy($room, $move, $pieces, $catalog, false);
    } elseif ($phase === 'play' && $action === 'pass') {
        checkMove(stranded($room, $catalog), 'You can still make a move.');
        recordMove($room, 'pass', []);
    } elseif ($phase === 'peek' && $action === 'keep') {
        $deck = &$room['decks'][$room['peek']];
        $drawn = array_splice($deck, -2);
        $pos = array_search($id, $drawn, true);
        checkMove($pos !== false, 'Choose one of the two cards.');
        $p['reserved'][] = $id;
        array_unshift($deck, $drawn[1 - $pos]);
        unset($deck, $room['peek']);
        recordMove($room, 'keep', []);
    } elseif (str_starts_with($phase, 'claim') && $action === 'claim') {
        checkMove(is_int($id) && in_array($id, openCards($room, (int) substr($phase, 5) - 1), true), 'Choose a card from that row.');
        $card = $catalog['cards'][$id];
        liftCard($room, $me, $id, false);
        gainCard($p, $card, $move['pair'] ?? null, $catalog);
        array_shift($room['steps']);
        // A free card applies its own effect too, before anything else continues.
        if (isset($card['claim'])) array_unshift($room['steps'], 'claim'.$card['claim']);
        recordMove($room, 'claim', ['card' => $id] + ($card['bonus'] === 'wild' ? ['pair' => $move['pair']] : []));
    } elseif ($phase === 'gift' && $action === 'gift') {
        checkMove(count($pieces) === 1 && in_array($pieces[0], GEMS, true));
        transfer($room['bank'], $p['tokens'], $pieces);
        array_shift($room['steps']);
        recordMove($room, 'gift', ['pieces' => $pieces]);
    } elseif ($phase === 'fort' && $action === 'fort') {
        $open = array_merge(openCards($room, 0), openCards($room, 1), openCards($room, 2));
        checkMove(is_int($id) && in_array($id, $open, true), 'Choose a card without a rival stronghold.');
        $from = $move['from'] ?? null;
        if ($from === null) {
            checkMove($p['forts'] > 0, 'Choose which stronghold to move.');
            $p['forts']--;
        } else {
            checkMove(is_int($from) && $from !== $id && ($room['forts'][$from][0] ?? null) === $me);
            if (--$room['forts'][$from][1] === 0) unset($room['forts'][$from]);
        }
        $room['forts'][$id] = [$me, ($room['forts'][$id][1] ?? 0) + 1];
        array_shift($room['steps']);
        recordMove($room, 'fort', ['card' => $id, 'from' => $from, 'count' => $room['forts'][$id][1]]);
    } elseif ($phase === 'fort' && $action === 'raze') {
        $fort = is_int($id) ? $room['forts'][$id] ?? null : null;
        checkMove($fort && $fort[0] !== $me && $fort[1] === 1, 'Only a single rival stronghold can be removed.');
        unset($room['forts'][$id]);
        $room['players'][$fort[0]]['forts']++;
        array_shift($room['steps']);
        recordMove($room, 'raze', ['card' => $id, 'owner' => $fort[0]]);
    } elseif ($phase === 'conquest' && $action === 'buy') {
        checkMove($id === conquestTarget($room, $catalog), 'Only the conquered card can be bought now.');
        expansionBuy($room, $move, $pieces, $catalog, true);
    } elseif ($phase === 'conquest' && $action === 'pass') {
        $conquest = false;
    } elseif ($phase === 'return' && $action === 'return') {
        checkMove(count($pieces) === array_sum($p['tokens']) - 10);
        transfer($p['tokens'], $room['bank'], $pieces);
        recordMove($room, 'return', ['pieces' => $pieces]);
        closeTurn($room, $catalog);
        trimLog($room);
        return;
    } elseif (($phase === 'noble' || $phase === 'post') && $action === $phase) {
        $choice = $move[$phase] ?? null;
        checkMove(is_int($choice));
        closeTurn($room, $catalog, $choice);
        trimLog($room);
        return;
    } else {
        throw new DomainException('Finish the current choice first.');
    }
    // The client can settle the token limit in the same request, as in the classic game.
    // A pending conquest comes first, because those tokens may still be spent.
    if (array_key_exists('returns', $move)) {
        $back = $move['returns'];
        checkMove(in_array($action, ['take', 'reserve'], true) && conquestTarget($room, $catalog) === null &&
            is_array($back) && array_is_list($back) && $back && count($back) === array_sum($p['tokens']) - 10);
        transfer($p['tokens'], $room['bank'], $back);
        recordMove($room, 'return', ['pieces' => $back]);
    }
    // Reserved cards are replaced at once. Only purchases leave their gap until the turn is done.
    if ($action === 'reserve') refill($room);
    continueTurn($room, $catalog, $conquest);
    trimLog($room);
}

function trimLog(array &$room): void {
    $room['log'] = array_slice($room['log'], -40);
}

// When time runs out a missed action is skipped. Choices already earned take a plain default.
function expansionDefault(array $room, array $catalog): array {
    $p = $room['players'][$room['turn']];
    $phase = $room['phase'];
    $counts = cardCounts($p, $catalog['cards']);
    $first = fn(array $list) => array_values($list)[0];
    return match ($phase) {
        'claim1', 'claim2' => [
            'action' => 'claim', 'card' => openCards($room, (int) substr($phase, 5) - 1)[0],
            'pair' => array_search(max($p['bonuses']), $p['bonuses'], true),
        ],
        'gift' => ['action' => 'gift', 'pieces' => [$first(array_filter(GEMS, fn($c) => $room['bank'][$c] > 0))]],
        'fort' => defaultFort($room),
        'conquest' => ['action' => 'pass'],
        'peek' => ['action' => 'keep', 'card' => array_slice($room['decks'][$room['peek']], -1)[0]],
        'noble' => ['action' => 'noble', 'noble' => $first(array_filter($room['nobles'], fn($id) =>
            meets($counts, $catalog['nobles'][$id]['requirement'])))],
        'post' => ['action' => 'post', 'post' => $first(array_filter(array_keys($catalog['posts']), fn($id) =>
            !hasPost($p, $id) && meets($counts, $catalog['posts'][$id]['requirement'])))],
        'return' => ['action' => 'return', 'pieces' => largestPiles($p['tokens'], 10)],
    };
}

// Place a spare stronghold if there is one, otherwise move one, otherwise remove a rival's.
function defaultFort(array $room): array {
    $me = $room['turn'];
    $open = array_merge(openCards($room, 2), openCards($room, 1), openCards($room, 0));
    if ($open && $room['players'][$me]['forts'] > 0) return ['action' => 'fort', 'card' => $open[0]];
    $rival = null;
    foreach ($room['forts'] as $id => [$owner, $n]) {
        if ($owner !== $me) {
            if ($n === 1) $rival = $id;
            continue;
        }
        $targets = array_values(array_diff($open, [$id]));
        if ($targets) return ['action' => 'fort', 'card' => $targets[0], 'from' => $id];
    }
    return ['action' => 'raze', 'card' => $rival];
}

function expansionTimeout(array &$room, array $catalog): void {
    $seat = $room['turn'];
    if ($room['phase'] === 'play') closeTurn($room, $catalog);
    while ($room['phase'] !== 'play' && $room['phase'] !== 'over') {
        expansionPlay($room, $seat, expansionDefault($room, $catalog), $catalog);
    }
}
