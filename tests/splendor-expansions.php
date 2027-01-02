<?php
// The Sun Never Sets and The Silk Road. Run after npm run build with php tests/splendor-expansions.php.
declare(strict_types=1);
require __DIR__.'/../dist/splendor/game.php';
require __DIR__.'/../dist/splendor/expansions.php';
$catalog = json_decode(file_get_contents(__DIR__.'/../dist/splendor/catalog.json'), true, 512, JSON_THROW_ON_ERROR)['variants']['expansions'];

function verify(bool $condition): void {
    if (!$condition) throw new RuntimeException('Failed at line '.debug_backtrace()[0]['line']);
}

function table(array $modules, int $n = 2, string $variant = 'sun'): array {
    global $catalog;
    $r = ['id'=>'test', 'version'=>0, 'variant'=>$variant, 'modules'=>$modules];
    for ($i=0; $i<$n; $i++) $r['players'][] = player("Player $i", "key$i");
    expansionDeal($r, 0, $catalog);
    return $r;
}

// Copy through JSON after every move, because the API stores the table that way.
function move(array &$r, string $action, array $data = []): void {
    global $catalog;
    expansionPlay($r, $r['turn'], ['action'=>$action] + $data, $catalog);
    $r = json_decode(json_encode($r), true);
}

function rejects(array $r, string $action, array $data = []): void {
    $copy = json_decode(json_encode($r), true);
    try { move($copy, $action, $data); }
    catch (DomainException $e) { return; }
    throw new RuntimeException("Accepted invalid $action at line ".debug_backtrace()[0]['line']);
}

// Give a player cards exactly as buying them would.
function own(array &$r, int $seat, array $ids, array $pairs = []): void {
    global $catalog;
    $p = &$r['players'][$seat];
    foreach ($ids as $id) gainCard($p, $catalog['cards'][$id], $pairs[$id] ?? null, $catalog);
}

function rich(array &$r, int $seat, int $n = 9): void {
    $r['players'][$seat]['bonuses'] = array_fill_keys(GEMS, $n);
}

function ofColor(string $color, int $n, int $skip = 0): array {
    global $catalog;
    $ids = array_keys(array_filter($catalog['cards'], fn($c) => $c['bonus'] === $color && empty($c['orient']) && !$c['points']));
    return array_slice($ids, $skip, $n);
}

// Put a card in a slot by trading places, so no card ever exists twice.
function place(array &$r, int $row, int $column, int $id): void {
    $old = $r['market'][$row][$column];
    foreach (['market', 'decks'] as $pile) foreach ($r[$pile] as &$list) {
        $at = array_search($id, $list, true);
        if ($at !== false) $list[$at] = $old;
    }
    unset($list);
    $r['market'][$row][$column] = $id;
}

// Keep tests deterministic: no nobles unless one is under test.
function quiet(array $modules, int $n = 2, string $variant = 'sun'): array {
    $r = table($modules, $n, $variant);
    $r['nobles'] = [];
    return $r;
}

const CARAVAN = 90;  // 3 white, no color, worth two wilds when given up
const COPY = 95;     // 3 white 2 red, copies a color
const TWIN = 100;    // 3 green 4 red, two white bonuses
const ENVOY = 105;   // 4 white 3 blue 1 black, copies a color and claims a level I card
const COURT = 110;   // 6 blue 3 green 1 red, white bonus and claims a level II card
const DRAGON = 115;  // costs two green cards, white bonus, 3 points

// --- Setup -------------------------------------------------------------------------------
verify(count($catalog['cards']) === 120 && count($catalog['nobles']) === 12);
verify(count($catalog['cities']) === 14 && count($catalog['posts']) === 5);
verify($catalog['cities'][5]['requirement']['diamond'] === 4 && $catalog['cities'][5]['requirement']['ruby'] === 3);
foreach ([2,3,4] as $n) {
    $r = table(['orient','strongholds'], $n);
    verify(array_map('count', $r['market']) === [6,6,6]);
    verify(array_map('count', $r['decks']) === [36,26,16,8,8,8]);
    verify(count($r['nobles']) === $n + 1 && array_column($r['players'], 'forts') === array_fill(0, $n, 3));
    foreach ($r['market'] as $tier => $row) foreach ($row as $column => $id) {
        $card = $catalog['cards'][$id];
        verify($card['tier'] === $tier + 1 && !empty($card['orient']) === ($column > 3));
    }
}
$r = table(['strongholds']);
verify(count($r['decks']) === 3 && count($r['market'][0]) === 4);
verify(table(['orient'])['players'][0]['forts'] === 0);
$guests = [];
for ($i = 0; $i < 300; $i++) $guests = array_merge($guests, table(['orient'])['nobles'], table(['posts'], 2, 'silk')['nobles']);
verify(in_array(10, $guests, true) && in_array(11, $guests, true));
for ($i = 0; $i < 60; $i++) {
    $r = table(['cities'], 4, 'silk');
    verify($r['nobles'] === [] && count(array_unique(array_map(fn($c) => intdiv($c, 2), $r['cities']))) === 3);
}

