<?php
declare(strict_types=1);

function db(): PDO
{
    static $pdo;
    if ($pdo instanceof PDO) {
        return $pdo;
    }
    $c = config();
    $dsn = sprintf('mysql:host=%s;dbname=%s;charset=utf8mb4', $c['db_host'], $c['db_name']);
    $pdo = new PDO($dsn, $c['db_user'], $c['db_pass'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    return $pdo;
}

/** Saman päivän työt muodossa [id, start, duration, workers[]]. */
function day_orders(string $date, bool $lock = false): array
{
    $sql = 'SELECT id, start_hour, duration FROM orders WHERE work_date = ?' . ($lock ? ' FOR UPDATE' : '');
    $st = db()->prepare($sql);
    $st->execute([$date]);
    $rows = $st->fetchAll();
    if (!$rows) return [];

    $ids = array_column($rows, 'id');
    $in = implode(',', array_fill(0, count($ids), '?'));
    $st = db()->prepare("SELECT order_id, worker_id FROM order_workers WHERE order_id IN ($in)");
    $st->execute($ids);
    $map = [];
    foreach ($st->fetchAll() as $r) $map[$r['order_id']][] = $r['worker_id'];

    return array_map(fn($r) => [
        'id' => (int)$r['id'],
        'start' => (int)$r['start_hour'],
        'duration' => (int)$r['duration'],
        'workers' => $map[$r['id']] ?? [],
    ], $rows);
}

/** Työt rajapinnan muodossa (sama rakenne kuin selaimessa). */
function fetch_orders(string $from, string $to, ?int $onlyId = null): array
{
    $sql = 'SELECT * FROM orders WHERE ' . ($onlyId !== null ? 'id = ?' : 'work_date BETWEEN ? AND ?') .
        ' ORDER BY work_date, start_hour, id';
    $st = db()->prepare($sql);
    $st->execute($onlyId !== null ? [$onlyId] : [$from, $to]);
    $rows = $st->fetchAll();
    if (!$rows) return [];

    $ids = array_column($rows, 'id');
    $in = implode(',', array_fill(0, count($ids), '?'));
    $st = db()->prepare("SELECT order_id, worker_id FROM order_workers WHERE order_id IN ($in) ORDER BY assigned_at, worker_id");
    $st->execute($ids);
    $map = [];
    foreach ($st->fetchAll() as $r) $map[$r['order_id']][] = $r['worker_id'];

    return array_map(fn($r) => [
        'id' => (string)$r['id'],
        'date' => $r['work_date'],
        'start' => (int)$r['start_hour'],
        'duration' => (int)$r['duration'],
        'type' => $r['type'],
        'area' => (int)$r['area'],
        'dirt' => $r['dirt'],
        'address' => $r['address'],
        'district' => $r['district'],
        'customer' => $r['customer'],
        'phone' => $r['phone'],
        'comment' => $r['comment'],
        'workers' => $map[$r['id']] ?? [],
        'done' => (bool)$r['done'],
    ], $rows);
}
