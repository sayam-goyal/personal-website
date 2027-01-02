<?php
// Splendor Duel: The Counterfeiters. Run after npm run build with php tests/splendor-forgers.php.
declare(strict_types=1);
require __DIR__.'/../dist/splendor/game.php';
require __DIR__.'/../dist/splendor/duel.php';
$catalog = json_decode(file_get_contents(__DIR__.'/../dist/splendor/catalog.json'), true, 512, JSON_THROW_ON_ERROR)['variants']['forgers'];

function verify(bool $condition): void {
    if (!$condition) throw new RuntimeException('Failed at line '.debug_backtrace()[0]['line']);
}

function table(): array {
    global $catalog;
    $r = ['id'=>'test', 'version'=>0, 'variant'=>'forgers', 'players'=>[player('A','a'), player('B','b')]];
    duelDeal($r, 0, $catalog);
    return $r;
}

function move(array &$r, string $action, array $data = []): void {
    global $catalog;
    duelPlay($r, $r['turn'], ['action'=>$action] + $data, $catalog);
    $r = json_decode(json_encode($r), true);
}

function rejects(array $r, string $action, array $data = []): void {
    $copy = json_decode(json_encode($r), true);
    try { move($copy, $action, $data); }
    catch (DomainException $e) { return; }
    throw new RuntimeException("Accepted invalid $action at line ".debug_backtrace()[0]['line']);
}

// A board the test controls. Tokens that are not placed or held go in the bag.
function board(array &$r, array $tokens): void {
    $r['board'] = array_pad($tokens, 25, null);
}

function hold(array &$r, int $seat, array $tokens): void {
    foreach ($tokens as $c => $n) $r['players'][$seat]['tokens'][$c] = $n;
}

function hire(array &$r, int $seat, int ...$ids): void {
    foreach ($ids as $id) {
        $r['players'][$seat]['forgers'][] = $id;
        $r['forgers'] = array_values(array_diff($r['forgers'], [$id]));
        $r['forgerDeck'] = array_values(array_diff($r['forgerDeck'], [$id]));
    }
}

// Put a Royal at the front of the court.
function court(array &$r, int ...$ids): void {
    $rest = array_values(array_diff(range(0, 11), $ids));
    $r['royals'] = [...$ids, ...array_slice($rest, 0, 4 - count($ids))];
    $r['royalDeck'] = array_slice($rest, 4 - count($ids));
}

function offer(array &$r, int $id): void {
    $rest = array_values(array_diff(range(0, 16), [$id]));
    $r['forgers'] = [$id, $rest[0], $rest[1]];
    $r['forgerDeck'] = array_slice($rest, 2);
}

// --- Setup --------------------------------------------------------------------------------
verify(count($catalog['cards']) === 67 && count($catalog['royals']) === 12 && count($catalog['forgers']) === 17);
verify(array_sum(array_column($catalog['royals'], 'points')) === 3+2+2+2+2+1+1+1+1+0+1+1);
foreach ($catalog['forgers'] as $id => $f) verify($f['id'] === $id && $f['cost']['glass'] >= 1);
$price = fn($id) => array_filter($catalog['forgers'][$id]['cost']);
verify($price(1) == ['sapphire'=>2,'glass'=>1] && $price(4) == ['onyx'=>2,'glass'=>1]); // the two inferred prices
verify($price(FORGE_BRIBE) == ['glass'=>3,'gold'=>1] && $price(FORGE_LIMIT) == ['diamond'=>1,'pearl'=>1,'glass'=>2]);
verify($price(5) == ['sapphire'=>1,'onyx'=>1,'glass'=>1] && $price(6) == ['pearl'=>1,'glass'=>2]);
verify($price(FORGE_EXTRA) == ['ruby'=>1,'onyx'=>1,'glass'=>2] && $price(FORGE_THEFT) == ['pearl'=>1,'glass'=>2]);
$r = table();
$all = array_count_values([...$r['board'], ...$r['bag']]);
verify(count($r['bag']) === 4 && count(array_filter($r['board'])) === 25);
verify($all['glass'] === 4 && $all['pearl'] === 2 && $all['gold'] === 3 && $all['ruby'] === 4);
verify(count($r['royals']) === 4 && count($r['royalDeck']) === 8 && count($r['forgers']) === 3 && count($r['forgerDeck']) === 14);
$view = duelView($r, 1);
verify($view['bag'] === 4 && $view['royalDeck'] === 8 && $view['forgerDeck'] === 14 && !isset($view['players'][0]['key']));
verify($view['decks'] === [25,20,10] && array_column($r['players'],'privileges') === [0,1]);

