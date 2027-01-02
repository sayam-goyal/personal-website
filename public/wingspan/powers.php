<?php
declare(strict_types=1);
require_once __DIR__.'/packs.php';

function cardNames(array $ids): array {
    $out=[];
    foreach($ids as $id) $out[$id]=bird($id)['name'];
    return $out;
}
function choices(array $r): array {
    [$op,$i,$b,$a]=$r['q'][0];
    $p=$r['players'][$i];
    $o=[];
    $skip=['skip'=>'Skip'];
    switch($op){
    case 'action':return ACTIONS;
    case 'extra':return ['play'=>'Play another bird']+$skip;
    case 'power':
        if(bird($b)['color']==='pink' && in_array($b,$p['used'])) return [];
        return ['use'=>'Use power']+$skip;
    case 'feed': case 'allFood':
        foreach($r['dice'] as $k=>$die) foreach(explode('/',$die) as $food) {
            if(!$a || in_array($food,$a)) $o["$k:$food"]=($op==='allFood'?'Take all ':'Take ')."[$food]";
        }
        if(count(array_unique($r['dice']))===1) $o['reroll']='Reroll all five';
        return $o+$skip;
    case 'egg':
        foreach($p['mat'] as $id=>$m) {
            if((isset($a['nests']) && !array_filter($a['nests'],fn($x)=>nest($id,$x))) || ($a['except']??0)===$id || (isset($a['only']) && $a['only']!==$id)
                || (isset($a['nest']) && !nest($id,$a['nest'])) || $m['eggs']>=bird($id)['limit']) continue;
            $o[$id]=bird($id)['name'].' · '.$m['eggs'].'/'.bird($id)['limit'];
        }
        return $o+$skip;
    case 'draw':case 'pool':
        if($a!=='tray' && ($r['deck']||$r['discard'])) $o['deck']='Draw from deck';
        if($a!=='deck') $o+=cardNames($r['tray']);
        return $op==='pool'?$o:$o+$skip;
    case 'draft':return cardNames($r['pool']);
    case 'tradeCard':case 'discard':case 'tuck':
        return cardNames($p['hand'])+($op==='discard'?[]:$skip);
    case 'tradeEgg':case 'spendEgg':
        foreach($p['mat'] as $id=>$m) if($m['eggs'] && (!$a || $id!==$b)) $o[$id]=bird($id)['name'].' · '.$m['eggs'].' [egg]';
        return $o+$skip;
    case 'tradeFood':case 'trade':case 'payTuck':
        foreach($p['food'] as $f=>$n) if($n && (!$a || $a===$f)) $o[$f]="Spend [$f]";
        return $o+$skip;
    case 'gift':return ['accept'=>'Take '.($a==='card'?'a card from the deck':"[$a]")]+$skip;
    case 'supply':
        foreach(foods($r) as $f) if(!$a || in_array($f,$a)) $o[$f]="Gain [$f]";
        return $o+$skip;
    case 'store':return ['cache'=>"Cache [$a]",'keep'=>"Keep [$a]"];
    case 'bonus':
        foreach($a as $id) $o[$id]=catalog()['bonus'][$id]['name'];
        return $o;
    case 'move':
        $row=rowOf($p,$b);
        if(end($p['rows'][$row])===$b) foreach(bird($b)['rows'] as $j) if($j!==$row && count($p['rows'][$j])<5) $o[$j]='Move to '.ROWS[$j];
        return $o+$skip;
    case 'repeat':
        foreach($p['rows'][rowOf($p,$b)] as $id){
            $c=bird($id);
            if($id!==$b && $c['color']==='brown' && !in_array($c['type'],[131,148]) && (!$a || $c['pred'])) $o[$id]=$c['name'];
        }
        return $o+$skip;
    case 'first':
        foreach($a as $j) $o[$j]=$r['players'][$j]['name'];
        return $o;
    case 'timing':return cardNames($a)+['skip'=>'Skip remaining powers'];
    default:return packChoices($r,$op,$i,$b,$a);
    }
}
function pink(array &$r,string $event,int $played=0,int $row=0,string $food=''): void {
    if(!empty($r['roundEnd'])) return;
    $turn=$r['turn'];
    foreach(array_reverse(array_slice(order($r,$turn),1)) as $i){
        $p=$r['players'][$i];
        foreach(array_keys($p['mat']) as $id){
            $c=bird($id);
            if($c['color']!=='pink' || in_array($id,$p['used'])) continue;
            $yes=match($c['type']){
                3,25,52=>$event==='egg',32=>$event==='predator',
                27,104,150=>$event==='play' && [104,150,27][$row]===$c['type'],
                164=>$event==='food' && $r['rodent'],
                default=>packTrigger($c['power'],$event,$played,$food)
            };
            if(!$yes) continue;
            if(str_contains($c['power'],'end of their turn')) $r['deferred'][]=['power',$i,$id,null];
            else pushTask($r,'power',$i,$id);
        }
    }
}
function timedPowers(array &$r,string $color): void {
    foreach(array_reverse(order($r,$r['first'])) as $i){
        $ids=array_values(array_filter(array_keys($r['players'][$i]['mat']),fn($id)=>bird($id)['color']===$color && !str_starts_with(bird($id)['power'],'This bird counts double')));
        if($ids) pushTask($r,'timing',$i,0,$ids);
    }
}
function stash(array &$r,int $i,int $id,string $food): void {
    $r['players'][$i]['mat'][$id]['cache'][]=$food;
    recordMove($r,bird($id)['name']." cached [$food].");
    if($i===$r['turn']) pink($r,'cache',$id);
}
function tuck(array &$r,int $i,int $id): void {
    $r['players'][$i]['mat'][$id]['tuck']++;
    recordMove($r,bird($id)['name'].' tucked a card.');
    if($i===$r['turn']) pink($r,'tuck',$id);
}
function power(array &$r,int $i,int $b): void {
    $p=&$r['players'][$i];
    $c=bird($b);
    $t=$c['type'];
    $order=order($r,$i);
    switch($t){
    case 2:case 133:case 155:case 209:
        pushTask($r,'feed',$i,$b,[2=>['seed'],133=>['invertebrate'],155=>['invertebrate','fruit'],209=>['seed','fruit']][$t]);break;
    case 3:case 25:case 52:
        pushTask($r,'egg',$i,$b,['nest'=>[3=>'ground',25=>'cavity',52=>'bowl'][$t],'except'=>$t===52?0:$b]);break;
    case 4:case 146:
        $sizes=array_map(fn($x)=>count($x['rows'][$t===4?2:0]),$r['players']);
        $fewest=array_keys($sizes,min($sizes));
        if($t===146 && count($fewest)>1) pushTask($r,'first',$i,$b,$fewest);
        else foreach(array_reverse($order) as $j) if(in_array($j,$fewest)) pushTask($r,$t===4?'draw':'feed',$j,$b);
        break;
    case 5:case 50:case 67:case 97:case 150:case 193:case 238:case 249: pushTask($r,'tuck',$i,$b);break;
    case 6:case 71:case 127: pushTask($r,'spendEgg',$i,$b,$t!==127);break;
    case 7:case 53:case 27:case 44:case 104:case 175:case 228:
        $f=[7=>'seed',53=>'fish',27=>'fish',44=>'invertebrate',104=>'invertebrate',175=>'fruit',228=>'seed'][$t];
        $p['food'][$f]+=in_array($t,[7,53])?3:1;
        if($i===$r['turn']) pink($r,'gain',0,0,$f);
        break;
    case 8:case 14:
        $f=$t===8?'rodent':'fish';
        $dice=roll($r,5-count($r['dice']));
        $success=in_array($f,$dice);
        recordMove($r,$c['name'].' · '.($dice?implode(', ',$dice):'No dice outside the feeder').($success?' · cached ['.$f.']':'.'));
        if($success){stash($r,$i,$b,$f);pink($r,'predator');}
        break;
    case 9:
        pushTask($r,'leftover',$i);
        foreach(array_reverse($order) as $j) pushTask($r,'draft',$j,$b);
        for($k=0;$k<=count($order);$k++) pushTask($r,'pool',$i,$b);
        break;
    case 10:case 32: pushTask($r,'feed',$i,$b);break;
    case 12:case 34: pushTask($r,'payTuck',$i,$b,$t===12?'fish':'seed');break;
    case 15: pushTask($r,'first',$i,$b,$order);break;
    case 16:case 47:case 154:case 218:
        $type=[16=>'cavity',47=>'ground',154=>'platform',218=>'bowl'][$t];
        foreach($p['mat'] as $id=>$m) if(nest($id,$type) && $m['eggs']<bird($id)['limit']) $p['mat'][$id]['eggs']++;
        break;
    case 17: pushTask($r,'bonus',$i,$b,bonuses($r,2));break;
    case 19:case 59:pushTask($r,'egg',$i,$b,$t===59?['only'=>$b]:null);break;
    case 20:case 176: pushTask($r,'allFood',$i,$b,[$t===20?'fish':'invertebrate']);break;
    case 21:case 105:case 182:case 194:
        $f=[21=>'fruit',105=>'invertebrate',182=>'fish',194=>'seed'][$t];
        foreach(array_reverse($order) as $j) pushTask($r,'gift',$j,$b,$f);
        break;
    case 24:case 129:case 140:
        if(!($id=draw($r))) break;
        $prey=bird($id);
        $success=!is_numeric($prey['span'])||$prey['span']<[24=>75,129=>100,140=>50][$t];
        recordMove($r,$c['name'].($success?' tucked ':' discarded ').$prey['name'].' · '.$prey['span'].' cm.');
        if($success){tuck($r,$i,$b);pink($r,'predator');}
        else $r['discard'][]=$id;
        break;
    case 28:pushTask($r,'move',$i,$b);break;
    case 31:case 39:case 94:case 166:
        if($t===39 || $t===94) pushTask($r,'draw',$i,$b);
        pushTask($r,'draw',$i,$b);break;
    case 49: array_push($p['hand'],...$r['tray']);$r['tray']=[];break;
    case 61:foreach(array_reverse($order) as $j) pushTask($r,'gift',$j,$b,'card');break;
    case 62:case 164:stash($r,$i,$b,$t===62?'seed':'rodent');break;
    case 100:case 102:case 132:case 153:pushTask($r,'extra',$i,$b,[100=>0,102=>1,132=>2][$t]??rowOf($p,$b));break;
    case 131:case 148:pushTask($r,'repeat',$i,$b,$t===148);break;
    case 141:pushTask($r,'trade',$i,$b);break;
    case 159:case 188:case 240:
        foreach(array_reverse($order) as $j) pushTask($r,'egg',$j,$b,['nest'=>[159=>'bowl',188=>'cavity',240=>'ground'][$t],'second'=>$j===$i]);
        break;
    default:packPower($r,$i,$b);
    }
}
function resolvePower(array &$r,int $i,string $op,int $b,$a,string $v): void {
    $p=&$r['players'][$i];
    $id=(int)$v;
    $t=$b?bird($b)['type']:0;
    switch($op){
    case 'timing':
        removeOne($a,$id);
        if($a) pushTask($r,'timing',$i,0,$a);
        power($r,$i,$id);break;
    case 'draft': removeOne($r['pool'],$id);$p['hand'][]=$id;break;
    case 'first': foreach(array_reverse(order($r,$id)) as $j) if(in_array($j,$a)) pushTask($r,'feed',$j,$b);break;
    case 'tuck':
        removeOne($p['hand'],$id);
        if($t===5||$b===222) pushTask($r,'draw',$i,$b);
        if($t===50 || $t===249) pushTask($r,'egg',$i,$b,$t===50?['only'=>$b]:null);
        if($t===193) pushTask($r,'supply',$i,$b,['invertebrate','seed']);
        if(in_array($t,[67,97,238])) {
            $f=[67=>'fruit',97=>'seed',238=>'invertebrate'][$t];
            $p['food'][$f]++;
            pink($r,'gain',0,0,$f);
        }
        tuck($r,$i,$b);
        break;
    case 'payTuck':
        payFood($p,$v,rowOf($p,$b));
        for($k=0;$k<2;$k++) if(draw($r)) tuck($r,$i,$b);
        break;
    case 'spendEgg':
        payEgg($p,$id);
        for($k=0;$k<($t===6?1:2);$k++) pushTask($r,$t===127?'draw':'supply',$i,$b);
        break;
    case 'store':
        if($v==='cache') { $p['food'][$a]--;stash($r,$i,$b,$a); }
        break;
    case 'supply':$p['food'][$v]++;if($i===$r['turn']) pink($r,'gain',0,0,$v);break;
    case 'trade':payFood($p,$v,rowOf($p,$b));pushTask($r,'supply',$i,$b,array_diff(foods($r),[$v]));break;
    case 'gift':
        if($a==='card'){ if($new=draw($r)) $p['hand'][]=$new; }
        else { $p['food'][$a]++; if($i===$r['turn']) pink($r,'gain',0,0,$a); }
        break;
    case 'bonus':
        $p['bonus'][]=$id;
        array_push($r['bonusDiscard'],...array_values(array_diff($a,[$id])));
        pink($r,'bonus');break;
    case 'move':
        $from=rowOf($p,$b);
        removeOne($p['rows'][$from],$b);
        $p['rows'][$id][]=$b;
        break;
    case 'repeat':power($r,$i,$id);break;
    default:resolvePack($r,$i,$op,$b,$a,$v);
    }
}
