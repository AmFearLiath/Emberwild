<?php
/**
 * VAELITH / EMBERWILD · Webhosting GitHub Updater & Service Controller (PHP >= 7.4 / 8.x)
 * ---------------------------------------------------------------------------------------
 * Läuft direkt auf normalem Webhosting ohne SSH / ohne .bat / ohne .sh.
 *
 * Update-Methoden (automatisch nach Verfügbarkeit gewählt):
 *  1. Git Pull (wenn `git` + `.git` + `exec` auf dem Server verfügbar sind) – schnellste & sauberste Methode.
 *  2. GitHub Delta-Sync (lädt über GitHub Compare API nur die tatsächlich geänderten Dateien einzeln per Stream
 *     auf Disk – benötigt < 5 MB RAM und funktioniert auf JEDEM PHP-Hosting, auch ohne `git` & `exec`).
 *  3. Streaming-ZIP-Fallback (streamt direkt per CURLOPT_FILE auf Disk statt in den RAM).
 *
 * Dienst-Steuerung (wenn `exec` + `node` auf dem Hosting verfügbar sind):
 *  • Startet/stoppt `server/vaelith-server.mjs` und `server/vaelith-updater.mjs` direkt aus dem Admin-Panel
 *    inkl. PID-Tracking & Live-Logs in `server/data/`.
 *
 * Sicherheit:
 *  • Geschützt durch `UPDATER_TOKEN` in `.env` (Header: `X-Vaelith-Updater-Token`).
 *  • Alle POST-Aktionen verlangen zusätzlich `X-Vaelith-Request: 1` (CSRF-Schutz).
 *  • Schützt automatisch `.env`, `config.json`, `.htaccess`, `.git/` und `server/data/`.
 */

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store, no-cache, must-revalidate');