// --- Glassware on the board -----------------------------------------------------------------
$r = table();
board($r, ['glass','glass','glass','glass','ruby']);
move($r, 'take', ['indices'=>[0,1,2]]);
verify($r['players'][0]['tokens']['glass'] === 3 && $r['players'][1]['privileges'] === 2);
move($r, 'privilege', ['index'=>3]);
verify($r['players'][1]['tokens']['glass'] === 1 && $r['turn'] === 1);
rejects($r, 'privilege', ['indices'=>[4, 4]]);

// --- Hiring: a main action, paid with bonuses, tokens, glass and gold --------------------------
$r = table();
offer($r, 2); // Green Dye: 1 glass, 2 green
hold($r, 0, ['glass'=>1, 'emerald'=>1, 'gold'=>1]);
rejects($r, 'hire', ['forger'=>2, 'pieces'=>['glass','emerald']]);
rejects($r, 'hire', ['forger'=>2, 'pieces'=>['glass','emerald','gold','gold']]);
rejects($r, 'hire', ['forger'=>$r['forgerDeck'][0], 'pieces'=>['glass','emerald','gold']]);
rejects($r, 'reserve', ['forger'=>2, 'index'=>array_search('gold', $r['board'], true)]);
$copy = $r;
move($copy, 'hire', ['forger'=>2, 'pieces'=>['glass','emerald','gold']]);
verify($copy['players'][0]['forgers'] === [2] && $copy['turn'] === 1 && array_sum($copy['players'][0]['tokens']) === 0);
verify(count($copy['bag']) === 7 && $copy['forgers'][0] !== 2 && count($copy['forgerDeck']) === 13);
$r['players'][0]['bonuses']['emerald'] = 1; // jewel bonuses discount the gems, never the glass
move($r, 'hire', ['forger'=>2, 'pieces'=>['glass','emerald']]);
verify($r['players'][0]['tokens']['gold'] === 1);
// Gold printed in a price has to be gold.
$r = table();
offer($r, FORGE_CROWNS);
hold($r, 0, ['glass'=>3, 'gold'=>1]);
rejects($r, 'hire', ['forger'=>FORGE_CROWNS, 'pieces'=>['glass','glass','glass']]);
move($r, 'hire', ['forger'=>FORGE_CROWNS, 'pieces'=>['glass','glass','gold']]);
verify($r['players'][0]['crowns'] === 2);

// --- Conversions ----------------------------------------------------------------------------------
$r = table();
$r['market'][2][0] = 59; // 6 white, 2 blue, 2 black
hire($r, 0, 0, 1, 5, 6, 7);
hold($r, 0, ['glass'=>4, 'gold'=>3, 'diamond'=>2, 'sapphire'=>1, 'onyx'=>1]);
$pay = fn(array $glass, string ...$pieces) => ['card'=>59, 'glass'=>$glass, 'pieces'=>$pieces];
// White Dye twice covers 4 white. Prism covers 1 blue and 1 black for two more glass.
$good = $pay([[0],[0],[5,'sapphire'],[5,'onyx']], 'glass','glass','glass','glass','diamond','diamond','sapphire','onyx');
rejects($r, 'buy', $pay([[0],[0],[0]], 'glass','glass','glass','sapphire','gold','onyx','gold'));
rejects($r, 'buy', $pay([[2]], 'glass','diamond','diamond'));                 // not owned
rejects($r, 'buy', $pay([[5]], 'glass','diamond','diamond'));                 // no color chosen
rejects($r, 'buy', $pay([[5,'pearl']], 'glass','diamond','diamond'));
rejects($r, 'buy', $pay([[7]], 'glass','diamond','diamond'));                 // no pearl to pay
rejects($r, 'buy', $pay([[6,'diamond'],[6,'diamond']], 'glass','glass','glass','glass','sapphire','onyx','gold','gold'));
rejects($r, 'buy', $pay([], 'glass','glass','glass','glass','diamond','diamond','sapphire','onyx'));
rejects($r, 'buy', $pay([[0],[0]], 'glass','glass','diamond','diamond','sapphire','onyx'));
foreach (['nope', [['x']], [[0,'diamond'],5], [[99]]] as $bad) rejects($r, 'buy', ['card'=>59, 'glass'=>$bad, 'pieces'=>[]]);
$copy = $r;
move($copy, 'buy', $good);
verify($copy['turn'] === 1 && $copy['players'][0]['score'] === 4 && $copy['players'][0]['tokens']['gold'] === 3);
// Crucible: two glass for three of one color. Gold may replace glass inside a conversion.
move($r, 'buy', $pay([[0],[0],[1]], 'glass','glass','glass','diamond','diamond','gold','onyx'));
verify($r['players'][0]['tokens']['glass'] === 1 && $r['players'][0]['tokens']['sapphire'] === 1);
$r = table();
$r['market'][2][0] = 65; // 8 red, extra turn, copies a color
hire($r, 0, 6, 3);
$r['players'][0]['bonuses']['ruby'] = 1;
hold($r, 0, ['gold'=>4]);
move($r, 'buy', ['card'=>65, 'pair'=>'ruby', 'glass'=>[[3],[3],[6,'ruby']], 'pieces'=>['gold','gold','gold','gold']]);
verify($r['players'][0]['score'] === 3 && $r['turn'] === 0 && $r['used'] === []); // extra turn resets every counterfeiter
// False Oyster pays a pearl, and conversions help hire counterfeiters too, but not themselves.
$r = table();
hire($r, 0, 7);
offer($r, 6); // Crucible: 2 glass, 1 pearl
hold($r, 0, ['glass'=>3]);
move($r, 'hire', ['forger'=>6, 'glass'=>[[7]], 'pieces'=>['glass','glass','glass']]);
verify($r['players'][0]['forgers'] === [7, 6]);
$r = table();
offer($r, 7);
hold($r, 0, ['glass'=>2]);
rejects($r, 'hire', ['forger'=>7, 'glass'=>[[7]], 'pieces'=>['glass','glass']]);

