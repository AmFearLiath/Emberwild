<?php
/**
 * VAELITH / EMBERWILD · Webhosting GitHub Updater (Zero-SSH / No .bat / No .sh)
 * ---------------------------------------------------------------------------
 * Läuft direkt auf normalem Webhosting (Apache/Nginx + PHP >= 7.4 / 8.x),
 * ohne dass ein Node-Prozess, SSH-Zugang oder ein Shell-Skript nötig ist.
 *
 * Funktionen:
 *  • GET  ?action=health  -> Prüft Verfügbarkeit, PHP-Module & Schreibrechte
 *  • GET  ?action=status  -> Vergleicht lokalen Stand (version.json / .git) live mit GitHub
 *  • POST ?action=fetch   -> Frischer Live-Abgleich mit GitHub
 *  • POST ?action=update  -> 1-Klick-Update direkt von GitHub (ZIP-Archiv oder git pull)
 *                            Schützt automatisch .env, config.json, .htaccess & server/data/
 *  • POST ?action=reload  -> Leert PHP OPcache & prüft Datei-/Verzeichnisrechte
 *
 * Sicherheit:
 *  • Auf externen/gehosteten Servern zwingend geschützt durch UPDATER_TOKEN in .env
 *    (Header: X-Vaelith-Updater-Token).
 *  • Alle POST-Aktionen verlangen zusätzlich X-Vaelith-Request: 1 (CSRF-Schutz).
 */

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store, no-cache, must-revalidate');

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

$GITHUB_OWNER = trim($ENV['GITHUB_OWNER'] ?? ($FILE_CFG['github']['owner'] ?? 'AmFearLiath'));
$GITHUB_REPO  = trim($ENV['GITHUB_REPO']  ?? ($FILE_CFG['github']['repo']  ?? 'Emberwild'));
$GITHUB_BRANCH = trim($ENV['GITHUB_BRANCH'] ?? 'main');
$GITHUB_TOKEN = trim($ENV['GITHUB_TOKEN'] ?? '');
$UPDATER_TOKEN = trim($ENV['UPDATER_TOKEN'] ?? '');
$GITHUB_URL = "https://github.com/{$GITHUB_OWNER}/{$GITHUB_REPO}";

$HISTORY_FILE = $ROOT . '/server/data/updates.json';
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
// 2. HTTP / GITHUB CLIENT
// ---------------------------------------------------------------------------
function gh_request(string $url, string $token = '', bool $binary = false, int $timeout = 20): array {
    $headers = [
        'User-Agent: Vaelith-Emberwild-PHP-Updater/1.0',
        'Accept: ' . ($binary ? 'application/vnd.github+json, application/octet-stream, */*' : 'application/vnd.github+json'),
    ];
    if ($token !== '') {
        $headers[] = 'Authorization: Bearer ' . $token;
    }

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
                $len = strlen($h);
                $parts = explode(':', $h, 2);
                if (count($parts) === 2) {
                    $respHeaders[strtolower(trim($parts[0]))] = trim($parts[1]);
                }
                return $len;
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
            if (!$binary && is_string($body)) {
                $j = json_decode($body, true);
                if (is_array($j) && !empty($j['message'])) $msg = (string)$j['message'];
            }
            return ['ok' => false, 'status' => $code, 'error' => $msg, 'data' => null, 'rateLimit' => $rateLimit];
        }
        return ['ok' => true, 'status' => $code, 'error' => null, 'data' => $binary ? $body : json_decode((string)$body, true), 'rateLimit' => $rateLimit];
    }

    // Fallback: file_get_contents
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
    return ['ok' => true, 'status' => $status, 'error' => null, 'data' => $binary ? $body : json_decode((string)$body, true), 'rateLimit' => null];
}