// Modules are independent, both on by default, and a box cannot be emptied.
verify(moduleList('sun') === ['orient','strongholds'] && moduleList('silk') === ['cities','posts'] && moduleList('classic') === []);
verify(moduleList('sun', ['strongholds']) === ['strongholds']);
verify(moduleList('sun', ['posts','orient']) === ['orient','posts']);
foreach ([[], ['cities'], ['fog','orient'], 'orient', [['orient']]] as $bad) {
    try { moduleList('sun', $bad); }
    catch (DomainException $e) { continue; }
    throw new RuntimeException('Accepted bad modules');
}

// --- The Orient: caravans ------------------------------------------------------------------
$r = quiet(['orient']);
place($r, 0, 4, CARAVAN);
$r['players'][0]['tokens']['diamond'] = 3;
move($r, 'buy', ['card'=>CARAVAN, 'pieces'=>['diamond','diamond','diamond']]);
verify($r['players'][0]['cards'] === [CARAVAN] && array_sum($r['players'][0]['bonuses']) === 0);
verify(count($r['decks'][3]) === 7 && $catalog['cards'][$r['market'][0][4]]['orient'] === true);
verify(count($r['decks'][0]) === 36 && $r['turn'] === 1);

// Two virtual wilds replace two colors. They leave the game and are never a discount.
$r = quiet(['orient']);
own($r, 0, [CARAVAN, 91]);
place($r, 0, 0, 8); // 1 white, 1 green, 1 red, 1 black
$r['players'][0]['tokens'] = ['diamond'=>1,'sapphire'=>0,'emerald'=>1,'ruby'=>0,'onyx'=>0,'gold'=>1];
rejects($r, 'buy', ['card'=>8, 'pieces'=>['diamond','emerald','gold']]);
rejects($r, 'buy', ['card'=>8, 'pieces'=>['diamond','emerald'], 'spent'=>[CARAVAN, 91]]);
rejects($r, 'buy', ['card'=>8, 'pieces'=>['diamond','emerald'], 'spent'=>[92]]);
rejects($r, 'buy', ['card'=>8, 'pieces'=>['diamond'], 'spent'=>[CARAVAN, CARAVAN]]);
$copy = $r;
move($copy, 'buy', ['card'=>8, 'pieces'=>['diamond','emerald'], 'spent'=>[CARAVAN]]);
verify($copy['players'][0]['cards'] === [91, 8] && $copy['players'][0]['tokens']['gold'] === 1);
// Spending only one of the two wilds is allowed. The other is lost.
move($r, 'buy', ['card'=>8, 'pieces'=>['diamond','emerald','gold'], 'spent'=>[91]]);
verify($r['players'][0]['cards'] === [CARAVAN, 8]);

// --- The Orient: copied colors and double bonuses -------------------------------------------
$r = quiet(['orient']);
place($r, 0, 4, COPY);
$r['players'][0]['tokens']['diamond'] = 3;
$r['players'][0]['tokens']['ruby'] = 2;
$pay = ['card'=>COPY, 'pieces'=>['diamond','diamond','diamond','ruby','ruby']];
rejects($r, 'buy', $pay + ['pair'=>'onyx']);
own($r, 0, ofColor('onyx', 1));
rejects($r, 'buy', $pay);
rejects($r, 'buy', $pay + ['pair'=>'ruby']);
move($r, 'buy', $pay + ['pair'=>'onyx']);
verify($r['players'][0]['bonuses']['onyx'] === 2 && $r['players'][0]['pairs'][COPY] === 'onyx');

$r = table(['orient']);
$r['nobles'] = [3]; // 4 white, 4 black
own($r, 0, [TWIN, ...ofColor('diamond', 2), ...ofColor('onyx', 4)]);
verify($r['players'][0]['bonuses']['diamond'] === 4);
verify(cardCounts($r['players'][0], $catalog['cards'])['diamond'] === 3);
move($r, 'take', ['pieces'=>['diamond','sapphire','emerald']]);
verify($r['players'][0]['nobles'] === []);
own($r, 1, ofColor('diamond', 4));
own($r, 1, ofColor('onyx', 4));
move($r, 'take', ['pieces'=>['diamond','sapphire','emerald']]);
verify($r['players'][1]['nobles'] === [3] && $r['players'][1]['score'] === 3);

// --- The Orient: free cards chain through two levels before anything is replaced ------------
$r = quiet(['orient']);
place($r, 2, 4, COURT);
place($r, 1, 5, ENVOY);
place($r, 0, 5, COPY);
rich($r, 0);
$r['players'][0]['bonuses']['diamond'] = 0;
move($r, 'buy', ['card'=>COURT]);
verify($r['phase'] === 'claim2' && $r['market'][2][4] === null && $r['turn'] === 0);
rejects($r, 'claim', ['card'=>$r['market'][0][0]]);
rejects($r, 'claim', ['card'=>ENVOY]);
rejects($r, 'take', ['pieces'=>['ruby','onyx','diamond']]);
move($r, 'claim', ['card'=>ENVOY, 'pair'=>'diamond']);
verify($r['phase'] === 'claim1' && $r['market'][1][5] === null);
move($r, 'claim', ['card'=>COPY, 'pair'=>'diamond']);
verify($r['turn'] === 1 && $r['phase'] === 'play' && $r['players'][0]['bonuses']['diamond'] === 3);
verify(!in_array(null, array_merge(...$r['market']), true) && $r['players'][0]['score'] === 2);
verify(array_column($r['log'], 'action') === ['buy','claim','claim']);
// With nothing left to claim the turn simply moves on.
$r = quiet(['orient']);
place($r, 2, 4, COURT);
$r['market'][1] = array_fill(0, 6, null);
$r['decks'][1] = $r['decks'][4] = [];
rich($r, 0);
move($r, 'buy', ['card'=>COURT]);
verify($r['turn'] === 1);