// Saubere JSON-Fehlerausgabe statt stummem HTTP 500 bei Fatal Errors (z. B. Memory/Timeout)
register_shutdown_function(function (): void {
    $err = error_get_last();
    if ($err && in_array($err['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR], true)) {
        if (!headers_sent()) {
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
        }
        echo json_encode([
            'ok' => false,
            'error' => 'php_fatal',
            'message' => 'PHP-Fehler: ' . ($err['message'] ?? 'Unbekannter Fehler'),
            'file' => basename((string)($err['file'] ?? '')),
            'line' => (int)($err['line'] ?? 0),
        ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    }
});

$ROOT = realpath(__DIR__ . '/..');
if ($ROOT === false) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'root_not_found', 'message' => 'Projektverzeichnis nicht gefunden.']);
    exit;
}

// ---------------------------------------------------------------------------
// 1. ENV & CONFIG
// ---------------------------------------------------------------------------
function load_env_file(string $path): array {
    $out = [];
    if (!is_file($path) || !is_readable($path)) return $out;
    $lines = @file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if (!is_array($lines)) return $out;
    foreach ($lines as $raw) {
        $line = trim($raw);
        if ($line === '' || $line[0] === '#') continue;
        $eq = strpos($line, '=');
        if ($eq === false || $eq <= 0) continue;
        $k = trim(substr($line, 0, $eq));
        $v = trim(substr($line, $eq + 1));
        $v = trim($v, "\"'");
        $out[$k] = $v;
    }
    return $out;
}

$ENV = load_env_file($ROOT . '/.env');
$FILE_CFG = [];
if (is_file($ROOT . '/config.json')) {
    $parsed = json_decode((string)@file_get_contents($ROOT . '/config.json'), true);
    if (is_array($parsed)) $FILE_CFG = $parsed;
}

$GITHUB_OWNER  = trim($ENV['GITHUB_OWNER']  ?? ($FILE_CFG['github']['owner'] ?? 'AmFearLiath'));
$GITHUB_REPO   = trim($ENV['GITHUB_REPO']   ?? ($FILE_CFG['github']['repo']  ?? 'Emberwild'));
$GITHUB_BRANCH = trim($ENV['GITHUB_BRANCH'] ?? 'main');
$GITHUB_TOKEN  = trim($ENV['GITHUB_TOKEN']  ?? '');
$UPDATER_TOKEN = trim($ENV['UPDATER_TOKEN'] ?? '');
$GAME_PORT     = (int)($ENV['SERVER_PORT'] ?? $ENV['PORTAL_PORT'] ?? $ENV['WEB_PORT'] ?? 8000);
$UPDATER_PORT  = (int)($ENV['UPDATER_PORT'] ?? 8090);
$GITHUB_URL    = "https://github.com/{$GITHUB_OWNER}/{$GITHUB_REPO}";

$DATA_DIR     = $ROOT . '/server/data';
$HISTORY_FILE = $DATA_DIR . '/updates.json';
$VERSION_FILE = $ROOT . '/version.json';

function json_out(int $status, array $payload): void {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function get_header(string $name): string {
    $key = 'HTTP_' . strtoupper(str_replace('-', '_', $name));
    return trim((string)($_SERVER[$key] ?? ''));
}

function is_local_request(): bool {
    $ip = (string)($_SERVER['REMOTE_ADDR'] ?? '');
    return in_array($ip, ['127.0.0.1', '::1', '::ffff:127.0.0.1'], true);
}

function assert_authorized(bool $requireMutation, string $updaterToken): void {
    if ($requireMutation && get_header('X-Vaelith-Request') !== '1') {
        json_out(403, ['ok' => false, 'error' => 'csrf', 'message' => 'Fehlender Sicherheits-Header (X-Vaelith-Request).']);
    }
    $supplied = get_header('X-Vaelith-Updater-Token');
    if ($updaterToken !== '') {
        if ($supplied === '' || !hash_equals($updaterToken, $supplied)) {
            json_out(401, [
                'ok' => false,
                'error' => 'updater_token_required',
                'message' => 'Bitte gib deinen UPDATER_TOKEN (aus der .env auf dem Server) im Admin-Panel ein.',
            ]);
        }
    } elseif (!is_local_request()) {
        json_out(403, [
            'ok' => false,
            'error' => 'token_not_configured',
            'message' => 'Sicherheitssperre: Bitte trage zuerst UPDATER_TOKEN=dein-geheimes-passwort in die .env auf dem Server ein.',
        ]);
    }
}

// ---------------------------------------------------------------------------
// 2. SYSTEM CAPABILITIES (exec, git, node)
// ---------------------------------------------------------------------------
function is_exec_allowed(): bool {
    if (!function_exists('exec')) return false;
    $disabled = array_map('trim', explode(',', (string)ini_get('disable_functions')));
    return !in_array('exec', $disabled, true);
}

function run_cmd(string $cmd, string $cwd): array {
    if (!is_exec_allowed()) {
        return ['ok' => false, 'code' => -1, 'output' => 'PHP exec() ist auf diesem Hosting deaktiviert.'];
    }
    $out = [];
    $code = 0;
    $prev = getcwd();
    @chdir($cwd);
    @exec($cmd . ' 2>&1', $out, $code);
    if ($prev !== false) @chdir($prev);
    return ['ok' => $code === 0, 'code' => $code, 'output' => trim(implode("\n", $out))];
}

function find_binary(string $name, array $candidates, string $root): ?string {
    if (!is_exec_allowed()) return null;
    $which = run_cmd('command -v ' . escapeshellarg($name), $root);
    if ($which['ok'] && $which['output'] !== '') {
        $first = strtok($which['output'], "\r\n");
        if ($first && is_executable($first)) return $first;
    }
    foreach ($candidates as $c) {
        if (is_executable($c)) return $c;
    }
    return null;
}

function detect_capabilities(string $root, array $env): array {
    static $cache = null;
    if ($cache !== null) return $cache;

    $execOk = is_exec_allowed();
    $gitBin = !empty($env['GIT_BIN']) ? $env['GIT_BIN'] : find_binary('git', ['/usr/bin/git', '/usr/local/bin/git', '/bin/git'], $root);
    $nodeBin = !empty($env['NODE_BIN']) ? $env['NODE_BIN'] : find_binary('node', [
        '/usr/bin/node',
        '/usr/local/bin/node',
        '/opt/plesk/node/22/bin/node',
        '/opt/plesk/node/20/bin/node',
        '/opt/plesk/node/18/bin/node',
        '/opt/alt/alt-nodejs20/root/usr/bin/node',
        '/opt/alt/alt-nodejs18/root/usr/bin/node',
    ], $root);

    $gitVer = null;
    if ($execOk && $gitBin) {
        $r = run_cmd(escapeshellarg($gitBin) . ' --version', $root);
        if ($r['ok']) $gitVer = $r['output'];
    }

    $nodeVer = null;
    if ($execOk && $nodeBin) {
        $r = run_cmd(escapeshellarg($nodeBin) . ' --version', $root);
        if ($r['ok']) $nodeVer = $r['output'];
    }

    $cache = [
        'execAvailable' => $execOk,
        'gitAvailable' => $execOk && $gitBin !== null && $gitVer !== null,
        'gitBin' => $gitBin,
        'gitVersion' => $gitVer,
        'hasGitDir' => is_dir($root . '/.git'),
        'nodeAvailable' => $execOk && $nodeBin !== null && $nodeVer !== null,
        'nodeBin' => $nodeBin,
        'nodeVersion' => $nodeVer,
        'zipAvailable' => class_exists('ZipArchive'),
        'curlAvailable' => function_exists('curl_init'),
        'writable' => is_writable($root),
    ];
    return $cache;
}

// ---------------------------------------------------------------------------
// 3. HTTP / GITHUB CLIENT (inkl. Disk-Streaming ohne RAM-Limit-Risiko)
// ---------------------------------------------------------------------------
function gh_request(string $url, string $token = '', int $timeout = 20): array {
    $headers = [
        'User-Agent: Vaelith-Emberwild-PHP-Updater/2.0',
        'Accept: application/vnd.github+json',
    ];
    if ($token !== '') $headers[] = 'Authorization: Bearer ' . $token;

    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        $respHeaders = [];
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_MAXREDIRS => 5,
            CURLOPT_TIMEOUT => $timeout,
            CURLOPT_CONNECTTIMEOUT => 10,
            CURLOPT_HTTPHEADER => $headers,
            CURLOPT_HEADERFUNCTION => function ($ch, $h) use (&$respHeaders) {
                $parts = explode(':', $h, 2);
                if (count($parts) === 2) $respHeaders[strtolower(trim($parts[0]))] = trim($parts[1]);
                return strlen($h);
            },
        ]);
        $body = curl_exec($ch);
        $err = curl_error($ch);
        $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        $rateLimit = [
            'limit' => isset($respHeaders['x-ratelimit-limit']) ? (int)$respHeaders['x-ratelimit-limit'] : null,
            'remaining' => isset($respHeaders['x-ratelimit-remaining']) ? (int)$respHeaders['x-ratelimit-remaining'] : null,
            'resetAt' => isset($respHeaders['x-ratelimit-reset']) ? gmdate('c', (int)$respHeaders['x-ratelimit-reset']) : null,
        ];

        if ($body === false || $code < 200 || $code >= 300) {
            $msg = $err !== '' ? $err : "GitHub HTTP {$code}";
            if (is_string($body)) {
                $j = json_decode($body, true);
                if (is_array($j) && !empty($j['message'])) $msg = (string)$j['message'];
            }
            return ['ok' => false, 'status' => $code, 'error' => $msg, 'data' => null, 'rateLimit' => $rateLimit];
        }
        return ['ok' => true, 'status' => $code, 'error' => null, 'data' => json_decode((string)$body, true), 'rateLimit' => $rateLimit];
    }

    $ctx = stream_context_create([
        'http' => [
            'method' => 'GET',
            'header' => implode("\r\n", $headers) . "\r\n",
            'timeout' => $timeout,
            'ignore_errors' => true,
            'follow_location' => 1,
        ],
    ]);
    $body = @file_get_contents($url, false, $ctx);
    $status = 0;
    if (isset($http_response_header) && is_array($http_response_header)) {
        foreach ($http_response_header as $hl) {
            if (preg_match('#^HTTP/\S+\s+(\d{3})#', $hl, $m)) $status = (int)$m[1];
        }
    }
    if ($body === false || $status < 200 || $status >= 300) {
        return ['ok' => false, 'status' => $status, 'error' => "GitHub HTTP {$status}", 'data' => null, 'rateLimit' => null];
    }
    return ['ok' => true, 'status' => $status, 'error' => null, 'data' => json_decode((string)$body, true), 'rateLimit' => null];
}

