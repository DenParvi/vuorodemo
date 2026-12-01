<?php
declare(strict_types=1);

/* Liiketoimintalogiikka: sama kuin selaimen js/logic.js. */

const DAY_START = 6;
const DAY_END = 16;
const CAPACITY = 4;           // 8 työntekijää / 2
const WORKERS_PER_ORDER = 2;

// Kestot tunteina: [alle 50 m², 50–100 m², yli 100 m²]
const TYPES = [
    'yllapito' => [2, 3, 4],
    'perus'    => [3, 4, 5],
    'suur'     => [4, 6, 8],
    'ikkuna'   => [2, 2, 3],
    'muutto'   => [4, 6, 8],
];
const DIRT = ['vahan', 'normaali', 'paljon'];

function size_tier(int $m2): int
{
    if ($m2 < 50) return 0;
    if ($m2 <= 100) return 1;
    return 2;
}

function duration_for(string $type, int $m2): int
{
    if (!isset(TYPES[$type]) || $m2 <= 0) return 0;
    return TYPES[$type][size_tier($m2)];
}

function overlaps(array $o, int $h1, int $h2): bool
{
    return $o['start'] < $h2 && $o['start'] + $o['duration'] > $h1;
}

/** Vapaat paikat (parit) koko välille, kun $dayOrders on saman päivän työt. */
function free_slots(array $dayOrders, int $start, int $dur): int
{
    if ($start < DAY_START || $start + $dur > DAY_END) return 0;
    $min = CAPACITY;
    for ($h = $start; $h < $start + $dur; $h++) {
        $used = 0;
        foreach ($dayOrders as $o) {
            if (overlaps($o, $h, $h + 1)) $used++;
        }
        $min = min($min, CAPACITY - $used);
    }
    return max(0, $min);
}

function worker_busy(array $dayOrders, string $wid, int $start, int $dur, ?int $ignoreId = null): bool
{
    foreach ($dayOrders as $o) {
        if ($ignoreId !== null && (int)$o['id'] === $ignoreId) continue;
        if (in_array($wid, $o['workers'], true) && overlaps($o, $start, $start + $dur)) return true;
    }
    return false;
}

/** Onko hetki (päivä + tunti) jo mennyt Suomen aikaa. */
function has_started(string $date, float $hour): bool
{
    $today = date('Y-m-d');
    if ($date < $today) return true;
    if ($date > $today) return false;
    $now = (int)date('G') + (int)date('i') / 60;
    return $hour <= $now;
}

function valid_date(string $s): bool
{
    $d = DateTime::createFromFormat('Y-m-d', $s);
    return $d !== false && $d->format('Y-m-d') === $s;
}
