<?php
// Glimmerwilds. Run after npm run build with php tests/splendor-wilds.php.
declare(strict_types=1);
require __DIR__.'/../dist/splendor/game.php';
require __DIR__.'/../dist/splendor/wilds.php';
$catalog = json_decode(file_get_contents(__DIR__.'/../dist/splendor/catalog.json'), true, 512, JSON_THROW_ON_ERROR)['variants']['wilds'];
$cards = $catalog['cards'];

function verify(bool $condition): void {
    if (!$condition) throw new RuntimeException('Failed at line '.debug_backtrace()[0]['line']);
}

function table(int $n = 2): array {
    global $catalog;
    $r = ['id'=>'test', 'version'=>0, 'variant'=>'wilds'];
    for ($i=0; $i<$n; $i++) $r['players'][] = player("Player $i", "key$i");
    wildsDeal($r, 0, $catalog);
    return $r;
}

function move(array &$r, string $action, array $data = []): void {
    global $catalog;
    wildsPlay($r, $r['turn'], ['action'=>$action] + $data, $catalog);
    $r = json_decode(json_encode($r), true);
}

function rejects(array $r, string $action, array $data = []): void {
    $copy = json_decode(json_encode($r), true);
    try { move($copy, $action, $data); }
    catch (DomainException $e) { return; }
    throw new RuntimeException("Accepted invalid $action at line ".debug_backtrace()[0]['line']);
}

function named(string $name, int $nth = 0): int {
    global $cards;
    return array_keys(array_filter($cards, fn($c) => $c['name'] === $name))[$nth];
}

function own(array &$r, int $seat, int ...$ids): void {
    global $cards;
    foreach ($ids as $id) {
        $r['players'][$seat]['cards'][] = $id;
        befriend($r['players'][$seat], $cards[$id]);
    }
}

// Remove every next stage so nothing can grow by accident.
function barren(int $n = 2): array {
    $r = table($n);
    $r['market'] = [[0, 2, 4, 6], [null, null, null, null], [null, null, null, null], [null], [null]];
    $r['decks'] = [range(8, 30), [], [], [], []];
    return $r;
}

// The 90-card table: 35, 30 and 15 cards by stage, five rare and five legendary.
verify(array_count_values(array_column($cards, 'tier')) === [1=>35, 2=>30, 3=>15, 4=>5, 5=>5]);
verify(count(array_unique(array_column($cards, 'name'))) === 55);
foreach (GEMS as $c) verify(count(array_filter($cards, fn($k) => $k['bonus'] === $c && $k['tier'] < 4)) === 16);
foreach ($cards as $id => $card) {
    verify($card['id'] === $id && ($card['cost']['gold'] === 1) === ($card['tier'] > 3));
    verify(isset($card['grows']) === ($card['tier'] < 3) && ($card['quantity'] ?? 1) === ($card['tier'] > 3 ? 2 : 1));
    if (isset($card['grows'])) {
        $next = array_values(array_filter($cards, fn($k) => $k['creature'] === $card['grows']['into']));
        verify($next && $next[0]['tier'] === $card['tier'] + 1 && $next[0]['bonus'] === $card['bonus']);
        verify($next[0]['points'] > $card['points']);
    }
}

foreach ([2=>4,3=>5,4=>7] as $n=>$supply) {
    $r = table($n);
    verify(array_map('count', $r['market']) === [4,4,4,1,1]);
    verify(array_map('count', $r['decks']) === [31,26,11,4,4]);
    verify($r['bank']['ruby'] === $supply && $r['bank']['gold'] === 5);
}

// Reservations stay private. Rare and legendary creatures can only be befriended.
$r = barren();
$r['market'][3][0] = named('Cometail');
$r['market'][4][0] = named('Moonwake');
$r['decks'][3] = [named('Silkoi')];
foreach ([['tier'=>4], ['tier'=>5], ['card'=>named('Cometail')], ['card'=>named('Moonwake')], ['tier'=>'1']] as $bad) rejects($r, 'reserve', $bad);
move($r, 'reserve', ['tier'=>1]);
verify(viewFor($r, 1)['players'][0]['reserved'] === [null] && viewFor($r, 0)['players'][0]['reserved'] !== [null]);
verify($r['players'][0]['tokens']['gold'] === 1 && $r['log'][0]['card'] === null);

// Cometail costs 2 blue, 3 black and a moon charm. Bonuses never replace the moon charm.
$r['players'][1]['bonuses'] = array_fill_keys(GEMS, 9);
$id = named('Cometail');
rejects($r, 'buy', ['card'=>$id]);
$r['players'][1]['tokens']['ruby'] = 1;
rejects($r, 'buy', ['card'=>$id, 'pieces'=>['ruby']]);
$r['players'][1]['tokens']['gold'] = 2;
rejects($r, 'buy', ['card'=>$id, 'pieces'=>['gold','gold']]);
move($r, 'buy', ['card'=>$id, 'pieces'=>['gold']]);
verify($r['players'][1]['bonuses']['ruby'] === 11 && $r['market'][3][0] === named('Silkoi'));
verify($r['players'][1]['score'] === 0);