/** Lädt eine Datei direkt per Stream auf die Festplatte (sprengt niemals das PHP memory_limit). */
function download_to_file(string $url, string $destPath, string $token = '', int $timeout = 60): array {
    $parent = dirname($destPath);
    if (!is_dir($parent) && !@mkdir($parent, 0755, true)) {
        return ['ok' => false, 'error' => "Konnte Verzeichnis nicht anlegen: {$parent}"];
    }
    $tmp = $destPath . '.vaelith_tmp';
    $headers = ['User-Agent: Vaelith-Emberwild-PHP-Updater/2.0'];
    if ($token !== '') $headers[] = 'Authorization: Bearer ' . $token;

    if (function_exists('curl_init')) {
        $fp = @fopen($tmp, 'wb');
        if (!$fp) return ['ok' => false, 'error' => "Konnte Zieldatei nicht schreiben: {$destPath}"];
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_FILE => $fp,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_MAXREDIRS => 5,
            CURLOPT_TIMEOUT => $timeout,
            CURLOPT_CONNECTTIMEOUT => 12,
            CURLOPT_HTTPHEADER => $headers,
        ]);
        $ok = curl_exec($ch);
        $err = curl_error($ch);
        $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        fclose($fp);

        if (!$ok || $code < 200 || $code >= 300) {
            @unlink($tmp);
            return ['ok' => false, 'error' => $err !== '' ? $err : "Download HTTP {$code} ({$url})"];
        }
        if (!@rename($tmp, $destPath)) {
            @copy($tmp, $destPath);
            @unlink($tmp);
        }
        return ['ok' => true, 'error' => null];
    }

    $ctx = stream_context_create(['http' => ['method' => 'GET', 'header' => implode("\r\n", $headers) . "\r\n", 'timeout' => $timeout, 'follow_location' => 1]]);
    $in = @fopen($url, 'rb', false, $ctx);
    if (!$in) return ['ok' => false, 'error' => "Download fehlgeschlagen: {$url}"];
    $out = @fopen($tmp, 'wb');
    if (!$out) { fclose($in); return ['ok' => false, 'error' => "Konnte Zieldatei nicht schreiben: {$destPath}"]; }
    stream_copy_to_stream($in, $out);
    fclose($in);
    fclose($out);
    if (!@rename($tmp, $destPath)) { @copy($tmp, $destPath); @unlink($tmp); }
    return ['ok' => true, 'error' => null];
}

// ---------------------------------------------------------------------------
// 4. LOCAL VERSION & HISTORY
// ---------------------------------------------------------------------------
function read_local_version(string $versionFile, string $root, string $defaultBranch, array $caps): array {
    $v = [
        'source' => 'none',
        'branch' => $defaultBranch,
        'sha' => null,
        'shortSha' => null,
        'subject' => null,
        'author' => null,
        'date' => null,
    ];

    // 1. Wenn echtes Git + .git vorhanden -> direkt aktuellen Git-HEAD lesen!
    if ($caps['gitAvailable'] && $caps['hasGitDir']) {
        $br = run_cmd(escapeshellarg($caps['gitBin']) . ' rev-parse --abbrev-ref HEAD', $root);
        $lg = run_cmd(escapeshellarg($caps['gitBin']) . ' log -1 --format=%H%x1f%h%x1f%s%x1f%an%x1f%aI', $root);
        if ($lg['ok'] && $lg['output'] !== '') {
            $parts = explode("\x1f", $lg['output']);
            $v['source'] = 'git';
            $v['branch'] = ($br['ok'] && $br['output'] !== '' && $br['output'] !== 'HEAD') ? $br['output'] : $defaultBranch;
            $v['sha'] = $parts[0] ?? null;
            $v['shortSha'] = $parts[1] ?? substr((string)($parts[0] ?? ''), 0, 7);
            $v['subject'] = $parts[2] ?? '';
            $v['author'] = $parts[3] ?? '';
            $v['date'] = $parts[4] ?? null;
            return $v;
        }
    }

    // 2. Fallback: version.json
    if (is_file($versionFile) && is_readable($versionFile)) {
        $j = json_decode((string)@file_get_contents($versionFile), true);
        if (is_array($j) && !empty($j['sha'])) {
            $v['source'] = 'version.json';
            $v['branch'] = (string)($j['branch'] ?? $defaultBranch);
            $v['sha'] = (string)$j['sha'];
            $v['shortSha'] = (string)($j['shortSha'] ?? substr((string)$j['sha'], 0, 7));
            $v['subject'] = (string)($j['subject'] ?? '');
            $v['author'] = (string)($j['author'] ?? '');
            $v['date'] = $j['date'] ?? null;
            return $v;
        }
    }

    // 3. Fallback: .git/HEAD direkt ohne exec lesen
    $headFile = $root . '/.git/HEAD';
    if (is_file($headFile) && is_readable($headFile)) {
        $head = trim((string)@file_get_contents($headFile));
        if (strpos($head, 'ref: ') === 0) {
            $ref = trim(substr($head, 5));
            $v['branch'] = basename($ref);
            $refFile = $root . '/.git/' . $ref;
            if (is_file($refFile)) {
                $sha = trim((string)@file_get_contents($refFile));
                if (preg_match('/^[0-9a-f]{40}$/i', $sha)) {
                    $v['source'] = '.git/refs';
                    $v['sha'] = $sha;
                    $v['shortSha'] = substr($sha, 0, 7);
                }
            }
        } elseif (preg_match('/^[0-9a-f]{40}$/i', $head)) {
            $v['source'] = '.git/HEAD';
            $v['sha'] = $head;
            $v['shortSha'] = substr($head, 0, 7);
        }
    }
    return $v;
}

function read_history(string $file): array {
    if (!is_file($file)) return [];
    $j = json_decode((string)@file_get_contents($file), true);
    return (is_array($j) && isset($j['history']) && is_array($j['history'])) ? $j['history'] : [];
}

function append_history(string $file, array $entry): void {
    $dir = dirname($file);
    if (!is_dir($dir)) @mkdir($dir, 0775, true);
    $list = read_history($file);
    array_unshift($list, $entry);
    $list = array_slice($list, 0, 30);
    @file_put_contents($file, json_encode(['history' => $list], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE));
}

// ---------------------------------------------------------------------------
// 5. NODE SERVICE MANAGEMENT VIA PHP (vaelith-server.mjs & vaelith-updater.mjs)
// ---------------------------------------------------------------------------
function probe_local_port(int $port, string $path): array {
    if (!function_exists('curl_init')) return ['online' => false, 'data' => null];
    $ch = curl_init("http://127.0.0.1:{$port}{$path}");
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 2, CURLOPT_CONNECTTIMEOUT => 1]);
    $body = curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if ($body !== false && $code === 200) {
        $j = json_decode((string)$body, true);
        if (is_array($j) && !empty($j['ok'])) return ['online' => true, 'data' => $j];
    }
    return ['online' => false, 'data' => null];
}

function read_tail_lines(string $file, int $maxLines = 30): array {
    if (!is_file($file) || !is_readable($file)) return [];
    $lines = @file($file, FILE_IGNORE_NEW_LINES);
    if (!is_array($lines)) return [];
    return array_slice($lines, -$maxLines);
}

