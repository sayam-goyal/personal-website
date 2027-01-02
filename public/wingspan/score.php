<?php
declare(strict_types=1);

function nest(int $id,string $type): bool {
    return in_array(bird($id)['nest'],[$type,'wild'],true);
}
function goalCount(array $p,int $g): int {
    $eggs=$sizes=[0,0,0];
    $sum=0;
    $nest=[2007=>'bowl',2009=>'cavity',2017=>'ground',2018=>'platform',2010=>'bowl',2011=>'cavity',2014=>'ground',2015=>'platform'];
    foreach($p['rows'] as $j=>$ids) foreach(array_unique($ids) as $id) {
        $b=bird($id);
        $m=$p['mat'][$id];
        $e=$m['eggs'];
        $w=str_starts_with($b['power'],'This bird counts double')?2:1;
        $eggs[$j]+=$e;
        $sizes[$j]+=$w;
        $sum+=(in_array($g,[2010,2011,2014,2015,2022,2030,2031,2032,2050])?1:$w)*match($g) {
            2004=>$e===0,2005=>$b['points']>4,2006=>$m['tuck']>0,
            2007,2009,2017,2018=>nest($id,$nest[$g]) && $e>0,
            2010,2011,2014,2015=>nest($id,$nest[$g])?$e:0,
            2020=>$b['color']==='brown',2022=>$b['count'],2025=>!$b['color']||$b['color']==='white',
            2027=>$b['beak']==='L',2028=>$b['beak']==='R',2029=>$b['points']<=3,
            2030=>count(array_intersect($b['cost'],['fruit','seed'])),
            2031=>count(array_intersect($b['cost'],['invertebrate'])),
            2032=>count(array_intersect($b['cost'],['rodent','fish'])),
            2046=>$b['points']%2===0,2047=>$b['points']%2===1,2050=>$b['limit'],
            default=>0
        };
    }
    return match($g) {
        2000,2001,2002=>$sizes[$g-2000],2003=>max($sizes),2008=>count($p['hand']),
        2012=>$eggs[0],2013=>$eggs[1],2016=>$eggs[2],2019=>array_sum($p['food']),
        2021=>min(array_map('count',$p['rows'])),2023=>min($eggs),2024=>array_sum($sizes),
        2026=>$p['actions'][3],2048=>count(array_unique(array_map(fn($id)=>bird($id)['points'],array_keys($p['mat'])))),
        default=>$sum
    };
}
function ranked(array $values,array $prizes): array {
    return array_map(function($v)use($values,$prizes){
        if(!$v) return 0;
        $rank=count(array_filter($values,fn($n)=>$n>$v));
        $ties=count(array_keys($values,$v));
        return intdiv(array_sum(array_slice($prizes,$rank,$ties)),$ties);
    },$values);
}
function scoreRound(array &$r): void {
    $round=$r['round'];
    $g=$r['tiles'][$round-1];
    foreach($r['players'] as &$p) if($r['nectar']) $p['food']['nectar']=0;
    unset($p);
    $counts=array_map(fn($p)=>goalCount($p,$g),$r['players']);
    $points=$r['options']['blue']?array_map(fn($v)=>min(5,$g===2050?intdiv($v,5):$v),$counts)
        :ranked($counts,[3+$round,$round,$round-1]);
    $log=[];
    foreach($r['players'] as $i=>&$p) {
        $p['goals'][]=$points[$i];
        $log[]=$p['name'].' +'.$points[$i];
    }
    recordMove($r,"Round $round · ".implode(' · ',$log));
}
function sequenceScore(array $ids,string $field): int {
    $best=0;
    foreach([1,-1] as $sign) foreach($ids as $start=>$id){
        $last=null;
        for($i=$start;$i<count($ids);$i++){
            $v=bird($ids[$i])[$field];
            if(is_numeric($v)){
                if($last!==null && $sign*$v<$last) break;
                $last=$sign*$v;
            }
            $best=max($best,$i-$start+1);
        }
    }
    return [0,0,0,3,5,8][$best];
}
function bonusScore(array $p,int $id): int {
    $ids=array_keys($p['mat']);
    $rows=array_map(fn($row)=>array_values(array_unique($row)),$p['rows']);
    $n=count(array_filter($ids,fn($b)=>in_array($id,bird($b)['match'],true)));
    $colors=fn($arr)=>count(array_unique(array_map(fn($b)=>bird($b)['color']??'white',$arr)));
    $nests=fn($arr)=>array_count_values(array_filter(array_map(fn($b)=>bird($b)['nest'],$arr),fn($x)=>$x!=='none'));
    switch($id){
    case 1002:case 1037:
        $score=0;
        for($j=0;$j<5;$j++){
            $col=array_column($p['rows'],$j);
            if($id===1002) $score+=($colors($col)===3?3:0);
            else {
                $types=$nests($col);
                $same=($types['wild']??0)+max([0,...array_values(array_diff_key($types,['wild'=>1]))]);
                $score+=[0,0,1,3][$same];
            }
        }
        return $score;
    case 1006:case 1021:
        $n=count(array_filter($p['mat'],fn($m)=>$m['eggs']>=($id===1006?4:1)));break;
    case 1008:$n=count(array_filter($p['mat'],fn($m)=>$m['tuck']>0));break;
    case 1010:return 2*min(array_map('count',$rows));
    case 1012:return 2*max(array_map($colors,$rows));
    case 1027:$n=count($p['hand']);break;
    case 1034:case 1035:case 1038:case 1042:case 1044:case 1048:
        return sequenceScore($rows[array_search($id,[1034,1035,1038,1042,1044,1048])%3],$id<1040?'span':'points');
    case 1036:
        $types=$nests($ids);
        foreach([2=>8,1=>3] as $k=>$pts){
            $need=0;
            foreach(['bowl','platform','cavity','ground'] as $t) $need+=max(0,$k-($types[$t]??0));
            if($need<=($types['wild']??0)) return $pts;
        }
        return 0;
    case 1039:$n=count(array_filter($ids,fn($b)=>bird($b)['limit']>0 && bird($b)['limit']<=$p['mat'][$b]['eggs']));break;
    case 1041:case 1043:case 1047:
        $types=$nests($rows[array_search($id,[1041,1043,1047])]);
        return [0,0,3,3,5,8][count($types)+max(0,($types['wild']??0)-1)];
    case 1045:$n=count(array_intersect(array_merge(...array_values(array_column($p['mat'],'cache'))),['fish','rodent']));break;
    case 1049:$n=array_sum($p['food']);break;
    }
    if($id>=1052){
        $h=$p['tracks'];
        if($id===1054) return [6,6,6,3][max($h)-min($h)]??0;
        if($id===1056) return $p['spaces'];
        if($id===1057) return 2*count(array_filter($h,fn($x)=>$x>=4));
        $n=array_values($h)[array_search($id,[1052,1053,1055,1058,1059])];
        return $n>=10?6:($n>=6?4:($n>=3?3:0));
    }
    $vp=catalog()['bonus'][$id]['vp'];
    if(preg_match('/^(\d+)\[point\]/',$vp,$m)) return $n*(int)$m[1];
    preg_match_all('/(\d+)[^:]+: (\d+)\[point\]/',$vp,$tiers,PREG_SET_ORDER);
    $points=0;
    foreach($tiers as $t) if($n>=(int)$t[1]) $points=(int)$t[2];
    return $points;
}
function finalScore(array &$r): void {
    $r['phase']='over';
    $best=[-1,0];
    if($r['nectar']) foreach([0,1,2] as $row) $awards[]=ranked(array_column(array_column($r['players'],'spent'),$row),[5,2]);
    foreach($r['players'] as $i=>&$p){
        $m=$p['mat'];
        $s=['Birds'=>array_sum(array_map(fn($id)=>bird($id)['points'],array_keys($m))),
            'Bonuses'=>array_sum(array_map(fn($id)=>bonusScore($p,$id),$p['bonus'])),
            'Goals'=>array_sum($p['goals']),'Eggs'=>array_sum(array_column($m,'eggs')),
            'Cached food'=>array_sum(array_map('count',array_column($m,'cache'))),
            'Tucked cards'=>array_sum(array_column($m,'tuck'))];
        if($r['nectar']) $s['Nectar']=array_sum(array_column($awards,$i));
        if(isset($p['tracks'])) $s['Hummingbirds']=array_sum($p['tracks']);
        $p['score']=$s+['Total'=>array_sum($s)];
        $result=[array_sum($s),array_sum($p['food'])];
        if($result>$best) { $best=$result; $r['winners']=[]; }
        if($result===$best) $r['winners'][]=$i;
    }
}