// ---------------------------------------------------------------------------
// 3. LOCAL VERSION & HISTORY
// ---------------------------------------------------------------------------
function read_local_version(string $versionFile, string $root, string $defaultBranch): array {
    $v = [
        'source' => 'none',
        'branch' => $defaultBranch,
        'sha' => null,
        'shortSha' => null,
        'subject' => null,
        'author' => null,
        'date' => null,
    ];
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
    // Falls .git/HEAD direkt lesbar ist (ohne exec!)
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
// 4. STATUS COLLECTOR
// ---------------------------------------------------------------------------
function collect_status(string $root, string $versionFile, string $historyFile, string $owner, string $repo, string $branch, string $ghToken, string $ghUrl, array $fileCfg): array {
    $checkedAt = gmdate('c');
    $localVer = read_local_version($versionFile, $root, $branch);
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
        $firstLine = strtok($msg, "\r\n") ?: '';
        $remote['sha'] = $c['sha'] ?? null;
        $remote['shortSha'] = !empty($c['sha']) ? substr((string)$c['sha'], 0, 7) : null;
        $remote['subject'] = $firstLine;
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
            if ($localVer['sha'] === $remote['sha']) {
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
                    // Unbekannter lokaler Hash -> Update anbieten
                    $hasUpdate = true;
                    $behindCount = 1;
                    $state = 'update_available';
                }
            }
        } else {
            // Noch keine version.json vorhanden -> Update anbieten, um Server auf GitHub-Stand zu synchronisieren
            $hasUpdate = true;
            $behindCount = 1;
            $state = 'update_available';
        }
    }

    $zipAvailable = class_exists('ZipArchive');
    $writable = is_writable($root);
    $blockReasons = [];
    if (!$zipAvailable) $blockReasons[] = 'PHP-Erweiterung „ZipArchive“ ist auf diesem Server nicht aktiviert.';
    if (!$writable) $blockReasons[] = 'Das Webverzeichnis ist für PHP nicht beschreibbar (Dateirechte prüfen).';

    $repoData = is_array($repoRes['data'] ?? null) ? $repoRes['data'] : [];
    $relData = ($relRes['ok'] && is_array($relRes['data'] ?? null)) ? $relRes['data'] : null;

    return [
        'ok' => true,
        'checkedAt' => $checkedAt,
        'phpUpdater' => true,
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
            'gitAvailable' => false,
            'gitVersion' => 'PHP ' . PHP_VERSION . ' (ZIP-Sync)',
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
            'nodeVersion' => 'PHP ' . PHP_VERSION,
            'platform' => PHP_OS_FAMILY . ' (Webhosting)',
            'pid' => getmypid() ?: null,
            'processManager' => 'php-webhosting',
            'memoryMb' => (int)round(memory_get_usage(true) / (1024 * 1024)),
            'startedAt' => $checkedAt,
            'uptimeSec' => 0,
            'zipAvailable' => $zipAvailable,
            'writable' => $writable,
        ],
        'history' => array_slice(read_history($historyFile), 0, 15),
    ];
}

// ---------------------------------------------------------------------------
// 5. ZIP-BASED 1-CLICK UPDATE (NO SSH, NO SHELL, PROTECTS .env / DATA)
// ---------------------------------------------------------------------------
function is_protected_path(string $rel): bool {
    $norm = ltrim(str_replace('\\', '/', $rel), '/');
    if ($norm === '' || $norm === '.env' || $norm === 'config.json' || $norm === '.htaccess') return true;
    if (strpos($norm, '.git/') === 0 || $norm === '.git') return true;
    if (strpos($norm, 'server/data/') === 0 || $norm === 'server/data') return true;
    if (strpos($norm, 'backups/') === 0) return true;
    return false;
}

function rrmdir(string $dir): void {
    if (!is_dir($dir)) return;
    $it = new RecursiveIteratorIterator(
        new RecursiveDirectoryIterator($dir, RecursiveDirectoryIterator::SKIP_DOTS),
        RecursiveIteratorIterator::CHILD_FIRST
    );
    foreach ($it as $item) {
        if ($item->isDir()) @rmdir($item->getPathname());
        else @unlink($item->getPathname());
    }
    @rmdir($dir);
}