// Growing: needs bonuses, not charms, and the next stage in sight. It is free and optional.
$pup = named('Burrbit');        // grows into Petalquill with 2 blue bonuses
$next = named('Petalquill', 1);
$r = barren();
own($r, 0, $pup);
$r['market'][1][2] = $next;
$r['players'][0]['tokens']['sapphire'] = 2;
move($r, 'take', ['pieces'=>['ruby','onyx','diamond']]);
verify($r['turn'] === 1);
move($r, 'take', ['pieces'=>['ruby','onyx','diamond']]);
own($r, 0, named('Flitfin'), named('Flitfin', 1));
move($r, 'take', ['pieces'=>['emerald','emerald']]);
verify($r['phase'] === 'grow' && $r['turn'] === 0);
rejects($r, 'grow', ['card'=>$pup, 'into'=>named('Petalquill', 0)]);
rejects($r, 'grow', ['card'=>named('Flitfin'), 'into'=>$next]);
rejects($r, 'take', ['pieces'=>['ruby','onyx','diamond']]);
$copy = $r;
move($copy, 'pass');
verify($copy['turn'] === 1 && $copy['players'][0]['grown'] === []);
move($r, 'grow', ['card'=>$pup, 'into'=>$next]);
$p = $r['players'][0];
verify($p['grown'] === [$pup] && !in_array($pup, $p['cards'], true) && in_array($next, $p['cards'], true));
verify($p['bonuses']['emerald'] === 1 && $p['score'] === 1 && $r['market'][1][2] === null && $r['turn'] === 1);
verify($r['log'][count($r['log'])-1]['into'] === $next);

// The next stage can come from hand, which frees the slot. Only one creature grows per turn.
$r = barren();
own($r, 0, $pup, named('Burrbit', 1), named('Flitfin'), named('Flitfin', 1));
$r['players'][0]['reserved'] = [$next];
$r['market'][1][0] = named('Petalquill');
move($r, 'take', ['pieces'=>['ruby','onyx','diamond']]);
move($r, 'grow', ['card'=>$pup, 'into'=>$next]);
verify($r['turn'] === 1 && $r['players'][0]['reserved'] === [] && $r['market'][1][0] === named('Petalquill'));

// A card bought this turn counts right away, and a double bonus counts twice.
$r = barren();
own($r, 0, $pup);
$r['market'][1][0] = $next;
$r['market'][3][0] = named('Bottlewisp');
$r['players'][0]['tokens'] = ['diamond'=>3,'sapphire'=>0,'emerald'=>1,'ruby'=>0,'onyx'=>0,'gold'=>1];
move($r, 'buy', ['card'=>named('Bottlewisp'), 'pieces'=>['diamond','diamond','diamond','emerald','gold']]);
verify($r['phase'] === 'grow');

// The token limit is settled before growing.
$r = barren();
own($r, 0, $pup, named('Flitfin'), named('Flitfin', 1));
$r['market'][1][0] = $next;
$r['players'][0]['tokens']['ruby'] = 9;
move($r, 'take', ['pieces'=>['emerald','onyx','diamond']]);
verify($r['phase'] === 'return');
move($r, 'return', ['pieces'=>['ruby','ruby']]);
verify($r['phase'] === 'grow');
$r['players'][0]['tokens']['ruby'] = 20;
wildsTimeout($r, $catalog);
verify($r['turn'] === 1 && array_sum($r['players'][0]['tokens']) === 10 && $r['players'][0]['grown'] === []);
move($r, 'reserve', ['tier'=>1]);
$r['players'][0]['tokens']['ruby'] = 10;
$r['players'][0]['tokens']['emerald'] = $r['players'][0]['tokens']['onyx'] = $r['players'][0]['tokens']['diamond'] = 0;
move($r, 'take', ['pieces'=>['emerald','onyx','diamond'], 'returns'=>['ruby','ruby','ruby']]);
verify($r['phase'] === 'grow' && array_sum($r['players'][0]['tokens']) === 10);

// Eighteen points start the last round, and growing can get there.
$r = barren(3);
own($r, 0, named('Lumishell'), named('Stormbaleen'), named('Skymantle'), named('Glaciram'), named('Mizzlet'));
$r['players'][0]['score'] = 17;
$r['market'][2][0] = named('Beaconback');
verify($r['players'][0]['bonuses']['sapphire'] === 4);
move($r, 'take', ['pieces'=>['ruby','onyx','diamond']]);
move($r, 'grow', ['card'=>named('Lumishell'), 'into'=>named('Beaconback')]);
verify($r['players'][0]['score'] === 19 && $r['final'] && $r['phase'] === 'play');
move($r, 'take', ['pieces'=>['ruby','onyx','diamond']]);
move($r, 'take', ['pieces'=>['ruby','onyx','diamond']]);
verify($r['phase'] === 'over' && $r['winners'] === [0]);