// --- Forged Seal: only the first privilege each turn takes two -------------------------------------
$r = table();
board($r, ['ruby','ruby','pearl','glass','gold','onyx']);
hire($r, 0, FORGE_SCROLL);
$r['players'][0]['privileges'] = 3;
$r['players'][1]['privileges'] = 0;
rejects($r, 'privilege', ['indices'=>[0,1,2]]);
rejects($r, 'privilege', ['indices'=>[0,4]]);
rejects($r, 'privilege', ['indices'=>[0,0]]);
move($r, 'privilege', ['indices'=>[2,3]]);
rejects($r, 'privilege', ['indices'=>[0,1]]);
move($r, 'privilege', ['indices'=>[5]]);
verify($r['players'][0]['privileges'] === 1 && array_sum($r['players'][0]['tokens']) === 3);
move($r, 'take', ['indices'=>[0,1]]);
verify($r['used'] === [] && $r['turn'] === 1);

// --- End of turn offers ------------------------------------------------------------------------------
$r = table();
board($r, ['ruby','onyx','emerald']);
hire($r, 0, FORGE_EXTRA, FORGE_THEFT);
$r['players'][0]['privileges'] = 2;
$r['players'][1]['privileges'] = 0;
hold($r, 0, ['glass'=>1, 'gold'=>1]);
hold($r, 1, ['glass'=>1, 'gold'=>1]);
move($r, 'take', ['indices'=>[0]]);
verify($r['phase'] === 'tricks' && $r['turn'] === 0 && forgerTricks($r) === [FORGE_EXTRA, FORGE_THEFT]);
rejects($r, 'trick', ['forger'=>FORGE_SCOUT, 'pieces'=>['glass','gold'], 'tier'=>1]);
rejects($r, 'trick', ['forger'=>FORGE_THEFT, 'pieces'=>[]]);
rejects($r, 'trick', ['forger'=>FORGE_THEFT, 'pieces'=>['ruby']]);
rejects($r, 'take', ['indices'=>[1]]);
move($r, 'trick', ['forger'=>FORGE_THEFT, 'pieces'=>['glass']]);
verify($r['phase'] === 'steal' && $r['players'][0]['privileges'] === 1);
rejects($r, 'steal', ['color'=>'gold']);
move($r, 'steal', ['color'=>'glass']);
verify($r['phase'] === 'tricks' && $r['players'][0]['tokens']['glass'] === 1 && $r['players'][1]['tokens']['glass'] === 0);
rejects($r, 'trick', ['forger'=>FORGE_THEFT, 'pieces'=>['glass']]);
move($r, 'trick', ['forger'=>FORGE_EXTRA, 'pieces'=>['gold']]);
verify($r['turn'] === 0 && $r['phase'] === 'play' && $r['round'] === 2 && $r['players'][0]['privileges'] === 0);
move($r, 'take', ['indices'=>[1]]);
verify($r['turn'] === 1); // no privilege left, so nothing is offered
// The offer can be declined, and it comes before the token limit.
$r = table();
board($r, ['ruby','onyx','emerald']);
hire($r, 0, FORGE_EXTRA);
$r['players'][0]['privileges'] = 1;
hold($r, 0, ['glass'=>1, 'diamond'=>10]);
move($r, 'take', ['indices'=>[0]]);
verify($r['phase'] === 'tricks');
$copy = $r;
move($copy, 'done');
verify($copy['phase'] === 'return');
move($copy, 'return', ['pieces'=>['diamond','diamond']]);
verify($copy['turn'] === 1 && $copy['phase'] === 'play' && !isset($copy['settled']));
move($r, 'trick', ['forger'=>FORGE_EXTRA, 'pieces'=>['glass']]);
verify($r['phase'] === 'return');
move($r, 'return', ['pieces'=>['diamond']]);
verify($r['turn'] === 0 && $r['phase'] === 'play');

