<?php
declare(strict_types=1);

/* Taulut luodaan automaattisesti ensimmäisellä kutsulla, ja demodata
   luodaan uudelleen, jos se on yli viikon vanhaa (päivämäärät pysyvät ajantasaisina). */

const SEED_MAX_AGE_DAYS = 7;

function ensure_installed(): void
{
    $pdo = db();
    try {
        $seeded = $pdo->query("SELECT v FROM meta WHERE k = 'seeded_on'")->fetchColumn();
    } catch (PDOException $e) {
        create_schema($pdo);
        $seeded = false;
    }
    if (!$seeded || (strtotime(date('Y-m-d')) - strtotime((string)$seeded)) > SEED_MAX_AGE_DAYS * 86400) {
        seed_demo($pdo);
    }
}

function create_schema(PDO $pdo): void
{
    $sql = (string)file_get_contents(__DIR__ . '/../../sql/schema.sql');
    $sql = preg_replace('/^\s*--.*$/m', '', $sql);
    foreach (array_filter(array_map('trim', explode(';', $sql))) as $stmt) {
        $pdo->exec($stmt);
    }
}

function seed_demo(PDO $pdo): void
{
    $workers = [
        ['w1', 'Anna', 'Virtanen'], ['w2', 'Mikko', 'Korhonen'], ['w3', 'Liisa', 'Mäkinen'],
        ['w4', 'Juha', 'Nieminen'], ['w5', 'Sari', 'Heikkinen'], ['w6', 'Timo', 'Koskinen'],
        ['w7', 'Laura', 'Järvinen'], ['w8', 'Pekka', 'Lehtonen'],
    ];
    $admin = ['a1', 'Kaisa', 'Salminen'];

    $places = [
        ['Fleminginkatu', 'Kallio'], ['Runeberginkatu', 'Töölö'], ['Mäkelänkatu', 'Vallila'],
        ['Laajalahdentie', 'Munkkiniemi'], ['Hiihtäjäntie', 'Herttoniemi'], ['Tapiolantie', 'Tapiola'],
        ['Asematie', 'Tikkurila'], ['Kalevankatu', 'Kamppi'], ['Ratapihantie', 'Pasila'],
        ['Kauppakartanonkatu', 'Itäkeskus'], ['Leppävaarankatu', 'Leppävaara'], ['Malminkaari', 'Malmi'],
    ];
    $customers = ['Helena Laine', 'Jari Kallio', 'Marja Hämäläinen', 'Ville Rantanen', 'Tiina Leppänen',
        'Antti Saarinen', 'Kirsi Ojala', 'Markku Lindqvist', 'Eeva Peltonen', 'Jukka Turunen',
        'Riikka Aalto', 'Sami Hirvonen', 'Noora Salo', 'Olli Väisänen'];
    $comments = ['Kissa kotona, ei saa päästää ulos.', 'Avain noudetaan toimistolta.',
        'Uunin puhdistus myös, kiitos.', 'Parkkipaikka pihalla.', 'Allergia: ei hajusteita.',
        'Hissi on remontissa, 4. kerros.'];

    mt_srand(20261129);
    $pick = fn(array $a) => $a[mt_rand(0, count($a) - 1)];
    $rnd = fn() => mt_rand() / mt_getrandmax();

    $pdo->beginTransaction();
    try {
        $pdo->exec('DELETE FROM order_workers');
        $pdo->exec('DELETE FROM orders');
        $pdo->exec('DELETE FROM workers');

        $insW = $pdo->prepare('INSERT INTO workers (id, first_name, last_name, login, password_hash, role) VALUES (?,?,?,?,?,?)');
        foreach (array_merge($workers, [$admin]) as $w) {
            $login = strtr(mb_strtolower($w[1] . $w[2]), ['ä' => 'a', 'ö' => 'o', 'å' => 'a']);
            $insW->execute([$w[0], $w[1], $w[2], $login, password_hash(mb_strtolower($w[1]), PASSWORD_DEFAULT),
                $w[0] === 'a1' ? 'yritys' : 'tyontekija']);
        }

        $insO = $pdo->prepare('INSERT INTO orders (work_date, start_hour, duration, type, area, dirt, address, district, customer, phone, comment, done)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
        $insOW = $pdo->prepare('INSERT INTO order_workers (order_id, worker_id) VALUES (?,?)');

        $byDate = [];
        $workerIds = array_column($workers, 0);
        $today = new DateTimeImmutable('today');

        for ($off = -35; $off <= 35; $off++) {
            $d = $today->modify(($off >= 0 ? '+' : '') . $off . ' days');
            if ((int)$d->format('w') === 0) continue; // sunnuntai vapaa
            $date = $d->format('Y-m-d');
            $byDate[$date] = [];
            $count = (int)$d->format('w') === 6 ? 1 + mt_rand(0, 1) : 2 + mt_rand(0, 3);

            for ($i = 0; $i < $count; $i++) {
                $type = $pick(array_keys(TYPES));
                $area = $pick([32, 45, 58, 66, 74, 88, 96, 112, 140]);
                $dur = duration_for($type, $area);
                $starts = [];
                for ($h = DAY_START; $h + $dur <= DAY_END; $h++) {
                    if (free_slots($byDate[$date], $h, $dur) > 0) $starts[] = $h;
                }
                if (!$starts) continue;
                $start = $pick($starts);
                $place = $pick($places);

                $want = 2;
                if ($off > 0) {
                    $r = $rnd();
                    if ($off <= 7) { if ($r < 0.05) $want = 0; elseif ($r < 0.14) $want = 1; }
                    else { if ($r < 0.1) $want = 0; elseif ($r < 0.25) $want = 1; }
                }
                $free = array_values(array_filter($workerIds,
                    fn($w) => !worker_busy($byDate[$date], $w, $start, $dur)));
                shuffle($free);
                $assigned = array_slice($free, 0, min($want, count($free)));

                $ended = has_started($date, $start + $dur);
                $done = $ended && count($assigned) === 2 && $rnd() < 0.85;

                $insO->execute([$date, $start, $dur, $type, $area, $pick(['vahan', 'normaali', 'normaali', 'paljon']),
                    $place[0] . ' ' . mt_rand(2, 41) . ' ' . $pick(['A', 'B', 'C']) . ' ' . mt_rand(1, 30),
                    $place[1], $pick($customers), '040 ' . mt_rand(100, 999) . ' ' . mt_rand(1000, 9999),
                    $rnd() < 0.3 ? $pick($comments) : '', $done ? 1 : 0]);
                $id = (int)$pdo->lastInsertId();
                foreach ($assigned as $w) $insOW->execute([$id, $w]);

                $byDate[$date][] = ['id' => $id, 'start' => $start, 'duration' => $dur, 'workers' => $assigned];
            }
        }

        $pdo->prepare("REPLACE INTO meta (k, v) VALUES ('seeded_on', ?)")->execute([date('Y-m-d')]);
        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }
}
