<?php
// Run after npm run build with php tests/splendor.php
declare(strict_types=1);
require __DIR__.'/../dist/splendor/game.php';
$catalog = json_decode(file_get_contents(__DIR__.'/../dist/splendor/catalog.json'), true, 512, JSON_THROW_ON_ERROR);

function verify(bool $condition): void {
    if (!$condition) throw new RuntimeException('Failed at line '.debug_backtrace()[0]['line']);
}

function startGame(int $n = 2, int $first = 0): array {
    global $catalog;
    $r = ['id'=>'test', 'version'=>0];
    for ($i=0; $i<$n; $i++) $r['players'][] = player("Player $i", "key$i");
    deal($r, $first, $catalog);
    return $r;
}

function move(array &$r, string $action, array $data = []): void {
    global $catalog;
    play($r, $r['turn'], ['action'=>$action]+$data, $catalog);
}

function rejects(array $r, string $action, array $data): void {
    try { move($r, $action, $data); }
    catch (DomainException $e) { return; }
    throw new RuntimeException("Accepted invalid $action");
}

foreach ([2=>4,3=>5,4=>7] as $n=>$supply) {
    $r = startGame($n);
    verify(count($r['nobles']) === $n+1 && $r['bank']['gold'] === 5);
    foreach (GEMS as $c) verify($r['bank'][$c] === $supply);
    verify(array_map('count', $r['decks']) === [36,26,16]);
    verify(count(array_unique(array_merge(...array_merge($r['market'],$r['decks'])))) === 90);
}
$r = startGame();
foreach ([[],['ruby'],['ruby','onyx'],['gold','ruby','onyx'],['ruby','ruby','onyx']] as $bad) {
    rejects($r,'take',['pieces'=>$bad]);
}
move($r,'take',['pieces'=>['ruby','ruby']]);
rejects($r,'take',['pieces'=>['ruby','ruby']]);
move($r,'reserve',['tier'=>1]);
$hidden = viewFor($r,0);
verify($hidden['decks'][0]===35 && $hidden['players'][1]['reserved']===[null]);
verify(!isset($hidden['players'][0]['key']) && viewFor($r,1)['players'][1]['reserved'][0]!==null);
rejects($r,'buy',['card'=>$r['players'][1]['reserved'][0]]);
$r['bank'] = array_fill_keys(COLORS,0);
$r['bank']['onyx'] = 1;
$r['bank']['diamond'] = 2;
move($r,'take',['pieces'=>['onyx','diamond']]);
move($r,'take',['pieces'=>['diamond']]);
move($r,'reserve',['card'=>$r['market'][1][1]]);
verify($r['players'][0]['tokens']['gold']===0);

$r = startGame();
$r['players'][0]['tokens']['emerald']=5;
$r['players'][0]['tokens']['ruby']=5;
move($r,'reserve',['tier'=>3]);
verify($r['phase']==='return' && $r['turn']===0);
rejects($r,'return',['pieces'=>[]]);
rejects($r,'return',['pieces'=>['onyx']]);
move($r,'return',['pieces'=>['gold']]);
verify($r['turn']===1 && $r['phase']==='play');

$r = startGame();
$r['players'][0]['tokens']['emerald']=4;
$r['players'][0]['tokens']['ruby']=4;
$r['players'][0]['tokens']['diamond']=2;
$draw = ['tier'=>1];
rejects($r,'reserve',$draw+['returns'=>[]]);
rejects($r,'reserve',$draw+['returns'=>['onyx']]);
rejects($r,'reserve',$draw+['returns'=>['gold','ruby']]);
move($r,'reserve',$draw+['returns'=>['gold']]);
verify($r['turn']===1 && $r['bank']['gold']===5 && $r['players'][0]['tokens']['gold']===0);
verify($r['log'][0]['card']===null && $r['log'][0]['tier']===1);
verify($r['log'][1]['action']==='return' && $r['log'][1]['version']===$r['log'][0]['version']);
$r['players'][1]['tokens']['ruby']=9;
move($r,'take',['pieces'=>['sapphire','diamond','onyx'],'returns'=>['ruby','onyx']]);
verify($r['turn']===0 && array_sum($r['players'][1]['tokens'])===10);
verify($r['log'][2]['actor']===1 && $r['log'][3]['pieces']===['ruby','onyx']);

