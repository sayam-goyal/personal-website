<?php
declare(strict_types=1);
ini_set('display_errors', '0');
header('Content-Type: application/json');
header('Cache-Control: private, no-store');
header('X-Content-Type-Options: nosniff');
require_once __DIR__.'/game.php';

require_once __DIR__.'/clocks.php';
require_once __DIR__.'/duel.php';
require_once __DIR__.'/expansions.php';
require_once __DIR__.'/wilds.php';
const MODES = ['classic'=>4,'marvel'=>4,'duel'=>2,'sun'=>4,'silk'=>4,'wilds'=>4,'forgers'=>2];

// Only use server-defined handlers. Old tables default to Classic.
function gameHandler(array $room, string $operation): string {
    $handlers = [
        'classic'=>['deal','play','viewFor','finishTimeout'],
        'duel'=>['duelDeal','duelPlay','duelView','duelTimeout'],
        'forgers'=>['duelDeal','duelPlay','duelView','duelTimeout'],
        'sun'=>['expansionDeal','expansionPlay','expansionView','expansionTimeout'],
        'silk'=>['expansionDeal','expansionPlay','expansionView','expansionTimeout'],
        'wilds'=>['wildsDeal','wildsPlay','viewFor','wildsTimeout'],
    ];
    $engine = $handlers[$room['variant'] ?? 'classic'] ?? $handlers['classic'];
    return $engine[['deal'=>0,'play'=>1,'view'=>2,'timeout'=>3][$operation]];
}

function catalogFor(array $room): array {
    $all = json_decode(file_get_contents(__DIR__.'/catalog.json'), true, 512, JSON_THROW_ON_ERROR);
    $variant = $room['variant'] ?? 'classic';
    return $all['variants'][isset(MODULES[$variant]) ? 'expansions' : $variant] ?? $all;
}

const LIFETIME = 2 * 86400;

function updateTable(array &$room, int $me, array $input, string $key): int {
    $action = $input['action'];
    if ($action === 'join' && $me < 0) {
        checkMove($room['phase'] === 'lobby', 'This game has already started.');
        checkMove(count($room['players']) < MODES[$room['variant'] ?? 'classic'], 'All seats are taken.');
        $new = player(is_string($input['name'] ?? null) ? $input['name'] : '', $key);
        foreach ($room['players'] as $other) {
            checkMove(strcasecmp($new['name'], $other['name']) !== 0, 'That name is taken. Try another.');
        }
        $room['players'][] = $new;
        return count($room['players']) - 1;
    }
    checkMove($me >= 0, 'Join the table first.');
    if ($action === 'join') return $me;
    checkMove($room['version'] === ($input['version'] ?? null), 'The table changed. Check the latest turn.');
    if ($action === 'switch') {
        $variant = $input['variant'] ?? null;
        checkMove($me === 0 && $room['phase'] === 'lobby' && is_string($variant) && isset(MODES[$variant]));
        checkMove(count($room['players']) <= MODES[$variant], 'This game has fewer seats than your current table.');
        $room['variant'] = $variant;
        $room['modules'] = moduleList($variant);
    } elseif ($action === 'modules') {
        checkMove($me === 0 && $room['phase'] === 'lobby' && isset(MODULES[$room['variant'] ?? 'classic']));
        $room['modules'] = moduleList($room['variant'], $input['modules'] ?? []);
    } elseif ($action === 'rematch') {
        checkMove($me === 0 && $room['phase'] === 'over');
        $players = array_map(fn($p) => player($p['name'], $p['key']), $room['players']);
        $room = ['id' => $room['id'], 'version' => $room['version'], 'phase' => 'lobby', 'players' => $players,
            'variant' => $room['variant'] ?? 'classic', 'modules' => $room['modules'] ?? []];
    } elseif ($action === 'remove') {
        $index = $input['index'] ?? null;
        checkMove($me === 0 && $room['phase'] === 'lobby' && is_int($index) && $index > 0 && isset($room['players'][$index]));
        array_splice($room['players'], $index, 1);
    } else {
        $catalog = catalogFor($room);
        if ($action === 'start') {
            checkMove($me === 0 && $room['phase'] === 'lobby' && is_int($input['first'] ?? null));
            $variant = $room['variant'] ?? 'classic';
            gameHandler($room,'deal')($room, $input['first'], $catalog);
            $room['variant'] = $variant;
        } else {
            checkMove($room['phase'] !== 'lobby');
            gameHandler($room,'play')($room, $me, $input, $catalog);
        }
    }
    return $me;
}