function start_node_service(string $kind, string $root, string $dataDir, array $caps, int $port): array {
    if (!$caps['execAvailable']) {
        return ['ok' => false, 'message' => 'PHP exec() ist auf diesem Webhosting deaktiviert – Node-Dienste können nicht über PHP gestartet werden.'];
    }
    if (!$caps['nodeAvailable'] || !$caps['nodeBin']) {
        return ['ok' => false, 'message' => 'Node.js ist auf diesem Webhosting nicht installiert (oder nicht im PATH). Nutze stattdessen den PHP-Updater.'];
    }

    $script = $kind === 'updater' ? ($root . '/server/vaelith-updater.mjs') : ($root . '/server/vaelith-server.mjs');
    $healthPath = $kind === 'updater' ? '/health' : '/api/health';
    $label = $kind === 'updater' ? "Update-Server (Port {$port})" : "Vaelith Node-Server (Port {$port})";
    if (!is_file($script)) return ['ok' => false, 'message' => "Skript nicht gefunden: {$script}"];

    $already = probe_local_port($port, $healthPath);
    if ($already['online']) {
        return ['ok' => true, 'alreadyRunning' => true, 'message' => "{$label} läuft bereits (PID " . ($already['data']['pid'] ?? '–') . ').', 'health' => $already['data']];
    }

    if (!is_dir($dataDir)) @mkdir($dataDir, 0775, true);
    $logFile = $dataDir . "/{$kind}.log";
    $pidFile = $dataDir . "/{$kind}.pid";

    $envPrefix = $kind === 'updater'
        ? 'UPDATER_PORT=' . escapeshellarg((string)$port)
        : 'SERVER_PORT=' . escapeshellarg((string)$port) . ' PORTAL_PORT=' . escapeshellarg((string)$port);

    if (PHP_OS_FAMILY === 'Windows') {
        $cmd = 'start /B "" ' . escapeshellarg($caps['nodeBin']) . ' ' . escapeshellarg($script);
        @pclose(@popen($cmd, 'r'));
    } else {
        $cmd = $envPrefix . ' nohup ' . escapeshellarg($caps['nodeBin']) . ' ' . escapeshellarg($script)
            . ' >> ' . escapeshellarg($logFile) . ' 2>&1 < /dev/null & echo $!';
        $res = run_cmd($cmd, $root);
        $pid = (int)trim($res['output']);
        if ($pid > 0) @file_put_contents($pidFile, (string)$pid);
    }

    // Kurz warten bis Port antwortet (max 3.5s)
    $probe = ['online' => false, 'data' => null];
    for ($i = 0; $i < 10; $i++) {
        usleep(350000);
        $probe = probe_local_port($port, $healthPath);
        if ($probe['online']) break;
    }

    return [
        'ok' => $probe['online'],
        'message' => $probe['online']
            ? "{$label} erfolgreich gestartet (PID " . ($probe['data']['pid'] ?? '–') . ').'
            : "{$label} wurde gestartet, antwortet aber noch nicht auf Port {$port}. Prüfe die Logs (evtl. blockiert der Hoster Hintergrundprozesse).",
        'health' => $probe['data'],
        'logs' => read_tail_lines($logFile, 30),
    ];
}

function stop_node_service(string $kind, string $root, string $dataDir, array $caps, int $port): array {
    if (!$caps['execAvailable']) {
        return ['ok' => false, 'message' => 'PHP exec() ist auf diesem Webhosting deaktiviert.'];
    }
    $healthPath = $kind === 'updater' ? '/health' : '/api/health';
    $pidFile = $dataDir . "/{$kind}.pid";
    $probe = probe_local_port($port, $healthPath);
    $pid = (int)($probe['data']['pid'] ?? 0);
    if ($pid <= 0 && is_file($pidFile)) $pid = (int)trim((string)@file_get_contents($pidFile));

    if ($pid <= 0) {
        return ['ok' => true, 'alreadyStopped' => true, 'message' => 'Dienst läuft derzeit nicht.'];
    }
    if (PHP_OS_FAMILY === 'Windows') {
        run_cmd('taskkill /PID ' . $pid . ' /F', $root);
    } else {
        run_cmd('kill -TERM ' . $pid, $root);
    }
    @unlink($pidFile);
    usleep(500000);
    $after = probe_local_port($port, $healthPath);
    return ['ok' => !$after['online'], 'message' => $after['online'] ? 'Dienst konnte nicht beendet werden.' : 'Dienst wurde sauber gestoppt.'];
}