// --- The Orient: cards that cost cards --------------------------------------------------------
$r = quiet(['orient']);
place($r, 2, 5, DRAGON);
$green = ofColor('emerald', 3);
own($r, 0, [102, ...$green, ...ofColor('ruby', 1)]); // 102 grants two green bonuses
own($r, 0, [COPY], [COPY=>'emerald']);
$r['players'][0]['nobles'] = [0];
$r['players'][0]['tokens']['gold'] = 3;
$score = $r['players'][0]['score'] = expansionScore($r['players'][0], $catalog);
verify($r['players'][0]['bonuses']['emerald'] === 6 && $score === 4);
rejects($r, 'buy', ['card'=>DRAGON]);
rejects($r, 'buy', ['card'=>DRAGON, 'spent'=>[COPY]]);
rejects($r, 'buy', ['card'=>DRAGON, 'spent'=>[COPY, COPY]]);
rejects($r, 'buy', ['card'=>DRAGON, 'spent'=>[COPY, ofColor('ruby', 1)[0]]]);
rejects($r, 'buy', ['card'=>DRAGON, 'spent'=>array_slice($green, 0, 2)]); // the copied green goes first
rejects($r, 'buy', ['card'=>DRAGON, 'spent'=>[COPY, 102], 'pieces'=>['gold']]);
move($r, 'buy', ['card'=>DRAGON, 'spent'=>[COPY, 102]]);
$p = $r['players'][0];
verify($p['bonuses']['emerald'] === 3 && $p['bonuses']['diamond'] === 1 && $p['pairs'] === []);
verify($p['score'] === $score - 1 + 3 && $p['nobles'] === [0] && !in_array(102, $p['cards'], true));

// --- Strongholds --------------------------------------------------------------------------------
$r = quiet(['strongholds']);
rich($r, 0);
rich($r, 1);
[$a, $b, $c] = [$r['market'][0][0], $r['market'][1][0], $r['market'][2][0]];
move($r, 'buy', ['card'=>$a]);
verify($r['phase'] === 'fort' && $r['market'][0][0] === null && count($r['decks'][0]) === 36);
rejects($r, 'fort', ['card'=>$a]);
rejects($r, 'raze', ['card'=>$b]);
move($r, 'fort', ['card'=>$b]);
verify($r['forts'] === [$b=>[0,1]] && $r['players'][0]['forts'] === 2 && $r['market'][0][0] !== null && $r['turn'] === 1);
// Occupied cards are closed to rivals in every way.
rejects($r, 'buy', ['card'=>$b]);
rejects($r, 'reserve', ['card'=>$b]);
move($r, 'buy', ['card'=>$r['market'][0][1]]);
rejects($r, 'fort', ['card'=>$b]);
rejects($r, 'fort', ['card'=>$c, 'from'=>$b]);
move($r, 'raze', ['card'=>$b]);
verify($r['forts'] === [] && $r['players'][0]['forts'] === 3 && $r['log'][count($r['log'])-1]['owner'] === 0);
// Two strongholds together cannot be removed. Reserving your own card brings them home.
$r['forts'] = [$b=>[0,2]];
$r['players'][0]['forts'] = 1;
move($r, 'take', ['pieces'=>['ruby','onyx','diamond']]);
move($r, 'buy', ['card'=>$r['market'][0][2]]);
rejects($r, 'raze', ['card'=>$b]);
move($r, 'fort', ['card'=>$c]);
move($r, 'reserve', ['card'=>$b]);
verify($r['players'][0]['forts'] === 3 && $r['forts'] === [$c=>[1,1]] && $r['players'][0]['reserved'] === [$b]);
// Buying from hand places a stronghold too.
move($r, 'take', ['pieces'=>['ruby','onyx','sapphire']]);
move($r, 'buy', ['card'=>$b]);
verify($r['phase'] === 'fort');

// With none in supply a stronghold must move.
$r = quiet(['strongholds']);
rich($r, 0);
$r['players'][0]['forts'] = 0;
$r['forts'] = [$r['market'][1][0]=>[0,2], $r['market'][2][0]=>[0,1]];
move($r, 'buy', ['card'=>$r['market'][0][0]]);
rejects($r, 'fort', ['card'=>$r['market'][1][1]]);
rejects($r, 'fort', ['card'=>$r['market'][2][0], 'from'=>$r['market'][2][0]]);
move($r, 'fort', ['card'=>$r['market'][1][1], 'from'=>$r['market'][2][0]]);
verify($r['forts'] === [$r['market'][1][0]=>[0,2], $r['market'][1][1]=>[0,1]] && $r['turn'] === 1);