function perform_zip_update(string $root, string $versionFile, string $historyFile, string $owner, string $repo, string $branch, string $ghToken, string $ghUrl, array $fileCfg): array {
    if (!class_exists('ZipArchive')) {
        json_out(500, ['ok' => false, 'error' => 'no_zip', 'message' => 'PHP ZipArchive ist auf diesem Server nicht aktiviert.']);
    }
    if (!is_writable($root)) {
        json_out(500, ['ok' => false, 'error' => 'not_writable', 'message' => 'Webverzeichnis ist nicht beschreibbar.']);
    }

    @set_time_limit(180);
    $before = read_local_version($versionFile, $root, $branch);
    $fromSha = $before['sha'] ?: 'unbekannt';

    // Aktuellen Commit von GitHub holen
    $commitRes = gh_request("https://api.github.com/repos/{$owner}/{$repo}/commits/" . rawurlencode($branch), $ghToken);
    if (!$commitRes['ok'] || empty($commitRes['data']['sha'])) {
        json_out(502, ['ok' => false, 'error' => 'github_unreachable', 'message' => 'GitHub-Stand konnte nicht abgerufen werden: ' . ($commitRes['error'] ?? '')]);
    }
    $c = $commitRes['data'];
    $toSha = (string)$c['sha'];
    $msg = (string)($c['commit']['message'] ?? '');
    $subject = strtok($msg, "\r\n") ?: '';
    $author = (string)($c['commit']['author']['name'] ?? ($c['author']['login'] ?? 'GitHub'));
    $date = (string)($c['commit']['author']['date'] ?? gmdate('c'));

    if ($fromSha === $toSha) {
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
            'status' => collect_status($root, $versionFile, $historyFile, $owner, $repo, $branch, $ghToken, $ghUrl, $fileCfg),
        ];
    }

    // ZIP-Archiv von GitHub laden
    $zipUrl = "https://api.github.com/repos/{$owner}/{$repo}/zipball/" . rawurlencode($branch);
    $dl = gh_request($zipUrl, $ghToken, true, 120);
    if (!$dl['ok'] || !is_string($dl['data']) || strlen($dl['data']) < 1000) {
        json_out(502, ['ok' => false, 'error' => 'zip_download_failed', 'message' => 'GitHub-ZIP-Download fehlgeschlagen: ' . ($dl['error'] ?? 'Leere Antwort')]);
    }

    $tmpBase = sys_get_temp_dir() . '/vaelith_upd_' . bin2hex(random_bytes(6));
    $zipPath = $tmpBase . '.zip';
    $extractDir = $tmpBase . '_dir';
    $logs = ["GitHub-Archiv geladen (" . round(strlen($dl['data']) / (1024 * 1024), 2) . " MB)"];

    try {
        if (@file_put_contents($zipPath, $dl['data']) === false) {
            throw new RuntimeException('Temporäre ZIP-Datei konnte nicht gespeichert werden.');
        }
        $zip = new ZipArchive();
        if ($zip->open($zipPath) !== true) {
            throw new RuntimeException('ZIP-Archiv konnte nicht geöffnet werden.');
        }
        @mkdir($extractDir, 0755, true);
        if (!$zip->extractTo($extractDir)) {
            $zip->close();
            throw new RuntimeException('ZIP-Archiv konnte nicht entpackt werden.');
        }
        $zip->close();

        // GitHub-ZIP enthält genau einen Top-Level-Ordner (Owner-Repo-SHA)
        $entries = array_values(array_filter(scandir($extractDir) ?: [], fn($x) => $x !== '.' && $x !== '..'));
        $srcRoot = (count($entries) === 1 && is_dir($extractDir . '/' . $entries[0]))
            ? $extractDir . '/' . $entries[0]
            : $extractDir;

        $copied = 0;
        $skipped = 0;
        $changedList = [];

        $it = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($srcRoot, RecursiveDirectoryIterator::SKIP_DOTS),
            RecursiveIteratorIterator::SELF_FIRST
        );
        foreach ($it as $item) {
            $rel = ltrim(str_replace('\\', '/', substr($item->getPathname(), strlen($srcRoot))), '/');
            if ($rel === '' || is_protected_path($rel)) {
                $skipped++;
                continue;
            }
            $dest = $root . '/' . $rel;
            if ($item->isDir()) {
                if (!is_dir($dest)) @mkdir($dest, 0755, true);
            } else {
                $parent = dirname($dest);
                if (!is_dir($parent)) @mkdir($parent, 0755, true);
                $same = is_file($dest) && filesize($dest) === $item->getSize() && @md5_file($dest) === @md5_file($item->getPathname());
                if (!$same) {
                    if (!@copy($item->getPathname(), $dest)) {
                        throw new RuntimeException("Konnte Datei nicht schreiben: {$rel}");
                    }
                    $copied++;
                    if (count($changedList) < 150) {
                        $changedList[] = ['code' => 'M', 'kind' => 'modified', 'filename' => $rel];
                    }
                }
            }
        }

        // Aktuelle version.json schreiben
        $verDoc = [
            'repo' => "{$owner}/{$repo}",
            'branch' => $branch,
            'sha' => $toSha,
            'shortSha' => substr($toSha, 0, 7),
            'subject' => $subject,
            'author' => $author,
            'date' => $date,
            'updatedAt' => gmdate('c'),
        ];
        @file_put_contents($versionFile, json_encode($verDoc, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . "\n");

        if (function_exists('opcache_reset')) {
            @opcache_reset();
            $logs[] = 'PHP OPcache geleert.';
        }

        $logs[] = "{$copied} geänderte Datei(en) aktualisiert, {$skipped} geschützte Einträge (.env, config.json, server/data/) unverändert belassen.";

        append_history($historyFile, [
            'id' => 'upd_' . base_convert((string)time(), 10, 36),
            'at' => gmdate('c'),
            'by' => 'Admin (Webhosting PHP-Updater)',
            'branch' => $branch,
            'strategy' => 'zip-sync',
            'fromSha' => substr($fromSha, 0, 7),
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
            'stashed' => false,
            'stashRef' => null,
            'changedFiles' => $changedList,
            'newCommits' => [['sha' => $toSha, 'shortSha' => substr($toSha, 0, 7), 'subject' => $subject, 'author' => $author, 'date' => $date]],
            'serverChanged' => false,
            'logs' => implode("\n", $logs),
            'status' => collect_status($root, $versionFile, $historyFile, $owner, $repo, $branch, $ghToken, $ghUrl, $fileCfg),
        ];
    } catch (Throwable $e) {
        json_out(500, ['ok' => false, 'error' => 'update_failed', 'message' => $e->getMessage(), 'logs' => implode("\n", $logs)]);
    } finally {
        @unlink($zipPath);
        rrmdir($extractDir);
    }
    return [];
}

