<?php
// Run after npm run build with php tests/splendor-marvel.php.
declare(strict_types=1);
require __DIR__.'/../dist/splendor/game.php';
$catalog = json_decode(file_get_contents(__DIR__.'/../dist/splendor/catalog.json'), true, 512, JSON_THROW_ON_ERROR)['variants']['marvel'];

function verify(bool $condition): void {
    if (!$condition) throw new RuntimeException('Failed at line '.debug_backtrace()[0]['line']);
}

function table(int $n = 2): array {
    global $catalog;
    $r = ['id'=>'test', 'version'=>0, 'variant'=>'marvel'];
    for ($i=0; $i<$n; $i++) $r['players'][] = player("Player $i", "key$i");
    deal($r, 0, $catalog);
    return $r;
}

function buy(array &$r, int $id): void {
    global $catalog;
    $r['market'][$catalog['cards'][$id]['tier'] - 1][0] = $id;
    play($r, $r['turn'], ['action'=>'buy', 'card'=>$id], $catalog);
}

foreach ([2,3,4] as $n) {
    $r = table($n);
    verify(count($r['nobles']) === $n);
    verify(count(array_unique(array_map(fn($i) => $i % 4, $r['nobles']))) === $n);
    verify(array_map('count', $r['decks']) === [36,26,16]);
}
verify(count(array_filter($catalog['cards'], fn($c) => $c['time'])) === 20);

// First free tier III recruit requires returning an extra token. Time itself is locked.
$r = table();
$r['nobles'] = [];
$r['players'][0]['bonuses'] = array_fill_keys(GEMS, 7);
$r['players'][0]['tokens']['ruby'] = 10;
$r['players'][0]['avengers'] = 2;
buy($r,70);
verify($r['phase']==='return' && $r['players'][0]['time'] && $r['players'][0]['assemble']);
verify($r['players'][0]['score'] === 7 && $r['log'][0]['time'] && $r['log'][0]['assemble']);
try {
    play($r, 0, ['action'=>'return','pieces'=>['time']], $catalog);
    throw new RuntimeException('Time was returned');
} catch (DomainException $e) {}
play($r, 0, ['action'=>'return','pieces'=>['ruby']], $catalog);
$r['players'][1]['bonuses'] = array_fill_keys(GEMS, 7);
$r['players'][1]['avengers'] = 1;
buy($r,74);
verify(!$r['players'][1]['assemble'] && $r['players'][1]['avengers'] === 3);

// An equal tag count preserves ownership. Surpassing it can cancel the final round.
$r['players'][0]['score'] = 12;
buy($r,71);
verify($r['phase']==='play' && $r['final'] && !isset($r['log'][3]['time']));
buy($r,72);
verify(!$r['final'] && $r['round'] === 3 && $r['players'][0]['score'] === 13);
verify($r['players'][1]['assemble'] && $r['players'][1]['score'] === 10);

// More points alone cannot win. Among qualifying players the tile breaks ties.
foreach ([false,true] as $qualifies) {
    $r = table();
    $r['nobles'] = [];
    foreach ([0,1] as $i) {
        $r['players'][$i]['bonuses'] = array_fill_keys(GEMS, 7);
        $r['players'][$i]['score'] = 16;
    }
    $r['players'][0]['time'] = true;
    $r['players'][1]['time'] = $qualifies;
    $r['players'][1]['assemble'] = true;
    $r['players'][1]['cards'] = [5,6];
    if (!$qualifies) $r['players'][1]['score'] = 25;
    buy($r,0);
    buy($r,1);
    verify($r['phase']==='over' && $r['winners'] === [$qualifies ? 1 : 0]);
}
echo "Marvel rules passed.\n";
