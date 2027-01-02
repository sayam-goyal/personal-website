<?php
declare(strict_types=1);

// Pack-only cards use the printed power and shared tabletop controls for effects
// that require judgment. These controls are never available in a base game.
function packTrigger(string $s,string $event,int $id,string $food): bool {
    return match($event){
        'play'=>str_contains($s,'plays a bird') && match(true){
            str_contains($s,'cost of 3')=>bird($id)['count']===3,
            str_contains($s,'[star]')=>bird($id)['nest']==='wild',
            str_contains($s,'white')=>bird($id)['color']==='white',
            str_contains($s,'brown')=>bird($id)['color']!=='brown',
            default=>true
        },
        'egg'=>str_contains($s,'“lay eggs”'),'food'=>str_contains($s,'“gain food”'),
        'draw'=>str_contains($s,'“draw cards”'),'bonus'=>str_contains($s,'draws a bonus'),
        'gain'=>str_contains($s,"gains [$food]"),'reset'=>str_contains($s,'resets'),
        'tuck'=>str_contains($s,'tucks a'),'cache'=>str_contains($s,'caches a'),
        'upgrade'=>str_contains($s,'upgrade an action'),default=>false
    };
}
function setupHummers(array &$r): void {
    $r['hummingDeck']=json_decode(file_get_contents(__DIR__.'/hummingbirds.json'),true);
    shuffle($r['hummingDeck']);
    foreach($r['players'] as &$p){
        $p['tracks']=array_fill_keys(['bee','brilliant','emerald','mango','topaz'],0);
        $p['spaces']=0;
        $p['hummers']=[];
    }
}
function packPower(array &$r,int $i,int $b): void {
    $s=bird($b)['power'];
    $p=&$r['players'][$i];
    if(expansionEffect($r,$i,$b)) return;
    if(preg_match('/^Draw (\d) new bonus cards and keep 1\.$/',$s,$m)){
        pushTask($r,'bonus',$i,$b,bonuses($r,(int)$m[1]));
    } elseif(preg_match('/^For each bird (?:in your \[(forest|grassland|wetland)\]|on your player mat with a \[(\w+)\] nest), draw 1 new bonus card[.;] [Kk]eep 1/',$s,$m)){
        $n=isset($m[2])?count(array_filter(array_keys($p['mat']),fn($id)=>nest($id,$m[2]))):count($p['rows'][array_search($m[1],ROWS)]);
        pushTask($r,'bonus',$i,$b,bonuses($r,$n));
    } elseif(preg_match('/^Lay 1 \[egg\] on each of your birds with a \[(\w+)\] nest, including this one/',$s,$m)){
        foreach($p['mat'] as $id=>$x) if(nest($id,$m[1])&&$x['eggs']<bird($id)['limit']) $p['mat'][$id]['eggs']++;
    } elseif(str_starts_with($s,'If you used all 4 types of actions this round, play another bird.')){
        if(min($p['actions'])) pushTask($r,'extra',$i,$b);
    } elseif(str_starts_with($s,'Discard all remaining face-up [card] and refill the tray. If you do, draw 1 of the new face-up')){
        array_push($r['discard'],...$r['tray']);$r['tray']=[];refill($r);
        pushTask($r,'draw',$i,$b,'tray');
    } elseif(str_starts_with($s,'Choose a food type. All players gain 1 of that food')){
        pushTask($r,'share',$i,$b);
    } elseif(preg_match('/^When another player gains \[(\w+)\], gain 1 \[\1\] from the supply/',$s,$m)){
        if(isset($p['food'][$m[1]])) $p['food'][$m[1]]++;
    } else pushTask($r,'assist',$i,$b,$i);
}
function packChoices(array $r,string $op,int $i,int $b,$a): array {
    $p=$r['players'][$i];
    $o=[];
    if($op==='assist'){
        $o=['skip'=>'Finish power','draw'=>'Draw a bird','feed'=>'Take a die','egg'=>'Lay an egg','supply'=>'Gain food',
            'cache'=>'Cache food','tuckHand'=>'Tuck from hand','tuckDeck'=>'Tuck from deck','discard'=>'Discard a card',
            'spend'=>'Spend food','removeEgg'=>'Spend an egg','bonusCard'=>'Draw a bonus','loseBonus'=>'Discard a bonus',
            'extra'=>'Play another bird','reset'=>'Reset feeder','roll'=>'Roll a die','tray'=>'Refresh tray'];
        if($a===$i) $o['invite']='Another player acts';
        if(isset($p['tracks'])) $o['hummer']='Hummingbirds';
        return $o;
    }
    switch($op){
    case 'tuckMany':$o=cardNames($p['hand']);break;
    case 'tuckFood':
        $only=[93=>'invertebrate',152=>'seed'][$b]??null;
        foreach($p['food'] as $f=>$n) if($n && (!$only||$only===$f)) $o[$f]="Spend [$f]";
        break;
    case 'emptyRow':
        foreach($p['rows'] as $j=>$row) if($row && !array_sum(array_map(fn($id)=>$p['mat'][$id]['eggs'],$row))) $o[$j]=ucfirst(ROWS[$j]);
        break;
    case 'countPlayer':
        foreach($r['players'] as $j=>$other) if($b!==101 || $i!==$j) $o[$j]=$other['name'];
        break;
    case 'steal':
        foreach($r['players'] as $j=>$other) if($i!==$j) foreach($other['food'] as $f=>$n) if($n&&(!$a||$f===$a)) $o[$j.'-'.$f]=$other['name'].' · '.$f;
        break;
    case 'benefit':$o=['egg'=>'Lay an egg','draw'=>'Draw a bird'];if($b===123) $o['feed']='Take a die';break;
    case 'habitatDraw':$o=cardNames(array_filter($r['tray'],fn($id)=>in_array($a,bird($id)['rows'])));break;
    case 'invite': foreach($r['players'] as $j=>$other) if($j!==$i) $o[$j]=$other['name'];break;
    case 'hummer':
        if($r['hummingDeck'] && count($p['hummers'])<3) $o['attract']='Attract a hummingbird';
        foreach($p['hummers'] as $k=>$h) $o[$k]='Return '.$h['Common name'];
        foreach($p['tracks'] as $k=>$v) {
            if($v<10) $o['+'.$k]="[$k] $v → ".($v+1);
            if($v) $o['-'.$k]="[$k] $v → ".($v-1);
        }
        $o['space']='Count a hummingbird space';
        break;
    case 'share':case 'cache':case 'spend':
        foreach(foods($r) as $f) if($op!=='spend'||$p['food'][$f]) $o[$f]="[$f] ".ucfirst($f);
        break;
    case 'tuckHand':$o=cardNames($p['hand']);break;
    case 'target':$o=cardNames(array_keys($p['mat']));break;
    case 'removeEgg':foreach($p['mat'] as $id=>$v) if($v['eggs']) $o[$id]=bird($id)['name'];break;
    case 'loseBonus':foreach($p['bonus'] as $id) $o[$id]=catalog()['bonus'][$id]['name'];break;
    }
    return $o+['skip'=>'Cancel'];
}
function resolvePack(array &$r,int $i,string $op,int $b,$a,string $v): void {
    $p=&$r['players'][$i];
    $id=(int)$v;
    if($op==='assist'){
        pushTask($r,'assist',$i,$b,$a);
        recordMove($r,$p['name'].' · '.bird($b)['name'].' · '.packChoices($r,$op,$i,$b,$a)[$v]);
        switch($v){
        case 'tuckDeck': pushTask($r,'target',$i,$b,'deck');break;
        case 'bonusCard':array_push($p['bonus'],...bonuses($r,1));break;
        case 'reset':$r['dice']=roll($r);break;
        case 'roll':recordMove($r,'Rolled '.roll($r,1)[0]);break;
        case 'tray':array_push($r['discard'],...$r['tray']);$r['tray']=[];refill($r);break;
        default:pushTask($r,$v,$i,$b);
        }
        return;
    }
    switch($op){
    case 'habitatDraw':removeOne($r['tray'],$id);$p['hand'][]=$id;break;
    case 'benefit':pushTask($r,$v,$i,$b);break;
    case 'steal':
        [$j,$f]=explode('-',$v);
        $r['players'][$j]['food'][$f]--;
        pushTask($r,'feed',(int)$j,$b);
        if($b===38) $p['food'][$f]++;
        else stash($r,$i,$b,$f);
        break;
    case 'emptyRow':
        foreach(array_unique($p['rows'][$id]) as $x) if(bird($x)['limit']) $p['mat'][$x]['eggs']++;
        break;
    case 'countPlayer':
        $other=$r['players'][$id];
        if($b===101){
            for($k=0;$k<$other['actions'][1];$k++) pushTask($r,'egg',$i,$b,['only'=>$b]);
        }else foreach(array_keys($other['mat']) as $x) if(bird($x)['pred']) stash($r,$i,$b,'rodent');
        break;
    case 'tuckFood':
        payFood($p,$v,rowOf($p,$b));
        if($a>1) pushTask($r,'tuckFood',$i,$b,$a-1);
        if(draw($r)) tuck($r,$i,$b);
        break;
    case 'tuckMany':
        removeOne($p['hand'],$id);
        pushTask($r,'draw',$i,$b);
        if($a>1) pushTask($r,'tuckMany',$i,$b,$a-1);
        tuck($r,$i,$b);
        break;
    case 'invite':pushTask($r,'assist',$id,$b,$i);break;
    case 'hummer':
        if($v==='attract') $p['hummers'][]=array_pop($r['hummingDeck']);
        elseif($v==='space') $p['spaces']++;
        elseif(is_numeric($v)) array_unshift($r['hummingDeck'],array_splice($p['hummers'],$id,1)[0]);
        else $p['tracks'][substr($v,1)]+=$v[0]==='+'?1:-1;
        break;
    case 'share':foreach($r['players'] as &$other) $other['food'][$v]++;break;
    case 'spend':payFood($p,$v,isset($p['mat'][$b])?rowOf($p,$b):0);break;
    case 'removeEgg':payEgg($p,$id);break;
    case 'loseBonus':removeOne($p['bonus'],$id);$r['bonusDiscard'][]=$id;break;
    case 'cache':case 'tuckHand':pushTask($r,'target',$i,$b,$op==='cache'?$v:$id);break;
    case 'target':
        if(is_int($a)){ removeOne($p['hand'],$a);tuck($r,$i,$id); }
        elseif($a==='deck'){ if(draw($r)) tuck($r,$i,$id); }
        else stash($r,$i,$id,$a);
        break;
    }
}