// Court Painter: 1 glass plus 1 per Royal owned. Only bribed Royals are replaced, and crowns
// still attract two more.
$r = table();
board($r, ['ruby','onyx','emerald']);
hire($r, 0, FORGE_BRIBE);
court($r, 0, 2);
hold($r, 0, ['glass'=>3, 'gold'=>2]);
move($r, 'take', ['indices'=>[0]]);
rejects($r, 'trick', ['forger'=>FORGE_BRIBE, 'pieces'=>['glass','glass'], 'royal'=>0]);
rejects($r, 'trick', ['forger'=>FORGE_BRIBE, 'pieces'=>['glass'], 'royal'=>$r['royalDeck'][0]]);
move($r, 'trick', ['forger'=>FORGE_BRIBE, 'pieces'=>['glass'], 'royal'=>0]);
verify($r['players'][0]['royals'] === [0] && $r['players'][0]['score'] === 3 && count($r['royals']) === 4 && count($r['royalDeck']) === 7);
verify($r['turn'] === 1);
move($r, 'take', ['indices'=>[1]]);
$r['players'][0]['crowns'] = 3;
move($r, 'take', ['indices'=>[2]]);
verify($r['phase'] === 'royal');
move($r, 'royal', ['royal'=>2]);
verify(count($r['royals']) === 3 && $r['players'][0]['bribes'] === 1 && $r['phase'] === 'tricks');
move($r, 'trick', ['forger'=>FORGE_BRIBE, 'pieces'=>['glass','glass','gold'], 'royal'=>$r['royals'][0]]);
verify(count($r['players'][0]['royals']) === 3);

// Hidden Lining: glass is invisible to the limit and cannot be handed back.
$r = table();
board($r, ['ruby','onyx','emerald']);
hire($r, 0, FORGE_LIMIT);
hold($r, 0, ['glass'=>4, 'diamond'=>9]);
$copy = $r;
move($copy, 'take', ['indices'=>[0]]);
verify($copy['turn'] === 1);
move($r, 'take', ['indices'=>[0,1]]);
verify($r['phase'] === 'return');
rejects($r, 'return', ['pieces'=>['glass']]);
move($r, 'return', ['pieces'=>['diamond']]);
verify($r['turn'] === 1 && array_sum($r['players'][0]['tokens']) === 14);

// Spyglass: see three cards, reserve one without gold, and put two under the deck.
$r = table();
board($r, ['ruby','onyx','emerald']);
hire($r, 0, FORGE_SCOUT);
hold($r, 0, ['glass'=>2]);
move($r, 'take', ['indices'=>[0]]);
rejects($r, 'trick', ['forger'=>FORGE_SCOUT, 'pieces'=>['glass','glass'], 'tier'=>4]);
move($r, 'trick', ['forger'=>FORGE_SCOUT, 'pieces'=>['glass','glass'], 'tier'=>2]);
$top = array_slice($r['decks'][1], -3);
verify($r['phase'] === 'peek' && duelView($r, 0)['peek'] === $top && duelView($r, 1)['peek'] === null);
rejects($r, 'keep', ['card'=>$r['decks'][1][0]]);
move($r, 'keep', ['card'=>$top[1]]);
verify($r['players'][0]['reserved'] === [$top[1]] && array_slice($r['decks'][1], 0, 2) === [$top[0], $top[2]]);
verify(count($r['decks'][1]) === 19 && $r['turn'] === 1 && $r['players'][0]['tokens']['gold'] === 0);
verify(duelView($r, 1)['players'][0]['reserved'] === [null] && !str_contains(json_encode($r['log']), (string)$top[1].'"'));
$r = table();
board($r, ['ruby']);
hire($r, 0, FORGE_SCOUT);
hold($r, 0, ['glass'=>2]);
$r['players'][0]['reserved'] = [1,2,3];
move($r, 'take', ['indices'=>[0]]);
verify($r['turn'] === 1); // a full hand hides the offer

