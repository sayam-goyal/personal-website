<?php
declare(strict_types=1);
require __DIR__.'/../dist/wingspan/game.php';
function ok($test,$msg='unexpected state') {if(!$test) throw new Exception($msg);}
function room($n=2,$packs=[]){
    $r=['phase'=>'lobby','players'=>[],'options'=>settings(compact('packs'))];
    for($i=0;$i<$n;$i++) $r['players'][]=player("Seat $i","key$i");
    deal($r);
    return $r;
}
$r=room();
ok(count($r['deck'])===167 && count($r['bonusDeck'])===22);
ok(count(array_filter(catalog()['birds'],fn($b)=>$b['set']==='core'&&$b['swift']))===10);
ok(ranked([4,4,2,1,0],[5,2,1])===[3,3,1,0,0]);
ok(ranked([1,1,1,1,0],[7,4,3])===[3,3,3,3,0]);
foreach([2,3,4,5] as $n){
    $r=room($n);
    $r['options']['blue']=$n%2===1;
    foreach($r['players'] as $i=>$p){
        $v=viewFor($r,$i);
        ok(!isset($v['players'][($i+1)%$n]['hand']) && !isset($v['deck']) && !isset($v['players'][$i]['key']));
        play($r,$i,['action'=>'keep','food'=>FOOD,'keep'=>[],'bonus'=>$p['bonus'][0]]);
    }
    $turns=0;
    while($r['phase']==='play'){
        $v=viewFor($r,$r['q'][0][1]);
        $k=$v['task'][0];
        if($k==='action') $turns++;
        $value=match($k){'action'=>strval($turns%3),'draw'=>'deck','feed'=>(string)array_key_first($v['choices']),default=>'skip'};
        play($r,$v['actor'],['action'=>'choose','value'=>$value]);
        ok($turns<=26*$n);
    }
    ok($turns===26*$n && count($r['players'][0]['goals'])===4 && $r['winners']);
    echo "$n players · $turns turns OK\n";
}

function placeTest(&$p,$id,$row,$eggs=0){
    $p['rows'][$row][]=$id;
    $p['mat'][$id]=['eggs'=>$eggs,'cache'=>[],'tuck'=>0];
}
function runStep(&$r,$val,$more=[]){
    play($r,$r['q'][0][1],['action'=>'choose','value'=>(string)$val]+$more);
}
function scenario($packs=[]){
    $r=room(2,$packs);
    $r['phase']='play';
    $r['turn']=$r['first']=0;
    nextTurn($r);
    return $r;
}
$r=scenario();
$r['players'][0]['hand']=[166];
runStep($r,3,['row'=>2,'bird'=>166,'paid'=>[['seed']]]);
ok($r['turn']===1 && $r['players'][0]['food']['seed']===0);
runStep($r,1);
ok($r['turn']===0);
runStep($r,1);
runStep($r,166);runStep($r,166);
ok($r['players'][0]['mat'][166]['eggs']===2);
runStep($r,1);
runStep($r,2);
$tray=$r['tray'];
runStep($r,$tray[0]);
ok(count($r['tray'])===2 && $r['q'][0][0]==='tradeEgg');
runStep($r,166);
runStep($r,'deck');
ok($r['q'][0][2]===166);
runStep($r,'use');runStep($r,$tray[2]);
ok(count($r['tray'])===3 && count($r['players'][0]['hand'])===3 && $r['turn']===1);
$r=scenario();
$r['players'][0]['hand']=[20];
$r['dice']=['fish','fish','seed'];
runStep($r,3,['bird'=>20,'row'=>2,'paid'=>[['fish'],['seed','fruit'],['rodent']]]);
runStep($r,'use');
runStep($r,'0:fish');
ok($r['dice']===['seed'] && $r['players'][0]['food']['fish']===2);
$r=scenario();
placeTest($r['players'][1],164,0);
$r['dice']=['rodent'];
runStep($r,0);
ok(isset(choices($r)['reroll']));
runStep($r,'0:rodent');
ok($r['q'][0][1]===1 && $r['q'][0][2]===164 && count($r['dice'])===5);
runStep($r,'use');
ok($r['players'][1]['mat'][164]['cache']===['rodent']);
$r=scenario();
placeTest($r['players'][0],17,2,1);
ok(goalCount($r['players'][0],2007)===1 && goalCount($r['players'][0],2014)===1);
ok(bonusScore($r['players'][0],1010)===0);
$r['players'][0]['bonus']=$r['players'][1]['bonus']=[];
$r['players'][0]['mat']=[];
finalScore($r);
ok($r['winners']===[0,1]);
$r['players'][1]['food']['fish']++;
finalScore($r);ok($r['winners']===[1]);
echo "Payment, feeder, egg, reaction, draw, star nest and tie checks OK\n";

foreach(catalog()['birds'] as $id=>$c){
    if($c['set']!=='core'||!$c['power'])continue;
    ok($c['type']>0,"Missing base power $id");
    $r=scenario();
    $row=$c['rows'][0];
    foreach([0,1] as $i){
        placeTest($r['players'][$i],$i?21:23,$row,1);
        placeTest($r['players'][$i],$i?56:17,$row,1);
    }
    placeTest($r['players'][0],$id,$row);
    $r['dice']=['invertebrate/seed','fish','fruit'];
    $r['q']=[['power',0,$id,null],['end',0,0,null]];
    $steps=0;
    while($r['turn']===0) {
        $op=$r['q'][0][0];
        ok(!in_array($op,['assist','action']),"Unresolved power $id");
        $opts=choices($r);
        runStep($r,$op==='extra'?'skip':array_key_first($opts));
        ok(++$steps<30,"Loop on $id");
    }
}
$r=scenario(PACKS);
ok(count($r['deck'])===694);
foreach(catalog()['bonus'] as $id=>$c)ok(bonusScore($r['players'][0],$id)>=0);
echo "Base power paths, bonus cards and expansion pool OK\n";


$r=scenario();
$r['bonusDeck']=[1000];
$r['bonusDiscard']=[1010,1011];
$set=bonuses($r,2);
ok(count($set)===2 && $set[0]===1000 && count($r['bonusDeck'])===1 && !$r['bonusDiscard']);
$r=scenario(['european']);
placeTest($r['players'][0],77,0);
power($r,0,77);
ok(count($r['players'][0]['rows'][0])===2 && goalCount($r['players'][0],2000)===1);
foreach(catalog()['birds'] as $id=>$c){
    if($c['set']==='core'||!$c['power'])continue;
    $r=scenario(PACKS);
    $row=$c['rows'][0];
    placeTest($r['players'][0],$id,$row);
    $r['q']=[['power',0,$id,null],['end',0,0,null]];
    $steps=0;
    while($r['turn']===0) {
        $op=$r['q'][0][0];
        $opts=choices($r);
        runStep($r,in_array($op,['assist','extra'])?'skip':array_key_first($opts));
        ok(++$steps<30,"Loop on pack bird $id");
    }
}
echo "Bonus reshuffle, sideways birds and all expansion power entry points OK\n";