function expansionEffect(array &$r,int $i,int $b): bool {
    $p=&$r['players'][$i];
    $row=rowOf($p,$b);
    switch($b){
    case 77:case 122:case 142:case 165:
        if(count($p['rows'][$row])<5) $p['rows'][$row][]=$b;
        break;
    case 33:pushTask($r,'allFood',$i,$b,['invertebrate']);break;
    case 38:case 84:case 112:case 163:case 197:
        pushTask($r,'steal',$i,$b,[84=>'fish',112=>'seed',163=>'rodent',197=>'invertebrate'][$b]??null);
        break;
    case 55:case 118:case 137:case 145:case 120:
        $r['dice']=roll($r);
        pushTask($r,$b===120?'allFood':'feed',$i,$b,[55=>['seed','fruit'],118=>['invertebrate'],120=>['invertebrate'],145=>['seed']][$b]??null);
        pink($r,'reset');
        break;
    case 85:case 230:
        pushTask($r,'habitatDraw',$i,$b,$b===85?1:2);break;
    case 76:case 115:stash($r,$i,$b,'seed');break;
    case 107:case 177:
        $dice=roll($r,5-count($r['dice']));
        $hits=count(array_keys($dice,$b===107?'rodent':'fish'));
        recordMove($r,bird($b)['name'].' · '.($dice?implode(', ',$dice):'No dice to roll'));
        if($hits){
            if($b===107) pushTask($r,'egg',$i,$b,['only'=>$b]);
            else for($k=0;$k<$hits;$k++) stash($r,$i,$b,'fish');
            pink($r,'predator');
        }
        break;
    case 204:
        $col=array_search($b,$p['rows'][$row]);
        foreach(array_unique(array_column($p['rows'],$col)) as $id) if($p['mat'][$id]['eggs']<bird($id)['limit']) $p['mat'][$id]['eggs']++;
        break;
    case 217:
        foreach(array_reverse(array_slice(order($r,$i),1)) as $j) pushTask($r,'gift',$j,$b,'card');
        pushTask($r,'draw',$i,$b);pushTask($r,'draw',$i,$b);break;
    case 233:
        if($p['food']['seed']){
            payFood($p,'seed',$row);
            for($j=0;$j<2;$j++) pushTask($r,'egg',$i,$b,['only'=>$b]);
        }
        break;
    case 96:case 123:case 162:case 224:
        array_push($p['bonus'],...bonuses($r,1));
        if($b===96) pushTask($r,'feed',$i,$b);
        else pushTask($r,'benefit',$i,$b);
        pink($r,'bonus');
        break;
    case 81:
        pushTask($r,'egg',$i,$b,['except'=>$b,'nests'=>['bowl','ground']]);break;
    case 109:case 117:pushTask($r,'feed',$i,$b,$b===109?['invertebrate','fruit']:['seed']);break;
    case 119:if(draw($r)) tuck($r,$i,$b);break;
    case 222:pushTask($r,'tuck',$i,$b);break;
    case 29:case 160:pushTask($r,'emptyRow',$i,$b);break;
    case 64:case 144:case 101:pushTask($r,'countPlayer',$i,$b);break;
    case 82:
        foreach(array_keys($p['mat']) as $id) if($id!==$b && nest($id,'cavity')) pushTask($r,'egg',$i,$b,['only'=>$b]);
        break;
    case 92:case 93:case 108:case 152:
        pushTask($r,'tuckFood',$i,$b,5);break;
    case 214:pushTask($r,'tuckMany',$i,$b,3);break;
    default:return false;
    }
    return true;
}