// Crown Mold: two crowns can attract a Royal or win on the spot.
$r = table();
court($r, 0);
offer($r, FORGE_CROWNS);
hold($r, 0, ['glass'=>2, 'gold'=>1]);
$r['players'][0]['crowns'] = 1;
move($r, 'hire', ['forger'=>FORGE_CROWNS, 'pieces'=>['glass','glass','gold']]);
verify($r['phase'] === 'royal' && $r['players'][0]['crowns'] === 3);
$r = table();
offer($r, FORGE_CROWNS);
hold($r, 0, ['glass'=>2, 'gold'=>1]);
$r['players'][0]['crowns'] = 8;
$r['players'][0]['royals'] = [0, 1];
move($r, 'hire', ['forger'=>FORGE_CROWNS, 'pieces'=>['glass','glass','gold']]);
verify($r['phase'] === 'over' && $r['winners'] === [0]);

// Smuggler's Trunk: two reservations for one gold, and room for five.
$r = table();
board($r, ['gold','gold','ruby']);
hire($r, 0, FORGE_HANDS);
$r['players'][0]['reserved'] = [60, 61];
$id = $r['market'][0][0];
move($r, 'reserve', ['index'=>0, 'card'=>$id]);
verify($r['phase'] === 'second' && $r['turn'] === 0 && $r['market'][0][0] !== $id);
rejects($r, 'reserve', ['index'=>1, 'tier'=>1]);
move($r, 'draft', ['tier'=>3]);
verify(count($r['players'][0]['reserved']) === 4 && $r['players'][0]['tokens']['gold'] === 1 && $r['turn'] === 1);
move($r, 'take', ['indices'=>[2]]);
move($r, 'reserve', ['index'=>1, 'tier'=>1]);
verify(count($r['players'][0]['reserved']) === 5 && $r['turn'] === 1); // no room for a second
$r = table();
hire($r, 0, FORGE_HANDS);
move($r, 'reserve', ['index'=>array_search('gold', $r['board'], true), 'tier'=>1]);
move($r, 'pass');
verify($r['turn'] === 1);

// Trick Mirror: two matching tokens, or any one, once per turn.
foreach ([[[0,1],true], [[0],true], [[2],true], [[3],true], [[0,2],false], [[2,2],false], [[4],false], [[],false]] as [$indices, $ok]) {
    $r = table();
    board($r, ['diamond','diamond','ruby','glass','gold']);
    hire($r, 0, FORGE_MATCH);
    $r['market'][0][0] = 2; // white jewel with the matching power
    $r['players'][0]['bonuses'] = array_fill_keys(GEMS, 5);
    move($r, 'buy', ['card'=>2]);
    verify($r['phase'] === 'match');
    if (!$ok) rejects($r, 'match', ['indices'=>$indices]);
    else {
        move($r, 'match', ['indices'=>$indices]);
        verify($r['turn'] === 1 && array_sum($r['players'][0]['tokens']) === count($indices));
    }
}
$r = table();
board($r, ['ruby','gold']);
$r['market'][0][0] = 2;
$r['players'][0]['bonuses'] = array_fill_keys(GEMS, 5);
$copy = $r;
move($copy, 'buy', ['card'=>2]);
verify($copy['turn'] === 1); // without the mirror nothing matches
hire($r, 0, FORGE_MATCH);
move($r, 'buy', ['card'=>2]);
move($r, 'match', ['index'=>0]);
verify($r['players'][0]['tokens']['ruby'] === 1);