// Conquest: the rulebook's example. Buy A, complete the trio on B, buy B, then place on C.
$r = quiet(['strongholds']);
rich($r, 0);
[$a, $b, $c] = [$r['market'][0][0], $r['market'][1][0], $r['market'][1][1]];
$r['forts'] = [$b=>[0,2]];
$r['players'][0]['forts'] = 1;
move($r, 'buy', ['card'=>$a]);
move($r, 'fort', ['card'=>$b]);
verify($r['phase'] === 'conquest' && $r['market'][0][0] === null);
rejects($r, 'buy', ['card'=>$c]);
move($r, 'buy', ['card'=>$b]);
verify($r['phase'] === 'fort' && $r['players'][0]['forts'] === 3 && $r['log'][2]['conquest'] === true);
move($r, 'fort', ['card'=>$c]);
verify($r['turn'] === 1 && $r['players'][0]['cards'] === [$a, $b] && count($r['decks'][0]) === 35 && count($r['decks'][1]) === 25);

// Conquest after taking gems, paid with the gems just taken, before the ten-token limit.
$r = quiet(['strongholds']);
$b = 32; // 1 white, 1 blue, 1 green, 1 black
place($r, 0, 0, $b);
$r['forts'] = [$b=>[0,3]];
$r['players'][0]['forts'] = 0;
$r['players'][0]['tokens'] = ['diamond'=>0,'sapphire'=>0,'emerald'=>0,'ruby'=>9,'onyx'=>1,'gold'=>0];
rejects($r, 'take', ['pieces'=>['diamond','sapphire','emerald'], 'returns'=>['ruby','ruby','ruby']]);
move($r, 'take', ['pieces'=>['diamond','sapphire','emerald']]);
verify($r['phase'] === 'conquest' && array_sum($r['players'][0]['tokens']) === 13);
$pass = $r;
move($pass, 'pass');
verify($pass['phase'] === 'return' && $pass['forts'] === [$b=>[0,3]]);
move($r, 'buy', ['card'=>$b, 'pieces'=>['diamond','sapphire','emerald','onyx']]);
move($r, 'fort', ['card'=>$r['market'][1][0]]);
verify($r['turn'] === 1 && array_sum($r['players'][0]['tokens']) === 9);
// An unaffordable conquest is never offered.
$r = quiet(['strongholds']);
place($r, 2, 0, 71);
$r['forts'] = [71=>[0,3]];
$r['players'][0]['forts'] = 0;
move($r, 'take', ['pieces'=>['diamond','sapphire','emerald']]);
verify($r['turn'] === 1);

// --- Both modules together ------------------------------------------------------------------------
// A free card triggers no second stronghold, and a rival stronghold protects it.
$r = quiet(['orient','strongholds']);
place($r, 1, 4, ENVOY);
$r['market'][0] = [0, 1, null, null, null, null];
$r['decks'][0] = $r['decks'][3] = [];
$r['forts'] = [0=>[1,1]];
$r['players'][1]['forts'] = 2;
rich($r, 0);
move($r, 'buy', ['card'=>ENVOY, 'pair'=>'ruby']);
verify($r['phase'] === 'claim1');
rejects($r, 'claim', ['card'=>0]);
move($r, 'claim', ['card'=>1]);
verify($r['phase'] === 'fort');
move($r, 'raze', ['card'=>0]);
verify($r['turn'] === 1 && $r['players'][1]['forts'] === 3);
// Claiming your own occupied card returns the stronghold.
$r = quiet(['orient','strongholds']);
place($r, 1, 4, ENVOY);
$r['forts'] = [$r['market'][0][0]=>[0,2]];
$r['players'][0]['forts'] = 1;
rich($r, 0);
move($r, 'buy', ['card'=>ENVOY, 'pair'=>'ruby']);
move($r, 'claim', ['card'=>$r['market'][0][0], 'pair'=>'ruby']);
verify($r['phase'] === 'fort' && $r['players'][0]['forts'] === 3);

// --- Trading posts ----------------------------------------------------------------------------------
// Earned at the end of the turn, one per turn, by cards rather than bonuses.
$r = quiet(['posts'], 2, 'silk');
own($r, 0, [...ofColor('diamond', 2), ...ofColor('onyx', 3)]);
move($r, 'take', ['pieces'=>['ruby','onyx','diamond']]);
verify($r['phase'] === 'post' && $r['turn'] === 0);
rejects($r, 'post', ['post'=>POST_FAME]);
move($r, 'post', ['post'=>POST_SCOUT]);
verify($r['players'][0]['posts'] === [POST_SCOUT] && $r['turn'] === 1);
move($r, 'take', ['pieces'=>['ruby','onyx','diamond']]);
move($r, 'take', ['pieces'=>['sapphire','sapphire']]);
verify($r['players'][0]['posts'] === [POST_SCOUT, POST_PAIR] && $r['turn'] === 1);

// Balkh: a pair adds a third gem of another color.
$r = quiet(['posts'], 2, 'silk');
$r['players'][0]['posts'] = [POST_PAIR];
rejects($r, 'take', ['pieces'=>['ruby','ruby']]);
rejects($r, 'take', ['pieces'=>['ruby','ruby','ruby']]);
rejects($r, 'take', ['pieces'=>['ruby','ruby','gold']]);
move($r, 'take', ['pieces'=>['ruby','ruby','onyx']]);
verify($r['players'][0]['tokens']['ruby'] === 2 && $r['players'][0]['tokens']['onyx'] === 1);
rejects($r, 'take', ['pieces'=>['emerald','emerald','onyx']]);

