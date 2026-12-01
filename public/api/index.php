<?php
declare(strict_types=1);

/* Vuorodemo-rajapinta. Kutsu: api/index.php?action=<toiminto>
   Vastaus: {"data": ...} tai {"error": "..."} (JSON).
   Sama rajapinta käy myöhemmin myös mobiilisovellukselle. */

require __DIR__ . '/lib/bootstrap.php';

try {
    ensure_installed();
    $action = (string)($_GET['action'] ?? '');

    switch ($action) {

        /* ---------- Kirjautuminen ---------- */

        case 'login':
            require_method('POST');
            $b = body();
            $login = mb_strtolower(trim((string)($b['username'] ?? '')));
            $pass = mb_strtolower(trim((string)($b['password'] ?? '')));
            $st = db()->prepare('SELECT * FROM workers WHERE login = ?');
            $st->execute([$login]);
            $w = $st->fetch();
            if (!$w || !password_verify($pass, $w['password_hash'])) {
                throw new ApiError('Väärä käyttäjätunnus tai salasana.', 401);
            }
            session_regenerate_id(true);
            $_SESSION['user'] = [
                'id' => $w['id'],
                'role' => $w['role'],
                'name' => $w['first_name'] . ' ' . $w['last_name'],
                'first' => $w['first_name'],
            ];
            respond($_SESSION['user']);

        case 'logout':
            require_method('POST');
            $_SESSION = [];
            session_destroy();
            respond(true);

        case 'me':
            respond(current_user());

        /* ---------- Tiedot ---------- */

        case 'workers':
            require_login();
            $rows = db()->query("SELECT id, first_name, last_name FROM workers WHERE role = 'tyontekija' ORDER BY id")->fetchAll();
            respond(array_map(fn($r) => ['id' => $r['id'], 'first' => $r['first_name'], 'last' => $r['last_name']], $rows));

        case 'orders':
            require_login();
            respond(fetch_orders(date('Y-m-d', strtotime('-60 days')), date('Y-m-d', strtotime('+90 days'))));

        // Asiakkaalle vain varatut ajat, ei muiden asiakkaiden tietoja
        case 'slots':
            $st = db()->prepare('SELECT work_date, start_hour, duration FROM orders WHERE work_date BETWEEN ? AND ?');
            $st->execute([date('Y-m-d', strtotime('-7 days')), date('Y-m-d', strtotime('+120 days'))]);
            respond(array_map(fn($r) => [
                'date' => $r['work_date'], 'start' => (int)$r['start_hour'], 'duration' => (int)$r['duration'], 'workers' => [],
            ], $st->fetchAll()));

        /* ---------- Asiakas: uusi varaus ---------- */

        case 'createOrder':
            require_method('POST');
            $b = body();
            $type = (string)($b['type'] ?? '');
            $area = (int)($b['area'] ?? 0);
            $dirt = (string)($b['dirt'] ?? 'normaali');
            $date = (string)($b['date'] ?? '');
            $start = (int)($b['start'] ?? 0);
            if (!isset(TYPES[$type]) || $area < 10 || $area > 500) throw new ApiError('Tarkista siivouksen tyyppi ja pinta-ala.');
            if (!in_array($dirt, DIRT, true)) throw new ApiError('Tarkista likaisuus.');
            if (!valid_date($date)) throw new ApiError('Virheellinen päivämäärä.');
            $address = str_field($b, 'address', 150);
            $customer = str_field($b, 'customer', 100);
            $phone = str_field($b, 'phone', 40);
            $comment = str_field($b, 'comment', 500, false);
            $dur = duration_for($type, $area);
            if ($start < DAY_START || $start + $dur > DAY_END) throw new ApiError('Aika ei mahdu työpäivään.');
            if (has_started($date, $start)) throw new ApiError('Valittu aika on jo mennyt.');

            $pdo = db();
            $pdo->beginTransaction();
            // Lukitaan päivän työt, jotta kaksi samanaikaista varausta eivät ylitä kapasiteettia
            if (free_slots(day_orders($date, true), $start, $dur) < 1) {
                $pdo->rollBack();
                throw new ApiError('Valittu aika ehdittiin juuri varata. Valitse toinen aika.', 409);
            }
            $pdo->prepare('INSERT INTO orders (work_date, start_hour, duration, type, area, dirt, address, district, customer, phone, comment)
                VALUES (?,?,?,?,?,?,?,?,?,?,?)')
                ->execute([$date, $start, $dur, $type, $area, $dirt, $address, '', $customer, $phone, $comment]);
            $id = (int)$pdo->lastInsertId();
            $pdo->commit();
            respond(fetch_orders('', '', $id)[0]);

        /* ---------- Työntekijä ---------- */

        case 'take':
            require_method('POST');
            $u = require_role('tyontekija');
            respond(add_worker((int)(body()['id'] ?? 0), $u['id'], false));

        case 'cancel':
            require_method('POST');
            $u = require_role('tyontekija');
            $o = load_order((int)(body()['id'] ?? 0));
            if (has_started($o['date'], $o['start'])) throw new ApiError('Alkanutta työtä ei voi perua.');
            $st = db()->prepare('DELETE FROM order_workers WHERE order_id = ? AND worker_id = ?');
            $st->execute([(int)$o['id'], $u['id']]);
            if ($st->rowCount() === 0) throw new ApiError('Et ole tässä työssä.');
            respond(load_order((int)$o['id']));

        case 'done':
            require_method('POST');
            $u = require_role('tyontekija');
            $o = load_order((int)(body()['id'] ?? 0));
            if (!in_array($u['id'], $o['workers'], true)) throw new ApiError('Et ole tässä työssä.', 403);
            if (!has_started($o['date'], $o['start'])) throw new ApiError('Työ ei ole vielä alkanut.');
            db()->prepare('UPDATE orders SET done = 1 WHERE id = ?')->execute([(int)$o['id']]);
            respond(load_order((int)$o['id']));

        /* ---------- Yritys ---------- */

        case 'assign':
            require_method('POST');
            require_role('yritys');
            $b = body();
            $wid = (string)($b['worker'] ?? '');
            $st = db()->prepare("SELECT 1 FROM workers WHERE id = ? AND role = 'tyontekija'");
            $st->execute([$wid]);
            if (!$st->fetchColumn()) throw new ApiError('Työntekijää ei löytynyt.');
            respond(add_worker((int)($b['id'] ?? 0), $wid, true));

        case 'guest':
            require_method('POST');
            require_role('yritys');
            respond(add_worker((int)(body()['id'] ?? 0), 'vieras-' . bin2hex(random_bytes(4)), true));

        case 'replace':
            require_method('POST');
            require_role('yritys');
            $b = body();
            respond(replace_worker((int)($b['id'] ?? 0), (string)($b['from'] ?? ''), (string)($b['to'] ?? '')));

        /* ---------- Demo ---------- */

        case 'reset':
            require_method('POST');
            seed_demo(db());
            respond(true);

        default:
            throw new ApiError('Tuntematon toiminto.', 404);
    }
} catch (ApiError $e) {
    if (db_in_transaction()) db()->rollBack();
    respond($e->getMessage(), $e->status);
} catch (Throwable $e) {
    if (db_in_transaction()) db()->rollBack();
    error_log('[vuorodemo] ' . $e);
    respond('Palvelinvirhe. Yritä hetken päästä uudelleen.', 500);
}

function db_in_transaction(): bool
{
    try {
        return db()->inTransaction();
    } catch (Throwable $e) {
        return false;
    }
}

function load_order(int $id): array
{
    $o = fetch_orders('', '', $id);
    if (!$o) throw new ApiError('Työtä ei löytynyt.', 404);
    return $o[0];
}

/**
 * Lisää tekijän työhön. "Kuten taksissa": rivilukitus (FOR UPDATE) varmistaa,
 * että vain kaksi ensimmäistä saa työn, vaikka useampi painaisi samaan aikaan.
 */
function add_worker(int $orderId, string $wid, bool $byCompany): array
{
    $pdo = db();
    $pdo->beginTransaction();

    $st = $pdo->prepare('SELECT id, work_date, start_hour, duration FROM orders WHERE id = ? FOR UPDATE');
    $st->execute([$orderId]);
    $o = $st->fetch();
    if (!$o) throw new ApiError('Työtä ei löytynyt.', 404);

    $date = $o['work_date'];
    $start = (int)$o['start_hour'];
    $dur = (int)$o['duration'];
    if (has_started($date, $start)) throw new ApiError('Työ on jo alkanut.');

    $isGuest = str_starts_with($wid, 'vieras-');
    if (!$isGuest) {
        // Lukitaan työntekijä, ettei hän saa kahta päällekkäistä työtä samanaikaisesti
        $pdo->prepare('SELECT id FROM workers WHERE id = ? FOR UPDATE')->execute([$wid]);
    }

    $st = $pdo->prepare('SELECT worker_id FROM order_workers WHERE order_id = ?');
    $st->execute([$orderId]);
    $current = $st->fetchAll(PDO::FETCH_COLUMN);

    if (count($current) >= WORKERS_PER_ORDER) {
        throw new ApiError($byCompany ? 'Työssä on jo tarpeeksi tekijöitä.' : 'Joku ehti jo ottaa tämän työn.', 409);
    }
    if (in_array($wid, $current, true)) throw new ApiError('Olet jo tässä työssä.');

    if (!$isGuest) {
        $st = $pdo->prepare('SELECT COUNT(*) FROM orders o JOIN order_workers ow ON ow.order_id = o.id
            WHERE ow.worker_id = ? AND o.work_date = ? AND o.id <> ? AND o.start_hour < ? AND o.start_hour + o.duration > ?');
        $st->execute([$wid, $date, $orderId, $start + $dur, $start]);
        if ((int)$st->fetchColumn() > 0) {
            throw new ApiError($byCompany ? 'Työntekijällä on jo työ samaan aikaan.' : 'Sinulla on jo työ samaan aikaan.', 409);
        }
    }

    $pdo->prepare('INSERT INTO order_workers (order_id, worker_id) VALUES (?, ?)')->execute([$orderId, $wid]);
    $pdo->commit();
    return load_order($orderId);
}

/** Yritys vaihtaa määrätyn tekijän toiseen (tai vierastyöntekijään). */
function replace_worker(int $orderId, string $from, string $to): array
{
    $pdo = db();
    $pdo->beginTransaction();

    $st = $pdo->prepare('SELECT id, work_date, start_hour, duration, done FROM orders WHERE id = ? FOR UPDATE');
    $st->execute([$orderId]);
    $o = $st->fetch();
    if (!$o) throw new ApiError('Työtä ei löytynyt.', 404);
    $date = $o['work_date'];
    $start = (int)$o['start_hour'];
    $dur = (int)$o['duration'];
    if ((int)$o['done'] === 1 || has_started($date, $start)) throw new ApiError('Alkanutta työtä ei voi muuttaa.');

    $st = $pdo->prepare('SELECT worker_id FROM order_workers WHERE order_id = ?');
    $st->execute([$orderId]);
    $current = $st->fetchAll(PDO::FETCH_COLUMN);
    if (!in_array($from, $current, true)) throw new ApiError('Tekijä ei ole enää tässä työssä.', 409);

    if ($to === 'vieras') {
        $to = 'vieras-' . bin2hex(random_bytes(4));
    } else {
        $st = $pdo->prepare("SELECT id FROM workers WHERE id = ? AND role = 'tyontekija' FOR UPDATE");
        $st->execute([$to]);
        if (!$st->fetchColumn()) throw new ApiError('Työntekijää ei löytynyt.');
        if (in_array($to, $current, true)) throw new ApiError('Työntekijä on jo tässä työssä.');
        $st = $pdo->prepare('SELECT COUNT(*) FROM orders o JOIN order_workers ow ON ow.order_id = o.id
            WHERE ow.worker_id = ? AND o.work_date = ? AND o.id <> ? AND o.start_hour < ? AND o.start_hour + o.duration > ?');
        $st->execute([$to, $date, $orderId, $start + $dur, $start]);
        if ((int)$st->fetchColumn() > 0) throw new ApiError('Työntekijällä on jo työ samaan aikaan.', 409);
    }

    $pdo->prepare('DELETE FROM order_workers WHERE order_id = ? AND worker_id = ?')->execute([$orderId, $from]);
    $pdo->prepare('INSERT INTO order_workers (order_id, worker_id) VALUES (?, ?)')->execute([$orderId, $to]);
    $pdo->commit();
    return load_order($orderId);
}