// ---------------------------------------------------------------------------
// 6. STATUS COLLECTOR
// ---------------------------------------------------------------------------
function collect_status(string $root, string $versionFile, string $historyFile, string $dataDir, string $owner, string $repo, string $branch, string $ghToken, string $ghUrl, array $fileCfg, array $caps, int $gamePort, int $updaterPort): array {
    $checkedAt = gmdate('c');
    $localVer = read_local_version($versionFile, $root, $branch, $caps);
    $targetBranch = $localVer['branch'] ?: $branch;

    $apiBase = "https://api.github.com/repos/{$owner}/{$repo}";
    $repoRes = gh_request($apiBase, $ghToken);
    $commitRes = gh_request("{$apiBase}/commits/" . rawurlencode($targetBranch), $ghToken);
    $relRes = gh_request("{$apiBase}/releases/latest", $ghToken);

    $remote = [
        'reachable' => $commitRes['ok'],
        'error' => $commitRes['ok'] ? null : $commitRes['error'],
        'branch' => $targetBranch,
        'sha' => null,
        'shortSha' => null,
        'subject' => null,
        'message' => null,
        'author' => null,
        'authorLogin' => null,
        'authorAvatar' => null,
        'date' => null,
        'htmlUrl' => "{$ghUrl}/tree/" . rawurlencode($targetBranch),
        'commitsUrl' => "{$ghUrl}/commits/" . rawurlencode($targetBranch),
    ];

    if ($commitRes['ok'] && is_array($commitRes['data'])) {
        $c = $commitRes['data'];
        $msg = (string)($c['commit']['message'] ?? '');
        $remote['sha'] = $c['sha'] ?? null;
        $remote['shortSha'] = !empty($c['sha']) ? substr((string)$c['sha'], 0, 7) : null;
        $remote['subject'] = strtok($msg, "\r\n") ?: '';
        $remote['message'] = $msg;
        $remote['author'] = $c['commit']['author']['name'] ?? ($c['author']['login'] ?? 'Unbekannt');
        $remote['authorLogin'] = $c['author']['login'] ?? null;
        $remote['authorAvatar'] = $c['author']['avatar_url'] ?? null;
        $remote['date'] = $c['commit']['author']['date'] ?? null;
        $remote['htmlUrl'] = $c['html_url'] ?? "{$ghUrl}/commit/" . ($c['sha'] ?? '');
    }

    $pendingCommits = [];
    $pendingFiles = [];
    $behindCount = 0;
    $aheadCount = 0;
    $compareUrl = $remote['commitsUrl'];
    $hasUpdate = false;
    $state = 'unknown';

    if ($remote['reachable'] && !empty($remote['sha'])) {
        if (!empty($localVer['sha'])) {
            $same = ($localVer['sha'] === $remote['sha'])
                || (strlen($localVer['sha']) >= 7 && strpos($remote['sha'], $localVer['sha']) === 0);
            if ($same) {
                $state = 'up_to_date';
                $hasUpdate = false;
            } else {
                $cmp = gh_request("{$apiBase}/compare/" . rawurlencode($localVer['sha']) . '...' . rawurlencode($remote['sha']), $ghToken);
                if ($cmp['ok'] && is_array($cmp['data'])) {
                    $d = $cmp['data'];
                    $compareUrl = $d['html_url'] ?? "{$ghUrl}/compare/{$localVer['shortSha']}...{$remote['shortSha']}";
                    $behindCount = (int)($d['ahead_by'] ?? 0);
                    $aheadCount = (int)($d['behind_by'] ?? 0);
                    if (!empty($d['commits']) && is_array($d['commits'])) {
                        foreach (array_reverse(array_slice($d['commits'], -40)) as $cc) {
                            $m = (string)($cc['commit']['message'] ?? '');
                            $pendingCommits[] = [
                                'sha' => $cc['sha'] ?? '',
                                'shortSha' => substr((string)($cc['sha'] ?? ''), 0, 7),
                                'subject' => strtok($m, "\r\n") ?: '',
                                'author' => $cc['commit']['author']['name'] ?? ($cc['author']['login'] ?? 'Unbekannt'),
                                'authorAvatar' => $cc['author']['avatar_url'] ?? null,
                                'date' => $cc['commit']['author']['date'] ?? null,
                                'htmlUrl' => $cc['html_url'] ?? "{$ghUrl}/commit/" . ($cc['sha'] ?? ''),
                            ];
                        }
                    }
                    if (!empty($d['files']) && is_array($d['files'])) {
                        foreach (array_slice($d['files'], 0, 200) as $f) {
                            $st = (string)($f['status'] ?? 'modified');
                            $pendingFiles[] = [
                                'code' => $st === 'added' ? 'A' : ($st === 'removed' ? 'D' : ($st === 'renamed' ? 'R' : 'M')),
                                'kind' => $st,
                                'filename' => (string)($f['filename'] ?? ''),
                                'additions' => (int)($f['additions'] ?? 0),
                                'deletions' => (int)($f['deletions'] ?? 0),
                            ];
                        }
                    }
                    $hasUpdate = $behindCount > 0;
                    $state = ($hasUpdate && $aheadCount > 0) ? 'diverged' : ($hasUpdate ? 'update_available' : ($aheadCount > 0 ? 'ahead' : 'up_to_date'));
                } else {
                    $hasUpdate = true;
                    $behindCount = 1;
                    $state = 'update_available';
                }
            }
        } else {
            $hasUpdate = true;
            $behindCount = 1;
            $state = 'update_available';
        }
    }

    $updateEngine = ($caps['gitAvailable'] && $caps['hasGitDir']) ? 'git-pull' : 'github-delta-sync';
    $blockReasons = [];
    if (!$caps['writable']) $blockReasons[] = 'Das Webverzeichnis ist für PHP nicht beschreibbar.';

    $nodeGame = probe_local_port($gamePort, '/api/health');
    $nodeUpd = probe_local_port($updaterPort, '/health');

    $repoData = is_array($repoRes['data'] ?? null) ? $repoRes['data'] : [];
    $relData = ($relRes['ok'] && is_array($relRes['data'] ?? null)) ? $relRes['data'] : null;

    return [
        'ok' => true,
        'checkedAt' => $checkedAt,
        'phpUpdater' => true,
        'updateEngine' => $updateEngine,
        'capabilities' => $caps,
        'phpServices' => [
            'canStartNode' => $caps['execAvailable'] && $caps['nodeAvailable'],
            'gameNode' => ['online' => $nodeGame['online'], 'port' => $gamePort, 'pid' => $nodeGame['data']['pid'] ?? null, 'uptimeSec' => $nodeGame['data']['uptimeSec'] ?? 0, 'logs' => read_tail_lines($dataDir . '/game.log', 25)],
            'updaterNode' => ['online' => $nodeUpd['online'], 'port' => $updaterPort, 'pid' => $nodeUpd['data']['pid'] ?? null, 'uptimeSec' => $nodeUpd['data']['uptimeSec'] ?? 0, 'logs' => read_tail_lines($dataDir . '/updater.log', 25)],
        ],
        'state' => $state,
        'hasUpdate' => $hasUpdate,
        'behindCount' => $behindCount,
        'aheadCount' => $aheadCount,
        'canAutoUpdate' => count($blockReasons) === 0,
        'blockReasons' => $blockReasons,
        'compareUrl' => $compareUrl,
        'repo' => [
            'owner' => $owner,
            'name' => $repo,
            'fullName' => "{$owner}/{$repo}",
            'url' => $ghUrl,
            'defaultBranch' => $repoData['default_branch'] ?? $branch,
            'description' => $repoData['description'] ?? '',
            'stars' => $repoData['stargazers_count'] ?? null,
            'openIssues' => $repoData['open_issues_count'] ?? null,
            'pushedAt' => $repoData['pushed_at'] ?? null,
            'visibility' => !empty($repoData['private']) ? 'private' : 'public',
            'tokenConfigured' => $ghToken !== '',
        ],
        'local' => [
            'gitAvailable' => $caps['gitAvailable'],
            'gitVersion' => $caps['gitVersion'] ? ($caps['gitVersion'] . ' (via PHP)') : ('PHP ' . PHP_VERSION . ' (Delta-Sync)'),
            'isRepo' => !empty($localVer['sha']),
            'branch' => $targetBranch,
            'detached' => false,
            'sha' => $localVer['sha'],
            'shortSha' => $localVer['shortSha'],
            'subject' => $localVer['subject'] ?: ($localVer['source'] === 'none' ? 'Noch keine version.json vorhanden' : ''),
            'author' => $localVer['author'] ?: 'Webhosting',
            'date' => $localVer['date'],
            'dirtyFiles' => [],
            'stashList' => [],
            'branches' => [$targetBranch],
            'recentCommits' => [],
        ],
        'remote' => $remote,
        'tracking' => ['ref' => "github/{$targetBranch}", 'exists' => $remote['reachable'], 'sha' => $remote['sha'], 'shortSha' => $remote['shortSha'], 'aheadCount' => $aheadCount, 'behindCount' => $behindCount],
        'release' => $relData ? [
            'tagName' => $relData['tag_name'] ?? '',
            'name' => $relData['name'] ?? ($relData['tag_name'] ?? ''),
            'publishedAt' => $relData['published_at'] ?? null,
            'htmlUrl' => $relData['html_url'] ?? "{$ghUrl}/releases",
            'notes' => substr((string)($relData['body'] ?? ''), 0, 1200),
        ] : null,
        'pendingCommits' => $pendingCommits,
        'pendingFiles' => $pendingFiles,
        'unpushedCommits' => [],
        'rateLimit' => $commitRes['rateLimit'] ?? ($repoRes['rateLimit'] ?? null),
        'runtime' => [
            'appVersion' => $fileCfg['version'] ?? '2.0.0-dev',
            'nodeVersion' => 'PHP ' . PHP_VERSION . ($caps['nodeVersion'] ? (' + Node ' . $caps['nodeVersion']) : ''),
            'platform' => PHP_OS_FAMILY . ' (Webhosting)',
            'pid' => getmypid() ?: null,
            'processManager' => 'php-webhosting',
            'memoryMb' => (int)round(memory_get_usage(true) / (1024 * 1024)),
            'startedAt' => $checkedAt,
            'uptimeSec' => 0,
            'zipAvailable' => $caps['zipAvailable'],
            'writable' => $caps['writable'],
        ],
        'history' => array_slice(read_history($historyFile), 0, 15),
    ];
}

