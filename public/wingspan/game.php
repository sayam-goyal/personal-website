<?php
declare(strict_types=1);

const FOOD = ['invertebrate','seed','fish','fruit','rodent'];
const ROWS = ['forest','grassland','wetland'];
const ACTIONS = ['gain food','lay eggs','draw cards','play a bird'];
const PACKS = ['european','oceania','asia','americas','promoUS','promoCA','promoUK','promoEurope','promoAsia','promoNZ'];
const TILES = [
    'core'=>[[2000,2012],[2001,2013],[2002,2016],[2007,2010],[2009,2011],[2017,2014],[2018,2015],[2023,2024]],
    'european'=>[[2003,2021],[2004,2005],[2006,2022],[2008,2019],[2020,2025]],
    'oceania'=>[[2026,2029],[2027,2028],[2030,2031],[2032,2033]],
    'americas'=>[[2046,2047],[2048,2050]]
];
require_once __DIR__.'/score.php';
require_once __DIR__.'/powers.php';

function catalog(): array {
    static $catalog;
    return $catalog ??= json_decode(file_get_contents(__DIR__.'/catalog.json'),true,512,JSON_THROW_ON_ERROR);
}
function bird(int $id): array { return catalog()['birds'][$id]; }
function checkMove(bool $ok, string $why='That choice is unavailable.'): void {
    if (!$ok) throw new DomainException($why);
}
function settings(array $input): array {
    $packs=$input['packs']??[];
    checkMove(is_array($packs) && count($packs)<=count(PACKS));
    foreach ($packs as $pack) checkMove(in_array($pack,PACKS,true));
    return ['packs'=>array_values(array_unique($packs)),'blue'=>($input['blue']??false)===true];
}
function player(string $name, string $key): array {
    $name=trim($name);
    checkMove(preg_match('/^[^\p{C}]{1,20}$/uD',$name)===1,'Enter a name of 1–20 characters.');
    return compact('name','key')+['cubes'=>8,'ready'=>false,'rows'=>[[],[],[]],'mat'=>[],'used'=>[],
        'goals'=>[],'actions'=>[0,0,0,0],'spent'=>[0,0,0],'hand'=>[],'bonus'=>[],'food'=>[]];
}
function recordMove(array &$r,string $text): void {
    array_unshift($r['log'],$text);
    $r['log']=array_slice($r['log'],0,60);
}
function removeOne(array &$list,$value): void {
    $i=array_search($value,$list,true);
    checkMove($i!==false);
    array_splice($list,$i,1);
}
function order(array $r,int $start): array {
    $n=count($r['players']);
    return array_map(fn($x)=>$x%$n, range($start,$start+$n-1));
}
function foods(array $r): array { return $r['nectar'] ? [...FOOD,'nectar'] : FOOD; }
function roll(array $r,int $n=5): array {
    $faces=$r['nectar']?['invertebrate/nectar','seed/nectar','fish','fruit','rodent','invertebrate/seed']:[...FOOD,'invertebrate/seed'];
    $dice=[];
    while($n-->0) $dice[]=$faces[random_int(0,5)];
    return $dice;
}
function draw(array &$r): ?int {
    if (!$r['deck']) {
        $r['deck']=$r['discard'];
        $r['discard']=[];
        shuffle($r['deck']);
    }
    return array_pop($r['deck']);
}
function bonuses(array &$r,int $n): array {
    $out=array_splice($r['bonusDeck'],0,$n);
    if(count($out)<$n && $r['bonusDiscard']){
        $r['bonusDeck']=$r['bonusDiscard'];
        $r['bonusDiscard']=[];
        shuffle($r['bonusDeck']);
        array_push($out,...array_splice($r['bonusDeck'],0,$n-count($out)));
    }
    return $out;
}
function refill(array &$r): void {
    while (count($r['tray'])<3 && ($id=draw($r))) $r['tray'][]=$id;
}
function deal(array &$r): void {
    $n=count($r['players']);
    checkMove($n>=2 && $n<=5,'Invite at least one other player.');
    $packs=['core',...$r['options']['packs']];
    $r['nectar']=in_array('oceania',$packs)||in_array('americas',$packs);
    $r['phase']='setup';
    $r['first']=$r['turn']=random_int(0,$n-1);
    $r+=['round'=>1,'log'=>[],'q'=>[],'tray'=>[],'discard'=>[],'tiles'=>[],'pool'=>[],'deferred'=>[],'bonusDiscard'=>[]];
    foreach(['birds'=>'deck','bonus'=>'bonusDeck'] as $type=>$deck) {
        $r[$deck]=array_keys(array_filter(catalog()[$type],fn($c)=>in_array($c['set'],$packs)));
        shuffle($r[$deck]);
    }
    $tiles=[];
    foreach($packs as $set) array_push($tiles,...(TILES[$set]??[]));
    shuffle($tiles);
    foreach(array_slice($tiles,0,4) as $pair) $r['tiles'][]=$pair[random_int(0,1)];
    $r['dice']=roll($r);
    refill($r);
    foreach($r['players'] as &$p) {
        $p['hand']=array_splice($r['deck'],0,5);
        $p['bonus']=array_splice($r['bonusDeck'],0,2);
        $p['food']=array_fill_keys(foods($r),1);
    }
    if(in_array('americas',$packs)) setupHummers($r);
}
function selectStart(array &$r,int $i,array $a): void {
    $p=&$r['players'][$i];
    $keep=$a['keep']??null;
    $food=$a['food']??null;
    checkMove(!$p['ready'] && is_array($keep) && is_array($food) && count($keep)+count($food)===5
        && in_array($a['bonus']??null,$p['bonus'],true),'Choose five birds and food combined, plus one bonus.');
    $hand=$p['hand'];
    foreach($keep as $id) removeOne($hand,$id);
    array_push($r['discard'],...$hand);
    $left=FOOD;
    foreach($food as $f) removeOne($left,$f);
    foreach($left as $f) $p['food'][$f]=0;
    $p['hand']=array_values($keep);
    $r['bonusDiscard'][]=current(array_diff($p['bonus'],[$a['bonus']]));
    $p['bonus']=[$a['bonus']];
    $p['ready']=true;
    if (!in_array(false,array_column($r['players'],'ready'),true)) {
        $r['phase']='play';
        nextTurn($r);
    }
}
function viewFor(array $r,int $me): array {
    $r['me']=$me;
    if($r['phase']==='play'){
        [$op,$seat,$source,$arg]=$r['q'][0];
        $r['actor']=$seat;
        $r['task']=[$op,$source,$op==='bonus'?null:$arg];
        if($me!==$seat && $op==='target') $r['task'][2]=null;
        if($me===$seat) {
            $r['choices']=choices($r);
            $r['remaining']=0;
            foreach($r['q'] as $task){
                if(array_slice($task,0,3)!==[$op,$seat,$source]) break;
                $r['remaining']++;
            }
        }
    }
    foreach($r['players'] as $j=>&$p) {
        unset($p['key']);
        $p['cards']=count($p['hand']);
        if ($j!==$me && $r['phase']!=='over') {
            unset($p['hand'],$p['bonus']);
            if($r['phase']==='setup') unset($p['food']);
        } elseif($r['phase']!=='lobby') {
            $p['bonusScores']=[];
            foreach($p['bonus'] as $b) $p['bonusScores'][$b]=bonusScore($p,$b);
        }
        if($r['phase']==='play') $p['progress']=goalCount($p,$r['tiles'][$r['round']-1]);
    }
    if(isset($r['deck'])) $r['left']=count($r['deck']);
    if($r['phase']==='setup') unset($r['discard']);
    unset($r['deck'],$r['bonusDeck'],$r['bonusDiscard'],$r['q'],$r['deferred'],$r['pool'],$r['hummingDeck']);
    return $r;
}
function nextTurn(array &$r): void {
    $i=$r['turn'];
    $r['players'][$i]['used']=[];
    $r['rodent']=false;
    $r['action']=null;
    $r['roundEnd']=false;
    $r['q']=[['action',$i,0,null],['end',$i,0,null]];
    if($i===$r['first']) recordMove($r,'Round '.$r['round'].' begins with '.$r['players'][$i]['name'].'.');
}
// Each pending decision belongs to a seat. Effects interrupt the queue, then return to it.
function pushTask(array &$r,string $op,int $i,int $b=0,$arg=null): void {
    array_unshift($r['q'],[$op,$i,$b,$arg]);
}
function payFood(array &$p,string $f,int $row): void {
    checkMove(($p['food'][$f]??0)>0,'You need more food.');
    $p['food'][$f]--;
    if($f==='nectar') $p['spent'][$row]++;
}
function payEgg(array &$p,int $id): void {
    checkMove(($p['mat'][$id]['eggs']??0)>0,'Choose a bird with an egg.');
    $p['mat'][$id]['eggs']--;
}
function placeBird(array &$r,int $i,array $a,?int $only): void {
    $p=&$r['players'][$i];
    $id=$a['bird']??null;
    $row=$a['row']??null;
    checkMove(in_array($id,$p['hand'],true));
    $b=bird($id);
    checkMove(in_array($row,$b['rows'],true) && ($only===null || $only===$row));
    $n=count($p['rows'][$row]);
    $eggs=$a['eggs']??[];
    $paid=$a['paid']??[];
    $tuck=0;
    $replace=$a['replace']??null;
    if($replace!==null) {
        checkMove(str_starts_with($b['power'],'Instead of paying any costs') && in_array($replace,$p['rows'][$row],true));
        $tuck=$p['mat'][$replace]['tuck']+1;
        unset($p['mat'][$replace]);
        foreach($p['rows'][$row] as $j=>$slot) if($slot===$replace) $p['rows'][$row][$j]=$id;
    } else {
        checkMove($n<5 && is_array($eggs) && count($eggs)===[0,1,1,2,2][$n] && is_array($paid) && count($paid)===$b['count']);
        foreach($eggs as $egg) payEgg($p,$egg);
        foreach(array_values($paid) as $k=>$tokens) {
            $allowed=$b['or']?$b['cost']:[$b['cost'][$k]];
            checkMove(is_array($tokens) && array_is_list($tokens) && (count($tokens)===1 || count($tokens)===2));
            if(is_int($tokens[0])) {
                checkMove(count($tokens)===1 && $tokens[0]!==$id && in_array('rodent',$allowed) && str_starts_with($b['power'],'For each [rodent] in this bird'));
                removeOne($p['hand'],$tokens[0]);
                $tuck++;
                continue;
            }
            checkMove(count($tokens)===2 || in_array('wild',$allowed) || in_array($tokens[0],$allowed,true) || $tokens[0]==='nectar','Match the food cost or use two food for one.');
            foreach($tokens as $f) payFood($p,$f,$row);
        }
        $p['rows'][$row][]=$id;
    }
    removeOne($p['hand'],$id);
    $p['mat'][$id]=['eggs'=>0,'cache'=>[],'tuck'=>$tuck];
    recordMove($r,$p['name'].' played '.$b['name'].' in the '.ROWS[$row].'.');
    if($b['color']==='white' && !str_starts_with($b['power'],'Instead of paying') && !str_starts_with($b['power'],'For each [rodent] in this bird')) pushTask($r,'power',$i,$id);
    pink($r,'play',$id,$row);
}
function rowOf(array $p,int $b): int {
    foreach($p['rows'] as $row=>$ids) if(in_array($b,$ids,true)) return $row;
    throw new DomainException('Bird is not on the mat.');
}
function activateRow(array &$r,int $i,int $row): void {
    $p=$r['players'][$i];
    $n=count($p['rows'][$row]);
    recordMove($r,$p['name'].' chose to '.ACTIONS[$row].'.');
    foreach($p['rows'][$row] as $b) if(bird($b)['color']==='brown') pushTask($r,'power',$i,$b);
    pushTask($r,'react',$i,0,$row);
    if($n%2) pushTask($r,['tradeCard','tradeFood','tradeEgg'][$row],$i);
    for($k=0;$k<1+intdiv($n,2)+($row===1?1:0);$k++) pushTask($r,['feed','egg','draw'][$row],$i);
}
function play(array &$r,int $i,array $a): void {
    if($r['phase']==='setup') {
        checkMove($a['action']==='keep');
        selectStart($r,$i,$a);
        return;
    }
    checkMove($r['phase']==='play' && $r['q'][0][1]===$i,'Wait for your turn.');
    if($a['action']==='release'){
        $id=$a['bird']??null;
        checkMove(in_array($id,[76,115],true) && isset($r['players'][$i]['mat'][$id]));
        removeOne($r['players'][$i]['mat'][$id]['cache'],'seed');
        $r['players'][$i]['food']['seed']++;
        return;
    }
    checkMove($a['action']==='choose');
    $v=$a['value']??null;
    checkMove(is_string($v) && isset(choices($r)[$v]));
    [$op,,$b,$arg]=array_shift($r['q']);
    $p=&$r['players'][$i];
    if($v!=='skip') {
        if(in_array($op,['tradeCard','tradeFood','tradeEgg'])) pink($r,'upgrade');
        switch($op){
        case 'action':
            $p['cubes']--;
            $r['action']=(int)$v;
            $p['actions'][(int)$v]++;
            if($v==='3') placeBird($r,$i,$a,null);
            else activateRow($r,$i,(int)$v);
            break;
        case 'extra': placeBird($r,$i,$a,$arg);break;
        case 'power':
            if(bird($b)['color']==='pink') $p['used'][]=$b;
            recordMove($r,$p['name'].' used '.bird($b)['name'].'.');
            power($r,$i,$b);
            break;
        case 'feed': case 'allFood':
            if($v==='reroll'){
                pushTask($r,$op,$i,$b,$arg);
                $r['dice']=roll($r);
                recordMove($r,$p['name'].' rerolled the birdfeeder.');
                pink($r,'reset');
                break;
            }
            [$idx,$f]=explode(':',$v);
            array_splice($r['dice'],(int)$idx,1);
            if($op==='allFood'){
                foreach($r['dice'] as $k=>$face) if(in_array($f,explode('/',$face))) {
                    $p['food'][$f]++;
                    unset($r['dice'][$k]);
                }
                $r['dice']=array_values($r['dice']);
            }
            $p['food'][$f]++;
            if(!$b && $f==='rodent') $r['rodent']=true;
            recordMove($r,$p['name'].' took ['.$f.'] from the feeder.');
            if(!$r['dice']) { $r['dice']=roll($r); pink($r,'reset'); }
            if($b && bird($b)['type']===2) pushTask($r,'store',$i,$b,$f);
            pink($r,'gain',0,0,$f);
            break;
        case 'egg':
            $p['mat'][(int)$v]['eggs']++;
            recordMove($r,$p['name'].' laid an egg on '.bird((int)$v)['name'].'.');
            if(!empty($arg['second'])) pushTask($r,'egg',$i,$b,['nest'=>$arg['nest'],'except'=>(int)$v]);
            break;
        case 'draw': case 'pool':
            if($op==='draw' && $b && in_array(bird($b)['type'],[31,94]) && !$arg){
                $r['deferred'][]=['discard',$i,$b,null];
                if(($r['q'][0][0]??null)==='draw' && $r['q'][0][2]===$b) $r['q'][0][3]='counted';
            }
            if($v==='deck') $id=draw($r);
            else { $id=(int)$v; removeOne($r['tray'],$id); }
            if($op==='pool') $r['pool'][]=$id;
            else $p['hand'][]=$id;
            recordMove($r,$p['name'].($v==='deck'?' drew from the deck.':' drew '.bird($id)['name'].'.'));
            break;
        case 'tradeCard': case 'discard':
            removeOne($p['hand'],(int)$v);
            $r['discard'][]=(int)$v;
            recordMove($r,$p['name'].' discarded '.bird((int)$v)['name'].'.');
            if($op==='tradeCard') pushTask($r,'feed',$i);
            break;
        case 'tradeFood': payFood($p,$v,1);pushTask($r,'egg',$i);break;
        case 'tradeEgg': payEgg($p,(int)$v);pushTask($r,'draw',$i);break;
        default: resolvePower($r,$i,$op,$b,$arg,$v);
        }
    }
    advance($r);
}
function advance(array &$r): void {
    while($r['phase']==='play'){
        [$op,$i,$b,$arg]=$r['q'][0];
        if(!in_array($op,['react','end','finish','round','score','final','leftover','timed'],true)){
            $opts=choices($r);
            if($opts && array_keys($opts)!==['skip']) return;
            array_shift($r['q']);
            continue;
        }
        array_shift($r['q']);
        switch($op){
        case 'react': pink($r,['food','egg','draw'][$arg]);break;
        case 'leftover': array_push($r['players'][$i]['hand'],...$r['pool']);$r['pool']=[];break;
        case 'end':
            $r['q']=[...$r['deferred'],['finish',$i,0,null]];
            $r['deferred']=[];
            break;
        case 'finish':
            refill($r);
            $r['turn']=($i+1)%count($r['players']);
            if(array_sum(array_column($r['players'],'cubes'))) nextTurn($r);
            else pushTask($r,'round',$r['first']);
            break;
        case 'round': $r['roundEnd']=true;pushTask($r,'score',$i);timedPowers($r,'teal');break;
        case 'timed': timedPowers($r,'yellow');break;
        case 'score':
            scoreRound($r);
            if($r['round']===4) {
                pushTask($r,'final',$i);
                pushTask($r,'timed',$i);
            } else {
                $r['round']++;
                $r['first']=$r['turn']=($i+1)%count($r['players']);
                array_push($r['discard'],...$r['tray']);
                $r['tray']=[];
                refill($r);
                foreach($r['players'] as &$p){
                    $p['cubes']=9-$r['round']+(in_array(2033,array_slice($r['tiles'],0,$r['round']-1),true)?1:0);
                    $p['actions']=[0,0,0,0];
                }
                unset($p);
                nextTurn($r);
            }
            break;
        case 'final': finalScore($r);break;
        }
    }
}