// Alexandria: one gem after every purchase, before the slot refills. It may be one just spent.
$r = quiet(['posts'], 2, 'silk');
$r['players'][0]['posts'] = [POST_GIFT];
place($r, 0, 0, 15); // 4 red
$r['bank'] = array_fill_keys(COLORS, 0);
$r['players'][0]['tokens']['ruby'] = 4;
move($r, 'buy', ['card'=>15, 'pieces'=>['ruby','ruby','ruby','ruby']]);
verify($r['phase'] === 'gift' && $r['market'][0][0] === null);
rejects($r, 'gift', ['pieces'=>['onyx']]);
rejects($r, 'gift', ['pieces'=>['gold']]);
rejects($r, 'gift', ['pieces'=>['ruby','ruby']]);
move($r, 'gift', ['pieces'=>['ruby']]);
verify($r['players'][0]['tokens']['ruby'] === 1 && $r['turn'] === 1);

// Lhasa: every wild covers two gems of one color, and overpaying is lost.
$r = quiet(['posts'], 2, 'silk');
$r['players'][0]['posts'] = [POST_GOLD];
place($r, 1, 0, 49); // 2 white, 4 blue, 1 red
verify($catalog['cards'][49]['cost'] === ['diamond'=>2,'sapphire'=>4,'emerald'=>0,'ruby'=>1,'onyx'=>0]);
$r['players'][0]['tokens']['gold'] = 5;
$r['players'][0]['tokens']['sapphire'] = 1;
rejects($r, 'buy', ['card'=>49, 'pieces'=>['gold','gold','gold']]);
rejects($r, 'buy', ['card'=>49, 'pieces'=>['gold','gold','gold','gold','gold']]);
$copy = $r;
move($copy, 'buy', ['card'=>49, 'pieces'=>['gold','gold','gold','gold']]); // 1 + 2 + 1
verify($copy['players'][0]['tokens']['gold'] === 1);
move($r, 'buy', ['card'=>49, 'pieces'=>['sapphire','gold','gold','gold','gold']]); // three blue still need two wilds
verify($r['players'][0]['tokens']['sapphire'] === 0);

// Merv: look at two cards, keep one, and the other goes under the deck. Rivals learn nothing.
$r = quiet(['orient','posts'], 2, 'silk');
$r['players'][0]['posts'] = [POST_SCOUT];
foreach ([1, 4] as $tier) {
    $deck = $r['decks'][$tier-1];
    [$under, $top] = array_slice($deck, -2);
    move($r, 'reserve', ['tier'=>$tier, 'card'=>$under]);
    verify($r['phase'] === 'peek' && $r['log'][count($r['log'])-1]['card'] === null);
    verify(expansionView($r, 0)['peek'] === [$under, $top] && expansionView($r, 1)['peek'] === null);
    verify(!array_key_exists('steps', expansionView($r, 1)) && !isset(expansionView($r, 1)['players'][0]['key']));
    rejects($r, 'keep', ['card'=>$deck[0]]);
    move($r, 'keep', ['card'=>$under]);
    verify(end($r['players'][0]['reserved']) === $under && $r['decks'][$tier-1][0] === $top);
    verify(count($r['decks'][$tier-1]) === count($deck) - 1 && $r['turn'] === 1);
    verify(expansionView($r, 1)['players'][0]['reserved'] === array_fill(0, $tier === 1 ? 1 : 2, null));
    move($r, 'take', ['pieces'=>['ruby','onyx','diamond']]);
}
$r = quiet(['posts'], 2, 'silk');
$r['players'][0]['posts'] = [POST_SCOUT];
$r['decks'][0] = [7];
move($r, 'reserve', ['tier'=>1]);
verify($r['turn'] === 1 && $r['players'][0]['reserved'] === [7]);
verify($r['players'][0]['tokens']['gold'] === 1);

// Xi'an: a point per post, including later ones, and it can end the game.
$r = quiet(['posts'], 2, 'silk');
own($r, 0, [...ofColor('emerald', 5), 71, 75, 79]); // three level III cards
$before = $r['players'][0]['score'];
move($r, 'take', ['pieces'=>['ruby','onyx','diamond']]);
verify($r['players'][0]['posts'] === [POST_FAME] && $r['players'][0]['score'] === $before + 1);
$r = quiet(['posts'], 2, 'silk');
own($r, 0, [...ofColor('emerald', 5), ...ofColor('diamond', 2)]);
$r['players'][0]['posts'] = [POST_FAME];
$r['players'][0]['nobles'] = [0,1,2,3];
move($r, 'take', ['pieces'=>['ruby','onyx','diamond']]);
verify($r['players'][0]['score'] === 14 && !$r['final']);
own($r, 0, ofColor('onyx', 3));
move($r, 'take', ['pieces'=>['ruby','onyx','diamond']]);
move($r, 'take', ['pieces'=>['ruby','onyx','diamond']]);
verify($r['players'][0]['score'] === 15 && $r['final'] && $r['turn'] === 1);