// ---------------------------------------------------------------------------
// 7. 3-STAGE SMART UPDATE (1. Git Pull -> 2. GitHub Delta-Sync -> 3. Stream-ZIP)
// ---------------------------------------------------------------------------
function is_protected_path(string $rel): bool {
    $norm = ltrim(str_replace('\\', '/', $rel), '/');
    if ($norm === '' || $norm === '.env' || $norm === 'config.json' || $norm === '.htaccess') return true;
    if (strpos($norm, '..') !== false) return true;
    if (strpos($norm, '.git/') === 0 || $norm === '.git') return true;
    if (strpos($norm, 'server/data/') === 0 || $norm === 'server/data') return true;
    if (strpos($norm, 'backups/') === 0) return true;
    return false;
}

function write_version_file(string $versionFile, string $owner, string $repo, string $branch, string $sha, string $subject, string $author, string $date): void {
    $verDoc = [
        'repo' => "{$owner}/{$repo}",
        'branch' => $branch,
        'sha' => $sha,
        'shortSha' => substr($sha, 0, 7),
        'subject' => $subject,
        'author' => $author,
        'date' => $date,
        'updatedAt' => gmdate('c'),
    ];
    @file_put_contents($versionFile, json_encode($verDoc, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . "\n");
}

function perform_smart_update(string $root, string $versionFile, string $historyFile, string $dataDir, string $owner, string $repo, string $branch, string $ghToken, string $ghUrl, array $fileCfg, array $caps, int $gamePort, int $updaterPort): array {
    @set_time_limit(180);
    if (!$caps['writable']) {
        json_out(500, ['ok' => false, 'error' => 'not_writable', 'message' => 'Webverzeichnis ist für PHP nicht beschreibbar.']);
    }

    $before = read_local_version($versionFile, $root, $branch, $caps);
    $fromSha = $before['sha'] ?: '';
    $logs = [];

    // --- STUFE 1: Echtes git pull, wenn git + .git + exec auf dem Hosting verfügbar sind! ---
    if ($caps['gitAvailable'] && $caps['hasGitDir']) {
        $git = escapeshellarg($caps['gitBin']);
        $safeBr = preg_replace('/[^a-zA-Z0-9._\/-]/', '', $branch) ?: 'main';
        $r1 = run_cmd("{$git} fetch --prune origin " . escapeshellarg($safeBr), $root);
        $logs[] = "$ git fetch origin {$safeBr}\n" . ($r1['output'] ?: 'ok');
        if ($r1['ok']) {
            $r2 = run_cmd("{$git} merge --ff-only " . escapeshellarg("origin/{$safeBr}"), $root);
            $logs[] = "$ git merge --ff-only origin/{$safeBr}\n" . ($r2['output'] ?: 'ok');
            if ($r2['ok']) {
                $after = read_local_version($versionFile, $root, $safeBr, $caps);
                $toSha = $after['sha'] ?: $fromSha;
                write_version_file($versionFile, $owner, $repo, $safeBr, $toSha, (string)$after['subject'], (string)$after['author'], (string)$after['date']);
                if (function_exists('opcache_reset')) { @opcache_reset(); $logs[] = 'PHP OPcache geleert.'; }
                append_history($historyFile, [
                    'id' => 'upd_' . base_convert((string)time(), 10, 36),
                    'at' => gmdate('c'),
                    'by' => 'Admin (PHP Git-Pull)',
                    'branch' => $safeBr,
                    'strategy' => 'git-pull',
                    'fromSha' => substr($fromSha ?: 'unknown', 0, 7),
                    'toSha' => substr($toSha, 0, 7),
                    'commitsApplied' => 1,
                    'filesChanged' => 0,
                    'stashed' => false,
                    'stashRef' => null,
                    'serverChanged' => false,
                ]);
                return [
                    'ok' => true,
                    'alreadyUpToDate' => ($fromSha !== '' && $fromSha === $toSha),
                    'branch' => $safeBr,
                    'fromSha' => $fromSha,
                    'toSha' => $toSha,
                    'changedFiles' => [],
                    'newCommits' => [['sha' => $toSha, 'shortSha' => substr($toSha, 0, 7), 'subject' => $after['subject'] ?? '', 'author' => $after['author'] ?? '', 'date' => $after['date'] ?? '']],
                    'serverChanged' => false,
                    'logs' => implode("\n\n", $logs),
                    'status' => collect_status($root, $versionFile, $historyFile, $dataDir, $owner, $repo, $safeBr, $ghToken, $ghUrl, $fileCfg, $caps, $gamePort, $updaterPort),
                ];
            }
            $logs[] = 'Git Fast-Forward nicht möglich – wechsle automatisch auf GitHub Delta-Sync …';
        }
    }

    // --- STUFE 2: GitHub Delta-Sync (lädt NUR geänderte Dateien direkt per Stream – < 5 MB RAM!) ---
    $apiBase = "https://api.github.com/repos/{$owner}/{$repo}";
    $commitRes = gh_request("{$apiBase}/commits/" . rawurlencode($branch), $ghToken);
    if (!$commitRes['ok'] || empty($commitRes['data']['sha'])) {
        json_out(502, ['ok' => false, 'error' => 'github_unreachable', 'message' => 'GitHub-Stand konnte nicht abgerufen werden: ' . ($commitRes['error'] ?? '')]);
    }
    $c = $commitRes['data'];
    $toSha = (string)$c['sha'];
    $msg = (string)($c['commit']['message'] ?? '');
    $subject = strtok($msg, "\r\n") ?: '';
    $author = (string)($c['commit']['author']['name'] ?? ($c['author']['login'] ?? 'GitHub'));
    $date = (string)($c['commit']['author']['date'] ?? gmdate('c'));

    if ($fromSha !== '' && ($fromSha === $toSha || strpos($toSha, $fromSha) === 0)) {
        return [
            'ok' => true,
            'alreadyUpToDate' => true,
            'branch' => $branch,
            'fromSha' => $fromSha,
            'toSha' => $toSha,
            'changedFiles' => [],
            'newCommits' => [],
            'serverChanged' => false,
            'logs' => 'Bereits auf dem neuesten GitHub-Stand (' . substr($toSha, 0, 7) . ').',
            'status' => collect_status($root, $versionFile, $historyFile, $dataDir, $owner, $repo, $branch, $ghToken, $ghUrl, $fileCfg, $caps, $gamePort, $updaterPort),
        ];
    }

    if ($fromSha !== '') {
        $cmp = gh_request("{$apiBase}/compare/" . rawurlencode($fromSha) . '...' . rawurlencode($toSha), $ghToken, 30);
        if ($cmp['ok'] && is_array($cmp['data']) && !empty($cmp['data']['files']) && count($cmp['data']['files']) <= 280) {
            $files = $cmp['data']['files'];
            $commits = is_array($cmp['data']['commits'] ?? null) ? $cmp['data']['commits'] : [];
            $logs[] = 'Methode: GitHub Delta-Sync (' . count($files) . ' geänderte Datei(en), RAM-sparend ohne 200-MB-ZIP)';

            $updated = 0;
            $removed = 0;
            $skipped = 0;
            $changedList = [];

            foreach ($files as $f) {
                $rel = ltrim(str_replace('\\', '/', (string)($f['filename'] ?? '')), '/');
                $st = (string)($f['status'] ?? 'modified');
                if ($rel === '' || is_protected_path($rel)) {
                    $skipped++;
                    continue;
                }
                $dest = $root . '/' . $rel;

                if ($st === 'removed') {
                    if (is_file($dest)) @unlink($dest);
                    $removed++;
                    $changedList[] = ['code' => 'D', 'kind' => 'removed', 'filename' => $rel];
                    continue;
                }

                if ($st === 'renamed' && !empty($f['previous_filename'])) {
                    $prevRel = ltrim(str_replace('\\', '/', (string)$f['previous_filename']), '/');
                    if ($prevRel !== '' && !is_protected_path($prevRel) && is_file($root . '/' . $prevRel)) {
                        @unlink($root . '/' . $prevRel);
                    }
                }

                // Direkter Raw-Download der einzelnen Datei auf Disk
                $rawUrl = !empty($f['raw_url'])
                    ? (string)$f['raw_url']
                    : "https://raw.githubusercontent.com/{$owner}/{$repo}/{$toSha}/" . implode('/', array_map('rawurlencode', explode('/', $rel)));
                $dl = download_to_file($rawUrl, $dest, $ghToken, 45);
                if (!$dl['ok']) {
                    json_out(502, [
                        'ok' => false,
                        'error' => 'delta_file_failed',
                        'message' => "Fehler beim Laden von {$rel}: " . ($dl['error'] ?? ''),
                        'logs' => implode("\n", $logs),
                    ]);
                }
                $updated++;
                $changedList[] = ['code' => $st === 'added' ? 'A' : 'M', 'kind' => $st, 'filename' => $rel];
            }

            write_version_file($versionFile, $owner, $repo, $branch, $toSha, $subject, $author, $date);
            if (function_exists('opcache_reset')) { @opcache_reset(); $logs[] = 'PHP OPcache geleert.'; }
            $logs[] = "Fertig: {$updated} Datei(en) aktualisiert, {$removed} entfernt, {$skipped} geschützte Datei(en) belassen.";

            append_history($historyFile, [
                'id' => 'upd_' . base_convert((string)time(), 10, 36),
                'at' => gmdate('c'),
                'by' => 'Admin (PHP Delta-Sync)',
                'branch' => $branch,
                'strategy' => 'delta-sync',
                'fromSha' => substr($fromSha, 0, 7),
                'toSha' => substr($toSha, 0, 7),
                'commitsApplied' => max(1, count($commits)),
                'filesChanged' => $updated + $removed,
                'stashed' => false,
                'stashRef' => null,
                'serverChanged' => false,
            ]);

            return [
                'ok' => true,
                'alreadyUpToDate' => false,
                'branch' => $branch,
                'fromSha' => $fromSha,
                'toSha' => $toSha,
                'stashed' => false,
                'stashRef' => null,
                'changedFiles' => $changedList,
                'newCommits' => array_map(fn($cc) => [
                    'sha' => $cc['sha'] ?? '',
                    'shortSha' => substr((string)($cc['sha'] ?? ''), 0, 7),
                    'subject' => strtok((string)($cc['commit']['message'] ?? ''), "\r\n") ?: '',
                    'author' => $cc['commit']['author']['name'] ?? 'GitHub',
                    'date' => $cc['commit']['author']['date'] ?? '',
                ], array_reverse(array_slice($commits, -40))),
                'serverChanged' => false,
                'logs' => implode("\n", $logs),
                'status' => collect_status($root, $versionFile, $historyFile, $dataDir, $owner, $repo, $branch, $ghToken, $ghUrl, $fileCfg, $caps, $gamePort, $updaterPort),
            ];
        }
    }

    // --- STUFE 3: Streaming-ZIP-Fallback (direkt auf Disk gestreamt, kein RAM-Overflow) ---
    if (!$caps['zipAvailable']) {
        json_out(500, ['ok' => false, 'error' => 'no_zip', 'message' => 'Delta-Sync nicht anwendbar und PHP ZipArchive fehlt.']);
    }
    $zipUrl = "{$apiBase}/zipball/" . rawurlencode($branch);
    $tmpBase = sys_get_temp_dir() . '/vaelith_upd_' . bin2hex(random_bytes(6));
    $zipPath = $tmpBase . '.zip';
    $extractDir = $tmpBase . '_dir';
    $logs[] = 'Methode: Streaming-ZIP-Archiv (direkt auf Festplatte)';

    $dl = download_to_file($zipUrl, $zipPath, $ghToken, 150);
    if (!$dl['ok']) {
        @unlink($zipPath);
        json_out(502, ['ok' => false, 'error' => 'zip_download_failed', 'message' => 'GitHub-ZIP-Download fehlgeschlagen: ' . ($dl['error'] ?? '')]);
    }

    try {
        $zip = new ZipArchive();
        if ($zip->open($zipPath) !== true) throw new RuntimeException('ZIP-Archiv konnte nicht geöffnet werden.');
        @mkdir($extractDir, 0755, true);
        if (!$zip->extractTo($extractDir)) { $zip->close(); throw new RuntimeException('ZIP konnte nicht entpackt werden.'); }
        $zip->close();

        $entries = array_values(array_filter(scandir($extractDir) ?: [], fn($x) => $x !== '.' && $x !== '..'));
        $srcRoot = (count($entries) === 1 && is_dir($extractDir . '/' . $entries[0])) ? $extractDir . '/' . $entries[0] : $extractDir;

        $copied = 0;
        $changedList = [];
        $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($srcRoot, RecursiveDirectoryIterator::SKIP_DOTS), RecursiveIteratorIterator::SELF_FIRST);
        foreach ($it as $item) {
            $rel = ltrim(str_replace('\\', '/', substr($item->getPathname(), strlen($srcRoot))), '/');
            if ($rel === '' || is_protected_path($rel)) continue;
            $dest = $root . '/' . $rel;
            if ($item->isDir()) { if (!is_dir($dest)) @mkdir($dest, 0755, true); }
            else {
                $parent = dirname($dest);
                if (!is_dir($parent)) @mkdir($parent, 0755, true);
                if (!is_file($dest) || filesize($dest) !== $item->getSize() || @md5_file($dest) !== @md5_file($item->getPathname())) {
                    @copy($item->getPathname(), $dest);
                    $copied++;
                    if (count($changedList) < 150) $changedList[] = ['code' => 'M', 'kind' => 'modified', 'filename' => $rel];
                }
            }
        }
        write_version_file($versionFile, $owner, $repo, $branch, $toSha, $subject, $author, $date);
        if (function_exists('opcache_reset')) @opcache_reset();
        $logs[] = "{$copied} Datei(en) aus ZIP aktualisiert.";
        append_history($historyFile, [
            'id' => 'upd_' . base_convert((string)time(), 10, 36),
            'at' => gmdate('c'),
            'by' => 'Admin (PHP Stream-ZIP)',
            'branch' => $branch,
            'strategy' => 'zip-stream',
            'fromSha' => substr($fromSha ?: 'unknown', 0, 7),
            'toSha' => substr($toSha, 0, 7),
            'commitsApplied' => 1,
            'filesChanged' => $copied,
            'stashed' => false,
            'stashRef' => null,
            'serverChanged' => false,
        ]);
        return [
            'ok' => true,
            'alreadyUpToDate' => false,
            'branch' => $branch,
            'fromSha' => $fromSha,
            'toSha' => $toSha,
            'changedFiles' => $changedList,
            'newCommits' => [['sha' => $toSha, 'shortSha' => substr($toSha, 0, 7), 'subject' => $subject, 'author' => $author, 'date' => $date]],
            'serverChanged' => false,
            'logs' => implode("\n", $logs),
            'status' => collect_status($root, $versionFile, $historyFile, $dataDir, $owner, $repo, $branch, $ghToken, $ghUrl, $fileCfg, $caps, $gamePort, $updaterPort),
        ];
    } finally {
        @unlink($zipPath);
        if (is_dir($extractDir)) {
            $ri = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($extractDir, RecursiveDirectoryIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST);
            foreach ($ri as $f) { if ($f->isDir()) @rmdir($f->getPathname()); else @unlink($f->getPathname()); }
            @rmdir($extractDir);
        }
    }
}

