<?php
declare(strict_types=1);
ini_set('display_errors', '0');
header('Content-Type: application/json');
header('Cache-Control: private, no-store');
header('X-Content-Type-Options: nosniff');
require_once __DIR__.'/game.php';

const LIFETIME = 2 * 86400;

function updateTable(array &$room, int $me, array $input, string $key): int {
    $action = $input['action'];
    if ($action === 'join' && $me < 0) {
        checkMove($room['phase'] === 'lobby', 'This game has already started.');
        checkMove(count($room['players']) < 5, 'All five seats are taken.');
        $new = player(is_string($input['name'] ?? null) ? $input['name'] : '', $key);
        foreach ($room['players'] as $other) {
            checkMove(strcasecmp($new['name'], $other['name']) !== 0, 'That name is taken. Try another.');
        }
        $room['players'][] = $new;
        return count($room['players']) - 1;
    }
    checkMove($me >= 0, 'Join the table first.');
    if ($action === 'join') return $me;
    // Starting selections cannot change another player's deal. Allow simultaneous confirmations.
    if ($action === 'keep' && $room['phase'] === 'setup') {
        play($room, $me, $input);
        return $me;
    }
    checkMove($room['version'] === ($input['version'] ?? null), 'The table changed. Check the latest turn.');
    if ($action === 'rematch') {
        checkMove($me === 0 && $room['phase'] === 'over');
        $players = array_map(fn($p) => player($p['name'], $p['key']), $room['players']);
        $room = ['id' => $room['id'], 'version' => $room['version'], 'phase' => 'lobby', 'players' => $players, 'options' => $room['options']];
    } elseif ($action === 'settings') {
        checkMove($me === 0 && $room['phase'] === 'lobby');
        $room['options'] = settings($input);
    } elseif ($action === 'remove') {
        $index = $input['index'] ?? null;
        checkMove($me === 0 && $room['phase'] === 'lobby' && is_int($index) && $index > 0 && isset($room['players'][$index]));
        array_splice($room['players'], $index, 1);
    } else {
        if ($action === 'start') {
            checkMove($me === 0 && $room['phase'] === 'lobby');
            deal($room);
        } else {
            checkMove($room['phase'] !== 'lobby');
            play($room, $me, $input);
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
    $dir = dirname(__DIR__, 2).'/.wingspan-rooms';
    if (!is_dir($dir) && !@mkdir($dir, 0700) && !is_dir($dir)) throw new RuntimeException();
    $path = "$dir/$id.json";
    $poll = $input['action'] === 'poll';
    // Stable locks allow atomic replacement of JSON files without locking a stale inode.
    $lock = fopen("$dir/lock-$id[0]", 'c');
    if (!$lock || !flock($lock, $poll ? LOCK_SH : LOCK_EX)) throw new RuntimeException();
    try {
        if ($create) {
            $active = 0;
            foreach (glob("$dir/$id[0]*.json") ?: [] as $old) {
                if (filemtime($old) < time() - LIFETIME) unlink($old);
                else $active++;
            }
            checkMove($active < 128, 'Too many tables. Try again later.');
            checkMove(!file_exists($path) && is_string($input['name'] ?? null));
            $room = ['id' => $id, 'version' => 0, 'phase' => 'lobby', 'players' => [player($input['name'], $key)], 'options' => settings($input)];
            $me = 0;
        } else {
            if (!is_file($path) || filemtime($path) < time() - LIFETIME) return ['expired' => true];
            $room = json_decode(file_get_contents($path), true, 32, JSON_THROW_ON_ERROR);
            $seat = array_search($key, array_column($room['players'], 'key'), true);
            $me = $seat === false ? -1 : $seat;
            if ($poll) {
                if ($me < 0) return ['join' => true, 'open' => $room['phase'] === 'lobby' && count($room['players']) < 5];
                if ($room['version'] === ($input['version'] ?? null)) return ['unchanged' => true];
                return viewFor($room, $me);
            }
            $me = updateTable($room, $me, $input, $key);
        }
        $room['version']++;
        $json = json_encode($room, JSON_THROW_ON_ERROR);
        if (file_put_contents("$path.tmp", $json) !== strlen($json) || !rename("$path.tmp", $path)) {
            throw new RuntimeException();
        }
        return viewFor($room, $me);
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
    error_log('Wingspan: '.$e->getMessage());
    http_response_code(500);
    echo json_encode(['error' => 'The table is temporarily unavailable. Try again shortly.']);
}