// Giving up cards never costs a post or a noble already earned.
$r = quiet(['orient','posts'], 2, 'silk');
own($r, 0, ofColor('emerald', 5));
$r['players'][0]['posts'] = [POST_FAME];
place($r, 2, 4, DRAGON);
move($r, 'buy', ['card'=>DRAGON, 'spent'=>ofColor('emerald', 2)]);
verify($r['players'][0]['posts'] === [POST_FAME] && $r['players'][0]['score'] === 4);

// --- Cities -----------------------------------------------------------------------------------------
$city = fn($id, $p) => cityReached($p, $catalog['cities'][$id], cardCounts($p, $catalog['cards']));
$r = quiet(['cities'], 2, 'silk');
own($r, 0, [...ofColor('diamond', 4), ...ofColor('ruby', 3)]);
$r['players'][0]['score'] = 14;
verify(!$city(8, $r['players'][0]));             // Samarkand: four more of one other color
own($r, 0, ofColor('ruby', 1, 3));
$r['players'][0]['score'] = 14;
verify($city(8, $r['players'][0]) && !$city(9, $r['players'][0]) && !$city(10, $r['players'][0]));
verify($city(5, $r['players'][0]));              // Timbuktu, printed face: 4 white 3 red
$r['players'][0]['score'] = 17;
verify($city(13, $r['players'][0]));             // Krakow: points alone
// Fifteen points do not end a game with cities, and only city holders can win.
$r = quiet(['cities'], 2, 'silk');
$r['cities'] = [2, 8, 10]; // the first asks for 13 points, 3 green and 4 black
own($r, 0, [71, 75, 79, 83, 87]);
verify($r['players'][0]['score'] === 20);
move($r, 'take', ['pieces'=>['ruby','onyx','diamond']]);
verify(!$r['final']);
own($r, 1, [...ofColor('emerald', 3), ...ofColor('onyx', 4), 71, 75, 79, 83]);
verify($r['players'][1]['score'] >= 13 && $r['players'][1]['score'] < $r['players'][0]['score']);
move($r, 'take', ['pieces'=>['ruby','onyx','emerald']]);
verify($r['phase'] === 'over' && $r['winners'] === [1]);
// Two holders compare points, then fewest cards, then share the win.
foreach ([[14,13,[0]], [13,14,[1]], [14,14,[0,1]]] as [$x, $y, $winners]) {
    $r = quiet(['cities'], 3, 'silk');
    $r['cities'] = [10, 11, 2];
    // Reach exact totals with four nobles worth three each and some one-point cards.
    foreach ([[0,$x],[1,$y]] as [$seat, $goal]) {
        $r['players'][$seat]['cards'] = [...ofColor('onyx', 4), ...ofColor('emerald', 3)];
        $ones = array_keys(array_filter($catalog['cards'], fn($c) => $c['points'] === 1 && $c['tier'] === 1));
        array_push($r['players'][$seat]['cards'], ...array_slice($ones, 0, $goal - 12));
        $r['players'][$seat]['nobles'] = [0,1,2,3];
        $r['players'][$seat]['score'] = expansionScore($r['players'][$seat], $catalog);
        verify($r['players'][$seat]['score'] === $goal);
    }
    if ($x === $y) verify(count($r['players'][0]['cards']) === count($r['players'][1]['cards']));
    for ($i = 0; $i < 3; $i++) move($r, 'take', ['pieces'=>['ruby','onyx','emerald']]);
    verify($r['phase'] === 'over' && $r['winners'] === $winners);
}
$r = quiet(['cities'], 2, 'silk');
$r['cities'] = [13, 2, 4];
foreach ([0,1] as $i) own($r, $i, [71, 75, 79, 83, 87]);
own($r, 1, ofColor('onyx', 1));
$r['players'][0]['nobles'] = $r['players'][1]['nobles'] = [0];
move($r, 'take', ['pieces'=>['ruby','onyx','diamond']]);
move($r, 'take', ['pieces'=>['ruby','onyx','diamond']]);
verify($r['phase'] === 'over' && $r['winners'] === [0]); // equal points, fewer cards

// --- Combining both expansions -------------------------------------------------------------------------
// Virtual wilds are doubled by Lhasa. A free card earns no gem. Conquest earns another.
$r = quiet(['orient','strongholds','posts'], 2, 'silk');
own($r, 0, [CARAVAN]);
$r['players'][0]['posts'] = [POST_GOLD, POST_GIFT];
place($r, 0, 0, 15); // 4 red
move($r, 'buy', ['card'=>15, 'spent'=>[CARAVAN]]);
verify($r['phase'] === 'gift' && $r['players'][0]['cards'] === [15]);
move($r, 'gift', ['pieces'=>['ruby']]);
verify($r['phase'] === 'fort');
$r = quiet(['orient','strongholds','posts'], 2, 'silk');
$r['players'][0]['posts'] = [POST_GIFT];
place($r, 1, 4, ENVOY);
place($r, 0, 0, 8); // 1 white, 1 green, 1 red, 1 black
$r['forts'] = [8=>[0,2]];
$r['players'][0]['forts'] = 1;
$r['players'][0]['bonuses'] = ['diamond'=>4,'sapphire'=>3,'emerald'=>1,'ruby'=>0,'onyx'=>1];
move($r, 'buy', ['card'=>ENVOY, 'pair'=>'onyx']);
move($r, 'claim', ['card'=>$r['market'][0][1], 'pair'=>'diamond']);
verify($r['phase'] === 'gift');
move($r, 'gift', ['pieces'=>['ruby']]);
move($r, 'fort', ['card'=>8]);
if ($r['phase'] === 'conquest') {
    move($r, 'buy', ['card'=>8, 'pieces'=>$r['players'][0]['bonuses']['ruby'] ? [] : ['ruby']]);
    verify($r['phase'] === 'gift');
} else throw new RuntimeException('The gem just gained should pay for the conquest');