$r=startGame();
$r['market'][0]=[3,4,5,6];
$r['decks'][0]=range(7,39);
$r['players'][0]['reserved']=[0,1,2];
$r['players'][0]['tokens']=array_fill_keys(COLORS,1);
$r['players'][0]['bonuses']['ruby']=1;
rejects($r,'reserve',['tier'=>2]);
rejects($r,'buy',['card'=>0,'pieces'=>['diamond','sapphire']]);
rejects($r,'buy',['card'=>0,'pieces'=>['diamond','sapphire','onyx']]);
move($r,'buy',['card'=>0,'pieces'=>['gold','emerald','sapphire']]);
verify($r['players'][0]['tokens']['diamond']===1 && $r['players'][0]['bonuses']['onyx']===1);
verify($r['players'][0]['reserved']===[1,2]);

$r=startGame(3,2);
$r['nobles']=[0,1,2];
$r['players'][2]['bonuses']=array_fill_keys(GEMS,4);
$r['players'][2]['score']=12;
move($r,'take',['pieces'=>['diamond','ruby','onyx']]);
verify($r['phase']==='noble' && $r['turn']===2);
rejects($r,'noble',['noble'=>3]);
move($r,'noble',['noble'=>0]);
verify($r['final'] && $r['turn']===0 && $r['players'][2]['score']===15);
$r['players'][0]['score']=15;
$r['players'][0]['cards']=[1];
move($r,'reserve',['tier'=>3]);
verify($r['phase']==='play');
$r['players'][1]['score']=15;
move($r,'reserve',['tier'=>1]);
verify($r['phase']==='over' && $r['winners']===[1,2]);

// Play through real shuffled games. Prioritize the highest affordable card.
foreach ([2,3,4] as $n) {
    $r=startGame($n, $n-1);
    for ($step=0; $step<500 && $r['phase']!=='over'; $step++) {
        $p=$r['players'][$r['turn']];
        if ($r['phase']==='return') {
            $tokens=$p['tokens'];
            $back=[];
            while(array_sum($tokens)>10) {
                arsort($tokens);
                $color=array_key_first($tokens);
                $tokens[$color]--;
                $back[]=$color;
            }
            move($r,'return',['pieces'=>$back]);
        } elseif ($r['phase']==='noble') {
            foreach ($r['nobles'] as $id) {
                if(eligible($p,$catalog['nobles'][$id])) {
                    move($r,'noble',['noble'=>$id]);
                    break;
                }
            }
        } else {
            $best=-1;
            foreach (array_merge(...$r['market']) as $id) {
                if ($id===null) continue;
                $card=$catalog['cards'][$id];
                $pay=[];
                foreach (GEMS as $color) {
                    $need=max(0,$card['cost'][$color]-$p['bonuses'][$color]);
                    for ($i=0;$i<$need;$i++) $pay[]=$i<$p['tokens'][$color]?$color:'gold';
                }
                if (count(array_keys($pay,'gold'))<=$p['tokens']['gold'] && $card['points']>$best) {
                    $buy=['pieces'=>$pay,'card'=>$id];
                    $best=$card['points'];
                }
            }
            if ($best>=0) move($r,'buy',$buy);
            else {
                $available=array_values(array_filter(GEMS,fn($c)=>$r['bank'][$c]>0));
                shuffle($available);
                usort($available,fn($a,$b)=>$p['tokens'][$a]<=>$p['tokens'][$b]);
                if ($available) move($r,'take',['pieces'=>array_slice($available,0,3)]);
                else move($r,'reserve',['tier'=>3]);
            }
        }
        foreach(COLORS as $c) {
            $sum=$r['bank'][$c]+array_sum(array_column(array_column($r['players'],'tokens'),$c));
            verify($sum===($c==='gold'?5:[2=>4,3=>5,4=>7][$n]));
        }
    }
    verify($r['phase']==='over' && $r['players'][$r['winners'][0]]['score']>=15);
    echo "$n players finished in ".$r['round']." rounds.\n";
}
