<?php
// Run after npm run build with php tests/splendor-duel.php.
declare(strict_types=1);
require __DIR__.'/../dist/splendor/game.php';
require __DIR__.'/../dist/splendor/duel.php';
$catalog = json_decode(file_get_contents(__DIR__.'/../dist/splendor/catalog.json'), true, 512, JSON_THROW_ON_ERROR)['variants']['duel'];

function verify(bool $condition): void {
    if (!$condition) throw new RuntimeException('Failed at line '.debug_backtrace()[0]['line']);
}

function table(): array {
    global $catalog;
    $r = ['id'=>'test', 'version'=>0, 'variant'=>'duel', 'players'=>[player('A','a'), player('B','b')]];
    duelDeal($r, 0, $catalog);
    return $r;
}

function move(array &$r, string $action, array $data = []): void {
    global $catalog;
    duelPlay($r, $r['turn'], ['action'=>$action] + $data, $catalog);
}

function rejects(array $r, string $action, array $data = []): void {
    // Copy through JSON to mirror the API's fresh state for each request.
    $copy = json_decode(json_encode($r), true);
    try { move($copy, $action, $data); }
    catch (DomainException $e) { return; }
    throw new RuntimeException("Accepted invalid $action at line ".debug_backtrace()[0]['line']);
}

$r = table();
verify(array_map('count',$r['market']) === [5,4,3]);
verify(array_map('count',$r['decks']) === [25,20,10]);
verify(array_column($r['players'],'privileges') === [0,1]);
verify(count($r['board']) === 25 && array_count_values($r['board'])['pearl'] === 2);
$gold = array_search('gold',$r['board'],true);
rejects($r,'take',['indices'=>[$gold]]);
move($r,'reserve',['tier'=>3,'index'=>$gold]);
$view = duelView($r,1);
verify($view['bag'] === 0 && $view['players'][0]['reserved'] === [null] && !isset($view['players'][0]['key']));
verify($r['players'][0]['tokens']['gold'] === 1 && $view['decks'][2] === 9);

$r = table();
$r['board'] = array_fill(0,25,'ruby');
$r['board'][8] = null;
foreach ([[],[0,1,2,3],[0,0],[4,5],[1,2,7],[2,8,14],[6,7,9],[0,10],[0,'1']] as $indices) {
    rejects($r,'take',compact('indices'));
}
move($r,'take',['indices'=>[12,0,6]]);
verify($r['players'][1]['privileges'] === 2);
$r['bag'] = ['sapphire'];
move($r,'privilege',['index'=>7]);
move($r,'replenish');
verify($r['board'][12] === 'sapphire' && $r['board'][7] === null && $r['turn'] === 1);
rejects($r,'privilege',['index'=>1]);
rejects($r,'replenish');
$r['board'][1] = $r['board'][2] = 'pearl';
$r['players'][1]['privileges'] = 2;
move($r,'take',['indices'=>[3,1,2]]);
verify(array_column($r['players'],'privileges') === [2,1]);

$r = table();
$r['market'][0][0] = 3;
$r['players'][0]['bonuses']['sapphire'] = 2;
$r['players'][0]['tokens']['emerald'] = 2;
$r['players'][0]['tokens']['gold'] = 1;
rejects($r,'buy',['card'=>3,'pieces'=>['emerald','emerald']]);
move($r,'buy',['card'=>3,'pieces'=>['emerald','emerald','gold']]);
verify($r['turn'] === 0 && $r['round'] === 2 && count($r['bag']) === 3);
$r['market'][0][0] = 2;
$r['players'][0]['bonuses'] = array_fill_keys(GEMS,8);
$r['board'][0] = 'diamond';
$r['board'][1] = 'ruby';
move($r,'buy',['card'=>2]);
verify($r['phase'] === 'match');
rejects($r,'match',['index'=>1]);
move($r,'match',['index'=>0]);
verify($r['turn'] === 1 && $r['players'][0]['tokens']['diamond'] === 1);

$r = table();
$r['market'][2][0] = 64;
$r['players'][0]['bonuses']['onyx'] = 8;
rejects($r,'buy',['card'=>64,'pair'=>'diamond']);
move($r,'buy',['card'=>64,'pair'=>'onyx']);
verify($r['phase'] === 'royal' && $r['players'][0]['bonuses']['onyx'] === 9);
$r['players'][1]['tokens']['pearl'] = 1;
$r['players'][1]['tokens']['gold'] = 1;
$r['players'][0]['tokens']['ruby'] = 10;
move($r,'royal',['royal'=>3]);
verify($r['phase'] === 'steal');
rejects($r,'steal',['color'=>'gold']);
move($r,'steal',['color'=>'pearl']);
verify($r['phase'] === 'return');
rejects($r,'return',['pieces'=>[]]);
duelTimeout($r,$catalog);
verify($r['turn'] === 1 && $r['bag'] === ['ruby'] && $r['players'][0]['score'] === 2);
duelTimeout($r,$catalog);
$r['market'][2][0] = 65;
$r['players'][0]['bonuses']['ruby'] = 8;
$r['players'][0]['prestige']['onyx'] = 7;
move($r,'buy',['card'=>65,'pair'=>'onyx']);
verify($r['winners'] === [0] && $r['phase'] === 'over');

foreach (['score','crowns'] as $metric) {
    $r = table();
    $r['market'][2][0] = 64;
    $r['players'][0]['bonuses']['onyx'] = 8;
    $r['players'][0]['crowns'] = $metric === 'crowns' ? 7 : 5;
    $r['players'][0]['score'] = $metric === 'score' ? 18 : 4;
    $r['players'][0]['royals'] = $metric === 'crowns' ? [1,2] : [2];
    $r['royals'] = [0,3];
    move($r,'buy',['card'=>64,'pair'=>'onyx']);
    if ($metric === 'score') {
        verify($r['phase'] === 'royal');
        duelTimeout($r,$catalog);
    }
    verify($r['winners'] === [0]);
}
echo "Duel rules passed.\n";