// Nobles are awarded before posts, and posts before the city check.
$r = table(['orient','posts'], 2, 'silk');
$r['nobles'] = [2]; // 4 white, 4 blue
own($r, 0, [...ofColor('diamond', 4), ...ofColor('sapphire', 4)]);
move($r, 'take', ['pieces'=>['ruby','onyx','diamond']]);
verify(array_column($r['log'], 'action') === ['take','noble','post']);
// The point from a new post counts toward a city in the same turn.
$r = table(['cities','posts'], 2, 'silk');
$r['cities'] = [13, 4, 8]; // the first asks for 17 points and nothing else
own($r, 0, [...ofColor('emerald', 5), 71, 75, 79, 87]);
verify($r['players'][0]['score'] === 16);
move($r, 'take', ['pieces'=>['ruby','onyx','diamond']]);
verify($r['players'][0]['score'] === 17 && $r['final']);

// --- Timeouts resolve every pending choice and pass the turn ---------------------------------------------
foreach (['claim1','claim2','gift','fort','conquest','peek','return','noble','post'] as $phase) {
    $r = quiet(['orient','strongholds','posts'], 2, 'silk');
    rich($r, 0, 1);
    own($r, 0, ofColor('ruby', 1));
    $r['phase'] = $phase;
    if (in_array($phase, ['claim1','claim2','gift','fort'], true)) $r['steps'] = [$phase];
    if ($phase === 'peek') $r['peek'] = 3;
    if ($phase === 'return') $r['players'][0]['tokens']['ruby'] = 13;
    if ($phase === 'noble') { $r['nobles'] = [5,6]; own($r, 0, [...ofColor('sapphire',3), ...ofColor('emerald',3), ...ofColor('ruby',3), ...ofColor('diamond',3)]); }
    if ($phase === 'post') own($r, 0, [...ofColor('diamond',2), ...ofColor('onyx',3)]);
    expansionTimeout($r, $catalog);
    verify($r['turn'] === 1 && $r['phase'] === 'play' && array_sum($r['players'][0]['tokens']) <= 10);
    verify(!in_array(null, array_merge(...$r['market']), true));
}
$r = quiet(['strongholds']);
$all = array_merge(...$r['market']);
$r['forts'] = [];
foreach ($all as $id) $r['forts'][$id] = [1, 1];
rich($r, 0);
$hand = array_pop($r['decks'][0]);
$r['players'][0]['reserved'] = [$hand];
$r['players'][0]['forts'] = 3;
move($r, 'buy', ['card'=>$hand]);
expansionTimeout($r, $catalog);
verify($r['turn'] === 1 && count($r['forts']) === 11);

// A player with no legal move may pass, but nobody else can.
$r = quiet(['orient']);
rejects($r, 'pass');
$r['players'][0]['reserved'] = [71, 75, 79];
$r['market'] = [[], [], [83, 87, 72, 76, null, null]];
$r['bank'] = array_fill_keys(GEMS, 0) + ['gold'=>5];
move($r, 'pass');
verify($r['turn'] === 1);