// --- New Royals -------------------------------------------------------------------------------------
function crowned(int $royal): array {
    $r = table();
    court($r, $royal);
    board($r, ['ruby','ruby','ruby','ruby','pearl','pearl','glass','glass','gold','onyx']);
    $r['bag'] = ['glass','gold','emerald'];
    $r['players'][0]['crowns'] = 3;
    move($r, 'take', ['indices'=>[9]]);
    verify($r['phase'] === 'royal');
    move($r, 'royal', ['royal'=>$royal]);
    verify($r['players'][0]['royals'] === [$royal] && count($r['royals']) === 3);
    return $r;
}
$r = crowned(4); // reserve without gold
verify($r['phase'] === 'draft' && $r['players'][0]['score'] === 2);
rejects($r, 'pass');
move($r, 'draft', ['card'=>$r['market'][1][2]]);
verify($r['turn'] === 1 && count($r['players'][0]['reserved']) === 1 && $r['players'][0]['tokens']['gold'] === 0);
$r = crowned(5); // recruit face up
$id = $r['forgers'][1];
move($r, 'recruit', ['forger'=>$id]);
verify($r['players'][0]['forgers'] === [$id] && $r['forgers'][1] !== $id);
$r = crowned(5); // recruit unseen
$id = $r['forgerDeck'][count($r['forgerDeck'])-1];
$row = $r['forgers'];
move($r, 'recruit');
verify($r['players'][0]['forgers'] === [$id] && $r['forgers'] === $row);
$r = crowned(6); // gold without reserving
verify($r['phase'] === 'gild');
rejects($r, 'gild', ['index'=>0]);
move($r, 'gild', ['index'=>8]);
verify($r['players'][0]['tokens']['gold'] === 1 && $r['players'][0]['reserved'] === []);
$r = crowned(7); // up to two from the bag, gold included
verify($r['phase'] === 'bag');
foreach ([-1, 3, '2', null] as $bad) rejects($r, 'bag', ['count'=>$bad]);
move($r, 'bag', ['count'=>2]);
verify($r['turn'] === 1 && count($r['bag']) === 1 && array_sum($r['players'][0]['tokens']) === 3);
$r = crowned(8); // up to four that match, with no privilege for the rival
verify($r['phase'] === 'set');
foreach ([[0,4],[8],[0,1,2,3,4],[0,0]] as $bad) rejects($r, 'set', ['indices'=>$bad]);
$rival = $r['players'][1]['privileges'];
move($r, 'set', ['indices'=>[0,3,1,2]]);
verify($r['players'][0]['tokens']['ruby'] === 4 && $r['players'][1]['privileges'] === $rival && $r['turn'] === 1);
$r = crowned(8);
move($r, 'set', ['indices'=>[4,5]]);
verify($r['players'][0]['tokens']['pearl'] === 2);
$r = crowned(9); // any three
verify($r['phase'] === 'haul' && $r['players'][0]['score'] === 0);
rejects($r, 'haul', ['indices'=>[0,4,8]]);
rejects($r, 'haul', ['indices'=>[0,1,2,3]]);
move($r, 'haul', ['indices'=>[0,4,7]]);
verify(array_sum($r['players'][0]['tokens']) === 4 && $r['turn'] === 1);

// Nine crowns, or nine points in a color, win with the right Royal and nothing less.
foreach ([[11,'crowns',true],[10,'crowns',false],[10,'color',true],[11,'color',false],[0,'crowns',false]] as [$royal, $goal, $wins]) {
    $r = table();
    board($r, ['ruby','onyx','emerald']);
    $r['players'][0]['royals'] = [$royal, 1];
    if ($goal === 'crowns') $r['players'][0]['crowns'] = 9;
    else $r['players'][0]['prestige']['ruby'] = 9;
    move($r, 'take', ['indices'=>[0]]);
    verify(($r['phase'] === 'over') === $wins);
}
// Gaining that Royal can win at once, and a win skips the end-of-turn offers.
$r = table();
board($r, ['ruby','onyx','emerald']);
court($r, 11);
hire($r, 0, FORGE_SCOUT);
hold($r, 0, ['glass'=>2]);
$r['players'][0]['crowns'] = 9;
$r['players'][0]['royals'] = [0];
$r['royals'] = array_values(array_diff($r['royals'], [0]));
move($r, 'take', ['indices'=>[0]]);
verify($r['phase'] === 'royal');
move($r, 'royal', ['royal'=>11]);
verify($r['phase'] === 'over' && $r['winners'] === [0]);