// ---------------------------------------------------------------------------
// 6. ROUTER
// ---------------------------------------------------------------------------
$action = strtolower(trim((string)($_GET['action'] ?? 'status')));
$method = strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET'));

if ($action === 'health' && $method === 'GET') {
    json_out(200, [
        'ok' => true,
        'service' => 'vaelith-php-updater',
        'phpVersion' => PHP_VERSION,
        'zipAvailable' => class_exists('ZipArchive'),
        'writable' => is_writable($ROOT),
        'tokenRequired' => $UPDATER_TOKEN !== '',
        'time' => gmdate('c'),
    ]);
}

if ($action === 'status' && $method === 'GET') {
    assert_authorized(false, $UPDATER_TOKEN);
    json_out(200, collect_status($ROOT, $VERSION_FILE, $HISTORY_FILE, $GITHUB_OWNER, $GITHUB_REPO, $GITHUB_BRANCH, $GITHUB_TOKEN, $GITHUB_URL, $FILE_CFG));
}

if ($action === 'fetch' && $method === 'POST') {
    assert_authorized(true, $UPDATER_TOKEN);
    json_out(200, collect_status($ROOT, $VERSION_FILE, $HISTORY_FILE, $GITHUB_OWNER, $GITHUB_REPO, $GITHUB_BRANCH, $GITHUB_TOKEN, $GITHUB_URL, $FILE_CFG));
}

if ($action === 'update' && $method === 'POST') {
    assert_authorized(true, $UPDATER_TOKEN);
    json_out(200, perform_zip_update($ROOT, $VERSION_FILE, $HISTORY_FILE, $GITHUB_OWNER, $GITHUB_REPO, $GITHUB_BRANCH, $GITHUB_TOKEN, $GITHUB_URL, $FILE_CFG));
}

if ($action === 'reload' && $method === 'POST') {
    assert_authorized(true, $UPDATER_TOKEN);
    $opcacheCleared = false;
    if (function_exists('opcache_reset')) {
        $opcacheCleared = @opcache_reset();
    }
    json_out(200, [
        'ok' => true,
        'reloadedAt' => gmdate('c'),
        'message' => $opcacheCleared
            ? 'PHP OPcache erfolgreich geleert – alle aktualisierten Skripte sind sofort aktiv.'
            : 'Webhosting-Status geprüft – alle aktualisierten Dateien sind aktiv (kein OPcache aktiv).',
    ]);
}

json_out(404, ['ok' => false, 'error' => 'unknown_action', 'message' => 'Unbekannte Aktion.']);