// --- Play complete random games for every mix of modules ----------------------------------------------------
function legal(array $r): array {
    global $catalog;
    $me = $r['turn'];
    $p = $r['players'][$me];
    $cards = $catalog['cards'];
    $pair = max($p['bonuses']) ? array_search(max($p['bonuses']), $p['bonuses'], true) : null;
    $buy = function(int $id) use ($p, $cards, $pair): array {
        $card = $cards[$id];
        $move = ['action'=>'buy', 'card'=>$id];
        if ($card['bonus'] === 'wild') $move['pair'] = $pair;
        if (isset($card['toll'])) {
            $own = array_values(array_filter($p['cards'], fn($i) => ($p['pairs'][$i] ?? $cards[$i]['bonus']) === $card['toll']));
            usort($own, fn($x, $y) => isset($p['pairs'][$y]) <=> isset($p['pairs'][$x]));
            return $move + ['spent'=>array_slice($own, 0, 2)];
        }
        $pieces = [];
        foreach (GEMS as $c) for ($i = min($p['tokens'][$c], max(0, $card['cost'][$c] - $p['bonuses'][$c])); $i > 0; $i--) $pieces[] = $c;
        $wilds = wildsDue($card['cost'], $p['bonuses'], $pieces, hasPost($p, POST_GOLD) ? 2 : 1);
        $gold = min($wilds, $p['tokens']['gold']);
        $spent = array_slice(caravans($p, $cards), 0, intdiv($wilds - $gold + 1, 2));
        return $move + ['pieces'=>[...$pieces, ...array_fill(0, $gold, 'gold')], 'spent'=>$spent];
    };
    if ($r['phase'] === 'conquest') return [random_int(0, 3) ? $buy(conquestTarget($r, $catalog)) : ['action'=>'pass']];
    if ($r['phase'] === 'fort') {
        $options = [defaultFort($r)];
        foreach ($r['forts'] as $id => [$owner, $n]) if ($owner !== $me && $n === 1) $options[] = ['action'=>'raze','card'=>$id];
        foreach ($r['forts'] as $id => [$owner, $n]) if ($owner === $me && $p['forts'] > 0) array_push($options, ...array_fill(0, 4, ['action'=>'fort','card'=>$id]));
        return $options;
    }
    if ($r['phase'] !== 'play') return [expansionDefault($r, $catalog)];
    $moves = [];
    foreach ([...array_merge(openCards($r, 0), openCards($r, 1), openCards($r, 2)), ...$p['reserved']] as $id) {
        if (canAfford($p, $cards[$id], $cards)) $moves[] = $buy($id);
    }
    if ($moves && random_int(0, 9)) return $moves;
    $available = array_values(array_filter(GEMS, fn($c) => $r['bank'][$c] > 0));
    shuffle($available);
    if ($available) $moves[] = ['action'=>'take', 'pieces'=>array_slice($available, 0, 3)];
    foreach (GEMS as $c) if ($r['bank'][$c] >= 4) {
        $other = array_values(array_diff($available, [$c]));
        $moves[] = ['action'=>'take', 'pieces'=>[$c, $c, ...(hasPost($p, POST_PAIR) ? array_slice($other, 0, 1) : [])]];
    }
    if (count($p['reserved']) < 3) {
        foreach ($r['decks'] as $i => $deck) if ($deck) $moves[] = ['action'=>'reserve', 'tier'=>$i+1];
    }
    return $moves ?: [['action'=>'pass']];
}

$seen = [];
$games = 0;
foreach (range(1, 15) as $mask) foreach ([2,3,4] as $n) for ($game = 0; $game < 6; $game++) {
    $modules = array_values(array_filter(['orient','strongholds','cities','posts'], fn($m) => $mask >> array_search($m, ['orient','strongholds','cities','posts'], true) & 1));
    $r = table($modules, $n, array_intersect($modules, MODULES['sun']) ? 'sun' : 'silk');
    for ($step = 0; $step < 4000 && $r['phase'] !== 'over'; $step++) {
        $moves = legal($r);
        $choice = $moves[array_rand($moves)];
        $seat = $r['turn'];
        $seen[$r['phase'].'/'.$choice['action']] = true;
        move($r, $choice['action'], array_diff_key($choice, ['action'=>0]));
        // Gems, cards and strongholds are conserved, and totals always match the cards on show.
        foreach (COLORS as $c) {
            $sum = $r['bank'][$c] + array_sum(array_column(array_column($r['players'],'tokens'),$c));
            verify($sum === ($c === 'gold' ? 5 : [2=>4,3=>5,4=>7][$n]));
        }
        $ids = array_filter(array_merge(...$r['market'], ...$r['decks'], ...array_column($r['players'],'reserved'), ...array_column($r['players'],'cards')), 'is_int');
        verify(count($ids) === count(array_unique($ids)));
        foreach ($r['players'] as $i => $p) {
            verify($p['score'] === expansionScore($p, $catalog) || $r['turn'] === $i);
            $totals = array_fill_keys(GEMS, 0);
            foreach ($p['cards'] as $id) {
                $color = $p['pairs'][$id] ?? $catalog['cards'][$id]['bonus'];
                if (isset($totals[$color])) $totals[$color] += $catalog['cards'][$id]['quantity'] ?? 1;
            }
            verify($totals === $p['bonuses'] && count($p['posts']) === count(array_unique($p['posts'])));
            verify(count($p['reserved']) <= 3 && ($r['turn'] === $i || array_sum($p['tokens']) <= 10));
            if (in_array('strongholds', $modules, true)) {
                verify($p['forts'] + array_sum(array_map(fn($f) => $f[0] === $i ? $f[1] : 0, $r['forts'])) === 3);
            }
        }
        if ($r['phase'] === 'play') {
            foreach ($r['market'] as $i => $row) foreach ($row as $j => $id) verify($id !== null || !$r['decks'][$j < 4 ? $i : $i + 3]);
        }
    }
    verify($r['phase'] === 'over' || $step === 4000);
    if ($r['phase'] === 'over') {
        $games++;
        foreach ($r['winners'] as $w) verify(in_array('cities', $modules, true) ? reachesCity($r, $r['players'][$w], $catalog) : $r['players'][$w]['score'] >= 15);
    }
}
foreach (['play/buy','play/take','play/reserve','claim1/claim','claim2/claim','gift/gift','fort/fort','fort/raze','conquest/buy','conquest/pass','peek/keep'] as $key) {
    if (!isset($seen[$key])) throw new RuntimeException("Random play never reached $key");
}
echo "Expansion rules passed. $games of 270 random games finished across 15 module mixes.\n";
