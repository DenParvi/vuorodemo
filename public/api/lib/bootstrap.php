<?php
declare(strict_types=1);

require __DIR__ . '/logic.php';
require __DIR__ . '/db.php';
require __DIR__ . '/install.php';

final class ApiError extends Exception
{
    public int $status;

    public function __construct(string $message, int $status = 400)
    {
        parent::__construct($message);
        $this->status = $status;
    }
}

function config(): array
{
    static $c;
    if ($c === null) {
        $file = __DIR__ . '/../config.php';
        if (!is_file($file)) throw new RuntimeException('config.php puuttuu');
        $c = require $file;
    }
    return $c;
}

date_default_timezone_set(config()['timezone'] ?? 'Europe/Helsinki');

session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'httponly' => true,
    'samesite' => 'Lax',
    'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
]);
session_name('vuorodemo');
session_start();

function respond($data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($status < 400 ? ['data' => $data] : ['error' => $data], JSON_UNESCAPED_UNICODE);
    exit;
}

function body(): array
{
    $raw = file_get_contents('php://input');
    $data = json_decode($raw ?: '{}', true);
    if (!is_array($data)) throw new ApiError('Virheellinen pyyntö.');
    return $data;
}

function require_method(string $method): void
{
    if ($_SERVER['REQUEST_METHOD'] !== $method) throw new ApiError('Väärä pyyntötapa.', 405);
}

function current_user(): ?array
{
    return $_SESSION['user'] ?? null;
}

function require_role(string $role): array
{
    $u = current_user();
    if (!$u) throw new ApiError('Kirjaudu sisään.', 401);
    if ($u['role'] !== $role) throw new ApiError('Ei oikeuksia.', 403);
    return $u;
}

function require_login(): array
{
    $u = current_user();
    if (!$u) throw new ApiError('Kirjaudu sisään.', 401);
    return $u;
}

function str_field(array $b, string $key, int $max, bool $required = true): string
{
    $v = trim((string)($b[$key] ?? ''));
    if ($required && $v === '') throw new ApiError('Täytä pakolliset kentät.');
    if (mb_strlen($v) > $max) throw new ApiError('Liian pitkä arvo: ' . $key . '.');
    return $v;
}