// ---------------------------------------------------------------------------
// 8. ROUTER
// ---------------------------------------------------------------------------
$action = strtolower(trim((string)($_GET['action'] ?? 'status')));
$method = strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET'));
$CAPS = detect_capabilities($ROOT, $ENV);

if ($action === 'health' && $method === 'GET') {
    $gameProbe = probe_local_port($GAME_PORT, '/api/health');
    $updProbe = probe_local_port($UPDATER_PORT, '/health');
    json_out(200, [
        'ok' => true,
        'service' => 'vaelith-php-updater',
        'phpVersion' => PHP_VERSION,
        'zipAvailable' => $CAPS['zipAvailable'],
        'writable' => $CAPS['writable'],
        'execAvailable' => $CAPS['execAvailable'],
        'gitAvailable' => $CAPS['gitAvailable'],
        'gitVersion' => $CAPS['gitVersion'],
        'hasGitDir' => $CAPS['hasGitDir'],
        'nodeAvailable' => $CAPS['nodeAvailable'],
        'nodeVersion' => $CAPS['nodeVersion'],
        'canStartNode' => $CAPS['execAvailable'] && $CAPS['nodeAvailable'],
        'gameNodeOnline' => $gameProbe['online'],
        'gameNodePid' => $gameProbe['data']['pid'] ?? null,
        'updaterNodeOnline' => $updProbe['online'],
        'updaterNodePid' => $updProbe['data']['pid'] ?? null,
        'tokenRequired' => $UPDATER_TOKEN !== '',
        'time' => gmdate('c'),
    ]);
}