// Without a matching token left, the flexible match may be declined. With one, it may not.
$r = table();
board($r, ['ruby','gold']);
hire($r, 0, FORGE_MATCH);
$r['phase'] = 'match';
$r['match'] = 'diamond';
move($r, 'match', ['indices'=>[]]);
verify($r['turn'] === 1 && array_sum($r['players'][0]['tokens']) === 0);
$r = table();
board($r, ['ruby','diamond']);
hire($r, 0, FORGE_MATCH);
$r['phase'] = 'match';
$r['match'] = 'diamond';
rejects($r, 'match', ['indices'=>[]]);

// --- Timeouts: every pending choice resolves and the turn passes ---------------------------------------
foreach (['second','draft','recruit','gild','set','haul','bag','tricks','peek','match','steal','royal','return'] as $phase) {
    $r = table();
    board($r, ['ruby','ruby','pearl','glass','gold','onyx']);
    $r['phase'] = $phase;
    hire($r, 0, FORGE_HANDS, FORGE_MATCH, FORGE_SCOUT);
    hold($r, 0, ['glass'=>2]);
    hold($r, 1, ['pearl'=>1]);
    if ($phase === 'peek') $r['peek'] = 0;
    if ($phase === 'match') $r['match'] = 'diamond';
    if ($phase === 'return') hold($r, 0, ['ruby'=>14]);
    duelTimeout($r, $catalog);
    verify($r['turn'] === 1 && $r['phase'] === 'play' && !isset($r['settled']) && duelLoad($r['players'][0]) <= 10);
}