// Ties: most grown creatures, then the larger group, then a shared win.
foreach ([[[1,2],[3],[1]], [[1],[3],[0]], [[1],[3,4],[0,1]]] as $case => [$grownB, $cardsB, $winners]) {
    $r = barren();
    foreach ([0,1] as $i) $r['players'][$i]['score'] = 18;
    $r['players'][0]['grown'] = [1];
    $r['players'][0]['cards'] = [8, 9];
    $r['players'][1]['grown'] = $grownB;
    $r['players'][1]['cards'] = $cardsB;
    move($r, 'take', ['pieces'=>['ruby','onyx','diamond']]);
    move($r, 'take', ['pieces'=>['ruby','onyx','diamond']]);
    verify($r['phase'] === 'over' && $r['winners'] === $winners);
}

// Passing is only for a player with no move at all.
$r = barren();
rejects($r, 'pass');
$r['players'][0]['reserved'] = [0, 2, 4];
$r['bank'] = array_fill_keys(GEMS, 0) + ['gold'=>5];
move($r, 'pass');
verify($r['turn'] === 1);

// Play complete random games.
$grown = $specials = 0;
foreach ([2,3,4] as $n) for ($game = 0; $game < 40; $game++) {
    $r = table($n);
    for ($step = 0; $step < 4000 && $r['phase'] !== 'over'; $step++) {
        $p = $r['players'][$r['turn']];
        if ($r['phase'] === 'return') {
            move($r, 'return', ['pieces'=>largestPiles($p['tokens'], 10)]);
        } elseif ($r['phase'] === 'grow') {
            $options = growthOptions($r, $p, $cards);
            [$from, $into] = $options[array_rand($options)];
            if (random_int(0, 5)) { move($r, 'grow', ['card'=>$from, 'into'=>$into]); $grown++; }
            else move($r, 'pass');
        } else {
            $choices = array_values(array_filter(array_merge($p['reserved'], ...$r['market']), fn($id) => $id !== null && canBefriend($p, $cards[$id])));
            usort($choices, fn($a, $b) => $cards[$b]['points'] <=> $cards[$a]['points']);
            if ($choices) {
                $card = $cards[$choices[0]];
                $pieces = array_fill(0, $card['cost']['gold'], 'gold');
                foreach (GEMS as $c) for ($i = 0; $i < $card['cost'][$c] - $p['bonuses'][$c]; $i++) $pieces[] = $i < $p['tokens'][$c] ? $c : 'gold';
                if ($card['tier'] > 3) $specials++;
                move($r, 'buy', ['card'=>$card['id'], 'pieces'=>$pieces]);
            } else {
                $available = array_values(array_filter(GEMS, fn($c) => $r['bank'][$c] > 0));
                shuffle($available);
                $visible = array_values(array_filter(array_merge(...array_slice($r['market'], 0, 3)), 'is_int'));
                $room = count($p['reserved']) < 3 && $visible;
                $pick = $r['decks'][0] ? ['tier'=>1] : ['card'=>$visible[0] ?? null];
                if ($room && !$p['tokens']['gold'] && random_int(0, 2)) move($r, 'reserve', $pick);
                elseif ($available) move($r, 'take', ['pieces'=>array_slice($available, 0, 3)]);
                elseif ($room) move($r, 'reserve', $pick);
                else move($r, 'pass');
            }
        }
        foreach (COLORS as $c) {
            verify($r['bank'][$c] + array_sum(array_column(array_column($r['players'],'tokens'),$c)) === ($c==='gold'?5:[2=>4,3=>5,4=>7][$n]));
        }
        foreach ($r['players'] as $q) {
            verify($q['score'] === array_sum(array_map(fn($id) => $cards[$id]['points'], $q['cards'])));
            foreach (GEMS as $c) verify($q['bonuses'][$c] === array_sum(array_map(fn($id) => $cards[$id]['bonus'] === $c ? $cards[$id]['quantity'] ?? 1 : 0, $q['cards'])));
        }
        $ids = array_filter(array_merge(...$r['market'], ...$r['decks'], ...array_column($r['players'],'reserved'), ...array_column($r['players'],'cards'), ...array_column($r['players'],'grown')), 'is_int');
        verify(count($ids) === 90 && count(array_unique($ids)) === 90);
    }
    verify($r['phase'] === 'over' && $r['players'][$r['winners'][0]]['score'] >= 18);
}
verify($grown > 100 && $specials > 10);
echo "Glimmerwilds rules passed. 120 random games, $grown creatures grown, $specials rare or legendary friends.\n";