if ($action === 'status' && $method === 'GET') {
    assert_authorized(false, $UPDATER_TOKEN);
    json_out(200, collect_status($ROOT, $VERSION_FILE, $HISTORY_FILE, $DATA_DIR, $GITHUB_OWNER, $GITHUB_REPO, $GITHUB_BRANCH, $GITHUB_TOKEN, $GITHUB_URL, $FILE_CFG, $CAPS, $GAME_PORT, $UPDATER_PORT));
}

if ($action === 'fetch' && $method === 'POST') {
    assert_authorized(true, $UPDATER_TOKEN);
    json_out(200, collect_status($ROOT, $VERSION_FILE, $HISTORY_FILE, $DATA_DIR, $GITHUB_OWNER, $GITHUB_REPO, $GITHUB_BRANCH, $GITHUB_TOKEN, $GITHUB_URL, $FILE_CFG, $CAPS, $GAME_PORT, $UPDATER_PORT));
}

if ($action === 'update' && $method === 'POST') {
    assert_authorized(true, $UPDATER_TOKEN);
    json_out(200, perform_smart_update($ROOT, $VERSION_FILE, $HISTORY_FILE, $DATA_DIR, $GITHUB_OWNER, $GITHUB_REPO, $GITHUB_BRANCH, $GITHUB_TOKEN, $GITHUB_URL, $FILE_CFG, $CAPS, $GAME_PORT, $UPDATER_PORT));
}

if ($action === 'reload' && $method === 'POST') {
    assert_authorized(true, $UPDATER_TOKEN);
    $cleared = function_exists('opcache_reset') ? @opcache_reset() : false;
    json_out(200, [
        'ok' => true,
        'reloadedAt' => gmdate('c'),
        'message' => $cleared ? 'PHP OPcache erfolgreich geleert.' : 'Webhosting-Status geprüft (kein OPcache aktiv).',
    ]);
}

if ($action === 'start-node' && $method === 'POST') {
    assert_authorized(true, $UPDATER_TOKEN);
    $res = start_node_service('game', $ROOT, $DATA_DIR, $CAPS, $GAME_PORT);
    json_out($res['ok'] ? 200 : 409, $res);
}

if ($action === 'stop-node' && $method === 'POST') {
    assert_authorized(true, $UPDATER_TOKEN);
    $res = stop_node_service('game', $ROOT, $DATA_DIR, $CAPS, $GAME_PORT);
    json_out($res['ok'] ? 200 : 409, $res);
}

if ($action === 'start-updater' && $method === 'POST') {
    assert_authorized(true, $UPDATER_TOKEN);
    $res = start_node_service('updater', $ROOT, $DATA_DIR, $CAPS, $UPDATER_PORT);
    json_out($res['ok'] ? 200 : 409, $res);
}

if ($action === 'stop-updater' && $method === 'POST') {
    assert_authorized(true, $UPDATER_TOKEN);
    $res = stop_node_service('updater', $ROOT, $DATA_DIR, $CAPS, $UPDATER_PORT);
    json_out($res['ok'] ? 200 : 409, $res);
}

json_out(404, ['ok' => false, 'error' => 'unknown_action', 'message' => 'Unbekannte Aktion.']);