function tableRequest(): array {
    checkMove($_SERVER['REQUEST_METHOD'] === 'POST' &&
        strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) === 'application/json');
    $input = json_decode(file_get_contents('php://input', false, null, 0, 4097), true, 8);
    checkMove(is_array($input) && is_string($input['action'] ?? null));
    $token = $input['token'] ?? '';
    checkMove(is_string($token) && preg_match('/^[a-f0-9]{48}$/D', $token) === 1);
    $key = hash('sha256', $token);
    $create = $input['action'] === 'create';
    $id = $create ? bin2hex(random_bytes(16)) : ($input['id'] ?? '');
    checkMove(is_string($id) && preg_match('/^[a-f0-9]{32}$/D', $id) === 1, 'Invalid invitation.');

    // On Hostinger this sits beside public_html, outside all public routes.
    $dir = dirname(__DIR__, 2).'/.splendor-rooms';
    if (!is_dir($dir) && !@mkdir($dir, 0700) && !is_dir($dir)) throw new RuntimeException();
    $path = "$dir/$id.json";
    $poll = $input['action'] === 'poll';
    // Stable locks allow atomic replacement of JSON files without locking a stale inode.
    $lock = fopen("$dir/lock-$id[0]", 'c');
    if (!$lock || !flock($lock, LOCK_EX)) throw new RuntimeException();
    try {
        if ($create) {
            $active = 0;
            foreach (glob("$dir/$id[0]*.json") ?: [] as $old) {
                if (filemtime($old) < time() - LIFETIME) unlink($old);
                else $active++;
            }
            checkMove($active < 128, 'Too many tables. Try again later.');
            checkMove(!file_exists($path) && is_string($input['name'] ?? null));
            $variant = $input['variant'] ?? 'classic';
            checkMove(is_string($variant) && isset(MODES[$variant]));
            $room = ['id' => $id, 'version' => 0, 'phase' => 'lobby', 'players' => [player($input['name'], $key)],
                'variant' => $variant, 'modules' => moduleList($variant, $input['modules'] ?? null)];
            $room['clock'] = clockSettings($input);
            $me = 0;
        } else {
            if (!is_file($path) || filemtime($path) < time() - LIFETIME) return ['expired' => true];
            $room = json_decode(file_get_contents($path), true, 32, JSON_THROW_ON_ERROR);
            $seat = array_search($key, array_column($room['players'], 'key'), true);
            $me = $seat === false ? -1 : $seat;
            if ($me >= 0 && expireClock($room, fn() => catalogFor($room), gameHandler($room,'timeout'))) {
                // Commit the timeout instead of applying an action from the previous turn.
            } elseif ($poll) {
                if ($me < 0) return ['join' => true, 'variant' => $room['variant'] ?? 'classic', 'open' => $room['phase'] === 'lobby' && count($room['players']) < MODES[$room['variant'] ?? 'classic']];
                if ($room['version'] === ($input['version'] ?? null)) return ['unchanged' => true];
                return gameHandler($room,'view')($room, $me) + ['serverNow'=>clockNow()];
            } else $me = clockUpdate($room, $me, $input, $key);
        }
        $room['version']++;
        $json = json_encode($room, JSON_THROW_ON_ERROR);
        if (file_put_contents("$path.tmp", $json) !== strlen($json) || !rename("$path.tmp", $path)) {
            throw new RuntimeException();
        }
        return gameHandler($room,'view')($room, $me) + ['serverNow'=>clockNow()];
    } finally {
        fclose($lock);
    }
}

try {
    echo json_encode(tableRequest(), JSON_THROW_ON_ERROR);
} catch (DomainException $e) {
    http_response_code(400);
    echo json_encode(['error' => $e->getMessage()]);
} catch (Throwable $e) {
    error_log('Splendor: '.$e->getMessage());
    http_response_code(500);
    echo json_encode(['error' => 'The table is temporarily unavailable. Try again shortly.']);
}