// --- Play complete random games --------------------------------------------------------------------------
function forgerMoves(array $r): array {
    global $catalog;
    $me = $r['turn'];
    $p = $r['players'][$me];
    $any = fn(array $list) => $list[array_rand($list)];
    $loose = array_keys(array_filter($r['board'], fn($c) => $c && $c !== 'gold'));
    $fee = fn(int $n) => array_slice([...array_fill(0, $p['tokens']['glass'], 'glass'), ...array_fill(0, $p['tokens']['gold'], 'gold')], 0, $n);
    $jewels = array_values(array_filter(array_merge(...$r['market']), 'is_int'));
    switch ($r['phase']) {
        case 'tricks':
            $id = $any(forgerTricks($r));
            if (!random_int(0, 3)) return ['action'=>'done'];
            $need = [FORGE_BRIBE=>1+count($p['royals']), FORGE_SCOUT=>2][$id] ?? 1;
            return ['action'=>'trick','forger'=>$id,'pieces'=>$fee($need),'royal'=>$r['royals'][0] ?? null,'tier'=>array_key_first(array_filter($r['decks']))+1];
        case 'draft': case 'second': return ['action'=>'draft','card'=>$any($jewels)];
        case 'return': return ['action'=>'return','pieces'=>largestPiles(owns($p, FORGE_LIMIT) ? array_diff_key($p['tokens'], ['glass'=>0]) : $p['tokens'], 10)];
        case 'steal': return ['action'=>'steal','color'=>$any(array_keys(array_filter(array_diff_key($r['players'][1-$me]['tokens'], ['gold'=>0]))))];
        case 'match': return ['action'=>'match','index'=>duelFind($r, $r['match'])];
        case 'royal': return ['action'=>'royal','royal'=>$any($r['royals'])];
        case 'play': break;
        default: return forgerDefault($r);
    }
    // Look for a purchase, trying each conversion the player owns.
    $convert = array_values(array_filter($p['forgers'], fn($id) => isset($catalog['forgers'][$id]['convert'])));
    $try = function(array $cost) use ($p, $convert, $catalog): ?array {
        $plans = [[]];
        foreach ($convert as $id) foreach ($catalog['forgers'][$id]['convert']['color'] ?? null ? [null] : GEMS as $c) $plans[] = [[$id, $c]];
        foreach ($plans as $plan) {
            $due = [];
            foreach ($cost as $c => $n) $due[$c] = max(0, $n - ($p['bonuses'][$c] ?? 0));
            $due += ['glass'=>0, 'gold'=>0];
            foreach ($plan as [$id, $c]) {
                $power = $catalog['forgers'][$id]['convert'];
                $c = $power['color'] ?? $c;
                if (($due[$c] ?? 0) < 1) continue 2;
                $due[$c] = max(0, $due[$c] - $power['worth']);
                $due['glass'] += $power['glass'];
            }
            $pieces = [];
            $gold = $due['gold'];
            foreach ($due as $c => $n) {
                if ($c === 'gold') continue;
                $use = min($n, $p['tokens'][$c] ?? 0);
                for ($i = 0; $i < $use; $i++) $pieces[] = $c;
                $gold += $n - $use;
            }
            if ($gold <= $p['tokens']['gold']) return ['glass'=>$plan, 'pieces'=>[...$pieces, ...array_fill(0, $gold, 'gold')]];
        }
        return null;
    };
    $buys = [];
    foreach ([...$jewels, ...$p['reserved']] as $id) {
        $card = $catalog['cards'][$id];
        if ($card['bonus'] === 'wild' && !max($p['bonuses'])) continue;
        if ($pay = $try($card['cost'])) $buys[] = ['action'=>'buy','card'=>$id,'pair'=>array_search(max($p['bonuses']), $p['bonuses'], true)] + $pay;
    }
    foreach (array_filter($r['forgers'], 'is_int') as $id) {
        if ($pay = $try($catalog['forgers'][$id]['cost'])) array_push($buys, ...array_fill(0, 3, ['action'=>'hire','forger'=>$id] + $pay));
    }
    if ($buys && random_int(0, 6)) return $any($buys);
    if (!$r['replenished'] && $p['privileges'] && $loose && !random_int(0, 2)) return ['action'=>'privilege','index'=>$any($loose)];
    $gold = array_search('gold', $r['board'], true);
    if ($gold !== false && count($p['reserved']) < duelHands($p) && !random_int(0, 3)) return ['action'=>'reserve','index'=>$gold,'card'=>$any($jewels)];
    if (!$r['replenished'] && $r['bag'] && (count($loose) < 6 || !$loose)) return ['action'=>'replenish'];
    if ($loose) {
        $i = $any($loose);
        foreach ([1, 5, 6, 4] as $step) {
            $line = [$i, $i + $step, $i + 2 * $step];
            if (max($line) < 25 && abs($line[2] % 5 - $i % 5) === ($step === 5 ? 0 : 2) && !array_diff($line, $loose)) return ['action'=>'take','indices'=>$line];
        }
        return ['action'=>'take','indices'=>[$i]];
    }
    if ($buys) return $buys[0];
    return ['action'=>'stuck'];
}
$finished = 0;
$hired = $tricks = [];
for ($game = 0; $game < 250; $game++) {
    $r = table();
    for ($step = 0; $step < 1500 && $r['phase'] !== 'over'; $step++) {
        $choice = forgerMoves($r);
        if ($choice['action'] === 'stuck') break;
        if ($choice['action'] === 'trick') $tricks[$choice['forger']] = true;
        move($r, $choice['action'], array_diff_key($choice, ['action'=>0]));
        $tokens = [...array_filter($r['board']), ...$r['bag']];
        foreach ($r['players'] as $i => $p) {
            foreach ($p['tokens'] as $c => $n) { verify($n >= 0); array_push($tokens, ...array_fill(0, $n, $c)); }
            verify(count($p['reserved']) <= duelHands($p) && ($r['turn'] === $i || duelLoad($p) <= 10));
            $courted = count($p['royals']) - $p['bribes'];
            verify($courted >= 0 && $courted <= 2);
            foreach ($p['forgers'] as $id) $hired[$id] = true;
        }
        $counts = array_count_values($tokens);
        verify(count($tokens) === 29 && $counts['glass'] === 4 && $counts['gold'] === 3 && $counts['pearl'] === 2);
        verify(array_sum(array_column($r['players'], 'privileges')) <= 3);
        $court = [...$r['royals'], ...$r['royalDeck'], ...$r['players'][0]['royals'], ...$r['players'][1]['royals']];
        $guild = array_filter([...$r['forgers'], ...$r['forgerDeck'], ...$r['players'][0]['forgers'], ...$r['players'][1]['forgers']], 'is_int');
        verify(count($court) === 12 && count(array_unique($court)) === 12 && count($guild) === 17 && count(array_unique($guild)) === 17);
    }
    if ($r['phase'] === 'over') {
        $finished++;
        $p = $r['players'][$r['winners'][0]];
        verify($p['score'] >= 20 || $p['crowns'] >= forgerGoal($p, 'crowns', $catalog) || max($p['prestige']) >= forgerGoal($p, 'color', $catalog));
    }
}
verify($finished > 200 && count($hired) === 17 && count($tricks) === 4);
echo "Counterfeiter rules passed. $finished of 250 random games finished and every counterfeiter was used.\n";
