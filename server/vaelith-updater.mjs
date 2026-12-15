#!/usr/bin/env node
/**
 * VAELITH / EMBERWILD · Standalone GitHub Update & Service Control Server
 * ---------------------------------------------------------------------------
 * Läuft unabhängig vom Spiel- und Portal-Server auf einem eigenen Port
 * (Standard: 127.0.0.1:8090, konfigurierbar über UPDATER_PORT / UPDATER_HOST).
 *
 * Vorteile:
 *  • Läuft parallel zu python tools/serve.py (Port 8000), vaelith-server.mjs
 *    oder jedem beliebigen Webserver (Nginx/Apache).
 *  • Bleibt auch dann online, wenn der Spiel-/Portal-Server neu gestartet wird.
 *  • Zero-Dependency Node.js (>= 18), kein npm install nötig.
 *
 * Sicherheit:
 *  • Standardmäßig nur an 127.0.0.1 gebunden.
 *  • Alle POST-Aktionen verlangen den Header `X-Vaelith-Request: 1`.
 *  • Wenn `UPDATER_TOKEN` in .env gesetzt ist (empfohlen für gehostete Server),
 *    wird auf allen Anfragen `X-Vaelith-Updater-Token` geprüft.
 *  • Externe (nicht-localhost) Anfragen werden ohne gesetztes `UPDATER_TOKEN`
 *    grundsätzlich abgelehnt.
 *
 * Start:  node server/vaelith-updater.mjs   (oder start-updater.bat / start-updater.sh)
 */

import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(__dirname, 'data');
const HISTORY_FILE = path.join(DATA_DIR, 'updates.json');
const STARTED_AT = new Date().toISOString();

function loadEnvFile(file) {
  const out = {};
  try {
    const text = fs.readFileSync(file, 'utf8');
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq <= 0) continue;
      out[line.slice(0, eq).trim()] = line.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
    }
  } catch { /* optional */ }
  return out;
}

const ENV = { ...loadEnvFile(path.join(ROOT, '.env')), ...process.env };
let FILE_CONFIG = {};
try { FILE_CONFIG = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8')); } catch { /* optional */ }

const UPDATER_PORT = Number(ENV.UPDATER_PORT || 8090);
const UPDATER_HOST = ENV.UPDATER_HOST || '127.0.0.1';
const GAME_PORT = Number(ENV.PORTAL_PORT || ENV.WEB_PORT || 8000);
const UPDATER_TOKEN = (ENV.UPDATER_TOKEN || '').trim();
const PUBLIC_ORIGIN = (ENV.PORTAL_PUBLIC_URL || '').replace(/\/$/, '');
const EXTRA_ORIGINS = String(ENV.UPDATER_ALLOWED_ORIGINS || '').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);

const GITHUB_OWNER = (ENV.GITHUB_OWNER || FILE_CONFIG.github?.owner || 'AmFearLiath').trim();
const GITHUB_REPO = (ENV.GITHUB_REPO || FILE_CONFIG.github?.repo || 'Emberwild').trim();
const GITHUB_TOKEN = (ENV.GITHUB_TOKEN || '').trim();
const GITHUB_URL = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}`;

function detectProcessManager() {
  if (process.env.pm_id !== undefined || process.env.PM2_HOME) return 'pm2';
  if (process.env.INVOCATION_ID || process.env.SYSTEMD_EXEC_PID) return 'systemd';
  if (fs.existsSync('/.dockerenv')) return 'docker';
  return 'direct';
}
const PROCESS_MANAGER = detectProcessManager();

class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function isLocalIp(addr) {
  const a = String(addr || '');
  return a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
}

function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(origin)) return true;
  if (PUBLIC_ORIGIN && origin.toLowerCase() === PUBLIC_ORIGIN.toLowerCase()) return true;
  if (EXTRA_ORIGINS.some((o) => o.toLowerCase() === origin.toLowerCase())) return true;
  return false;
}

function applyCors(req, res) {
  const origin = req.headers.origin;
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  if (origin && isAllowedOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Vaelith-Request, X-Vaelith-Updater-Token');
  }
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

async function readJsonBody(req, limit = 16_000) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > limit) throw new HttpError(413, 'payload_too_large', 'Anfrage zu groß.');
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString('utf8').trim();
  if (!text) return {};
  try { return JSON.parse(text); } catch { throw new HttpError(400, 'invalid_json', 'Ungültiges JSON.'); }
}

function assertAuthorized(req, { requireMutationHeader = false } = {}) {
  const origin = req.headers.origin;
  if (origin && !isAllowedOrigin(origin)) {
    throw new HttpError(403, 'origin_denied', `Ursprung ${origin} nicht erlaubt.`);
  }
  if (requireMutationHeader && req.headers['x-vaelith-request'] !== '1') {
    throw new HttpError(403, 'csrf', 'Fehlender Sicherheits-Header (X-Vaelith-Request).');
  }
  const remoteIsLocal = isLocalIp(req.socket.remoteAddress);
  const supplied = String(req.headers['x-vaelith-updater-token'] || '').trim();

  if (UPDATER_TOKEN) {
    const a = Buffer.from(supplied);
    const b = Buffer.from(UPDATER_TOKEN);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new HttpError(401, 'updater_token_required', 'Gültiger Updater-Token erforderlich (UPDATER_TOKEN in .env).');
    }
  } else if (!remoteIsLocal) {
    throw new HttpError(403, 'token_not_configured', 'Für externe Zugriffe muss UPDATER_TOKEN in der .env gesetzt sein.');
  }
}

// ============================================================================
// HISTORY STORAGE
// ============================================================================
function readHistory() {
  try {
    const j = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf8'));
    return Array.isArray(j?.history) ? j.history : [];
  } catch {
    return [];
  }
}

async function appendHistory(entry) {
  const list = readHistory();
  list.unshift(entry);
  const payload = JSON.stringify({ history: list.slice(0, 30) }, null, 2);
  await fsp.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${HISTORY_FILE}.${process.pid}.tmp`;
  await fsp.writeFile(tmp, payload, 'utf8');
  await fsp.rename(tmp, HISTORY_FILE);
}

// ============================================================================
// GIT & GITHUB HELPERS
// ============================================================================
let updateRunning = false;

function safeBranchName(name) {
  const b = String(name || '').trim();
  if (!b || b === 'HEAD' || b.startsWith('-') || b.includes('..') || !/^[a-zA-Z0-9._/-]{1,80}$/.test(b)) return null;
  return b;
}

async function runGit(args, { timeoutMs = 25_000 } = {}) {
  try {
    const { stdout, stderr } = await execFileAsync('git', args, {
      cwd: ROOT,
      timeout: timeoutMs,
      maxBuffer: 8 * 1024 * 1024,
      windowsHide: true,
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C' },
    });
    return { ok: true, stdout: String(stdout || '').trim(), stderr: String(stderr || '').trim(), code: 0 };
  } catch (err) {
    return {
      ok: false,
      stdout: String(err.stdout || '').trim(),
      stderr: String(err.stderr || err.message || '').trim(),
      code: typeof err.code === 'number' ? err.code : 1,
    };
  }
}

function parseGitLog(raw) {
  if (!raw) return [];
  return raw.split(/\r?\n/).filter(Boolean).map((line) => {
    const [sha, shortSha, subject, author, date] = line.split('\x1f');
    return {
      sha: sha || '',
      shortSha: shortSha || (sha || '').slice(0, 7),
      subject: subject || '',
      author: author || 'Unbekannt',
      date: date || null,
      htmlUrl: sha ? `${GITHUB_URL}/commit/${sha}` : GITHUB_URL,
    };
  });
}

function parseNameStatus(raw) {
  if (!raw) return [];
  return raw.split(/\r?\n/).filter(Boolean).slice(0, 200).map((line) => {
    const parts = line.split('\t');
    const code = (parts[0] || '').trim();
    const file = parts.length >= 3 ? `${parts[1]} → ${parts[2]}` : (parts[1] || line);
    const kind = code.startsWith('A') ? 'added' : code.startsWith('D') ? 'removed' : code.startsWith('R') ? 'renamed' : 'modified';
    return { code, kind, filename: file };
  });
}

async function githubApiFetch(apiPath) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const headers = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'Vaelith-Emberwild-Updater/1.0',
      'X-GitHub-Api-Version': '2022-11-28',
    };
    if (GITHUB_TOKEN) headers.Authorization = `Bearer ${GITHUB_TOKEN}`;
    const res = await fetch(`https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}${apiPath}`, {
      headers,
      signal: controller.signal,
    });
    const rateLimit = {
      limit: Number(res.headers.get('x-ratelimit-limit') || 0) || null,
      remaining: res.headers.get('x-ratelimit-remaining') != null ? Number(res.headers.get('x-ratelimit-remaining')) : null,
      resetAt: res.headers.get('x-ratelimit-reset') ? new Date(Number(res.headers.get('x-ratelimit-reset')) * 1000).toISOString() : null,
    };
    if (!res.ok) {
      let msg = `GitHub API HTTP ${res.status}`;
      try { const j = await res.json(); if (j?.message) msg = j.message; } catch { /* ignore */ }
      return { ok: false, status: res.status, error: msg, data: null, rateLimit };
    }
    return { ok: true, status: res.status, error: null, data: await res.json(), rateLimit };
  } catch (err) {
    return { ok: false, status: 0, error: err?.name === 'AbortError' ? 'Zeitüberschreitung bei GitHub.' : (err?.message || 'Netzwerkfehler'), data: null, rateLimit: null };
  } finally {
    clearTimeout(timer);
  }
}

async function probeGameServer() {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), 1800);
  try {
    const res = await fetch(`http://127.0.0.1:${GAME_PORT}/api/health`, { signal: controller.signal });
    if (res.ok) {
      const j = await res.json();
      return { reachable: true, type: 'vaelith-node', port: GAME_PORT, pid: j.pid || null, uptimeSec: j.uptimeSec ?? null, processManager: j.processManager || null };
    }
    // Port responds with 404 -> static server (e.g. python tools/serve.py)
    return { reachable: true, type: 'static-http', port: GAME_PORT, pid: null, uptimeSec: null, processManager: null };
  } catch {
    return { reachable: false, type: 'offline', port: GAME_PORT, pid: null, uptimeSec: null, processManager: null };
  } finally {
    clearTimeout(t);
  }
}

async function collectStatus({ doFetch = false } = {}) {
  const checkedAt = new Date().toISOString();
  const gitVer = await runGit(['--version']);
  const gitAvailable = gitVer.ok;
  let fetchResult = null;

  const local = {
    gitAvailable,
    gitVersion: gitVer.ok ? gitVer.stdout : null,
    isRepo: false,
    branch: null,
    detached: false,
    sha: null,
    shortSha: null,
    subject: null,
    author: null,
    date: null,
    remoteUrl: null,
    dirtyFiles: [],
    stashList: [],
    branches: [],
    recentCommits: [],
  };

  const tracking = { ref: null, exists: false, sha: null, shortSha: null, aheadCount: 0, behindCount: 0 };
  let localPendingCommits = [];
  let localPendingFiles = [];
  let unpushedCommits = [];

  if (gitAvailable) {
    const inside = await runGit(['rev-parse', '--is-inside-work-tree']);
    if (inside.ok && inside.stdout === 'true') {
      local.isRepo = true;
      const br = await runGit(['rev-parse', '--abbrev-ref', 'HEAD']);
      local.branch = br.ok ? br.stdout : null;
      local.detached = local.branch === 'HEAD';

      if (doFetch) {
        const safeBr = safeBranchName(local.branch);
        const args = safeBr ? ['fetch', '--prune', 'origin', safeBr] : ['fetch', '--prune', 'origin'];
        const fr = await runGit(args, { timeoutMs: 30_000 });
        fetchResult = { ok: fr.ok, output: [fr.stdout, fr.stderr].filter(Boolean).join('\n') || (fr.ok ? 'Abgleich erfolgreich.' : 'git fetch fehlgeschlagen.') };
      }

      const [headLog, remoteUrl, porcelain, stashRes, branchList, recentRes] = await Promise.all([
        runGit(['log', '-1', '--format=%H%x1f%h%x1f%s%x1f%an%x1f%aI']),
        runGit(['remote', 'get-url', 'origin']),
        runGit(['status', '--porcelain=v1']),
        runGit(['stash', 'list', '--format=%gd%x1f%gs%x1f%ci']),
        runGit(['branch', '--format=%(refname:short)']),
        runGit(['log', '-n', '15', '--format=%H%x1f%h%x1f%s%x1f%an%x1f%aI']),
      ]);

      const parsedHead = parseGitLog(headLog.stdout)[0];
      if (parsedHead) {
        local.sha = parsedHead.sha;
        local.shortSha = parsedHead.shortSha;
        local.subject = parsedHead.subject;
        local.author = parsedHead.author;
        local.date = parsedHead.date;
      }
      local.remoteUrl = remoteUrl.ok ? remoteUrl.stdout : null;
      local.dirtyFiles = porcelain.ok && porcelain.stdout
        ? porcelain.stdout.split(/\r?\n/).filter(Boolean).map((l) => ({ code: l.slice(0, 2).trim() || 'M', path: l.slice(3).trim() }))
        : [];
      local.stashList = stashRes.ok && stashRes.stdout
        ? stashRes.stdout.split(/\r?\n/).filter(Boolean).slice(0, 12).map((l) => {
            const [ref, msg, date] = l.split('\x1f');
            return { ref, message: msg || '', date: date || null };
          })
        : [];
      local.branches = branchList.ok && branchList.stdout ? branchList.stdout.split(/\r?\n/).filter(Boolean) : [];
      local.recentCommits = recentRes.ok ? parseGitLog(recentRes.stdout) : [];

      const safeBr = safeBranchName(local.branch);
      if (safeBr) {
        const ref = `origin/${safeBr}`;
        const refCheck = await runGit(['rev-parse', '--verify', ref]);
        if (refCheck.ok && refCheck.stdout) {
          tracking.ref = ref;
          tracking.exists = true;
          tracking.sha = refCheck.stdout;
          tracking.shortSha = refCheck.stdout.slice(0, 7);
          const counts = await runGit(['rev-list', '--left-right', '--count', `HEAD...${ref}`]);
          if (counts.ok && counts.stdout) {
            const [ahead, behind] = counts.stdout.split(/\s+/).map((n) => Number(n) || 0);
            tracking.aheadCount = ahead;
            tracking.behindCount = behind;
          }
          if (tracking.behindCount > 0) {
            const [pLog, pDiff] = await Promise.all([
              runGit(['log', `HEAD..${ref}`, '-n', '40', '--format=%H%x1f%h%x1f%s%x1f%an%x1f%aI']),
              runGit(['diff', '--name-status', `HEAD..${ref}`]),
            ]);
            localPendingCommits = parseGitLog(pLog.stdout);
            localPendingFiles = parseNameStatus(pDiff.stdout);
          }
          if (tracking.aheadCount > 0) {
            const aLog = await runGit(['log', `${ref}..HEAD`, '-n', '25', '--format=%H%x1f%h%x1f%s%x1f%an%x1f%aI']);
            unpushedCommits = parseGitLog(aLog.stdout);
          }
        }
      }
    }
  }

  const targetBranch = safeBranchName(local.branch) || 'main';
  const [repoRes, branchCommitRes, releaseRes, gameServer] = await Promise.all([
    githubApiFetch(''),
    githubApiFetch(`/commits/${encodeURIComponent(targetBranch)}`),
    githubApiFetch('/releases/latest'),
    probeGameServer(),
  ]);

  let activeCommitRes = branchCommitRes;
  let remoteBranchUsed = targetBranch;
  if (!branchCommitRes.ok && repoRes.ok && repoRes.data?.default_branch && repoRes.data.default_branch !== targetBranch) {
    remoteBranchUsed = repoRes.data.default_branch;
    activeCommitRes = await githubApiFetch(`/commits/${encodeURIComponent(remoteBranchUsed)}`);
  }

  const rateLimit = activeCommitRes.rateLimit || repoRes.rateLimit || null;
  const ghError = !activeCommitRes.ok ? activeCommitRes.error : (!repoRes.ok ? repoRes.error : null);

  const remote = {
    reachable: activeCommitRes.ok,
    error: ghError,
    branch: remoteBranchUsed,
    sha: null,
    shortSha: null,
    subject: null,
    message: null,
    author: null,
    authorLogin: null,
    authorAvatar: null,
    date: null,
    htmlUrl: `${GITHUB_URL}/tree/${encodeURIComponent(remoteBranchUsed)}`,
    commitsUrl: `${GITHUB_URL}/commits/${encodeURIComponent(remoteBranchUsed)}`,
  };

  if (activeCommitRes.ok && activeCommitRes.data) {
    const c = activeCommitRes.data;
    const msg = String(c.commit?.message || '');
    remote.sha = c.sha || null;
    remote.shortSha = (c.sha || '').slice(0, 7) || null;
    remote.subject = msg.split(/\r?\n/)[0] || '';
    remote.message = msg;
    remote.author = c.commit?.author?.name || c.author?.login || 'Unbekannt';
    remote.authorLogin = c.author?.login || null;
    remote.authorAvatar = c.author?.avatar_url || null;
    remote.date = c.commit?.author?.date || c.commit?.committer?.date || null;
    remote.htmlUrl = c.html_url || `${GITHUB_URL}/commit/${c.sha}`;
  }

  let remoteIsAncestorOfHead = false;
  let remoteNewerThanTracking = false;
  if (local.isRepo && remote.sha) {
    if (local.sha && remote.sha === local.sha) remoteIsAncestorOfHead = true;
    else {
      const anc = await runGit(['merge-base', '--is-ancestor', remote.sha, 'HEAD']);
      remoteIsAncestorOfHead = anc.ok;
    }
    if (tracking.sha && remote.sha !== tracking.sha) remoteNewerThanTracking = true;
  }

  let pendingCommits = localPendingCommits;
  let pendingFiles = localPendingFiles;
  let compareUrl = local.sha && remote.sha ? `${GITHUB_URL}/compare/${local.shortSha}...${remote.shortSha}` : `${GITHUB_URL}/commits/${encodeURIComponent(remoteBranchUsed)}`;
  let githubBehindEstimate = tracking.behindCount;

  if (remote.reachable && remote.sha && local.sha && remote.sha !== local.sha && !remoteIsAncestorOfHead) {
    const cmp = await githubApiFetch(`/compare/${encodeURIComponent(local.sha)}...${encodeURIComponent(remote.sha)}`);
    if (cmp.ok && cmp.data) {
      compareUrl = cmp.data.html_url || compareUrl;
      if (Array.isArray(cmp.data.commits) && cmp.data.commits.length) {
        pendingCommits = cmp.data.commits.slice(-40).reverse().map((c) => ({
          sha: c.sha,
          shortSha: (c.sha || '').slice(0, 7),
          subject: String(c.commit?.message || '').split(/\r?\n/)[0],
          author: c.commit?.author?.name || c.author?.login || 'Unbekannt',
          authorAvatar: c.author?.avatar_url || null,
          date: c.commit?.author?.date || null,
          htmlUrl: c.html_url || `${GITHUB_URL}/commit/${c.sha}`,
        }));
        githubBehindEstimate = Math.max(githubBehindEstimate, cmp.data.ahead_by || pendingCommits.length);
      }
      if (Array.isArray(cmp.data.files) && cmp.data.files.length) {
        pendingFiles = cmp.data.files.slice(0, 200).map((f) => ({
          code: f.status === 'added' ? 'A' : f.status === 'removed' ? 'D' : f.status === 'renamed' ? 'R' : 'M',
          kind: f.status || 'modified',
          filename: f.filename,
          additions: f.additions || 0,
          deletions: f.deletions || 0,
        }));
      }
    }
  }

  const remoteHasUnseenCommit = !!(remote.reachable && remote.sha && local.sha && remote.sha !== local.sha && !remoteIsAncestorOfHead);
  const behindTotal = Math.max(tracking.behindCount, remoteHasUnseenCommit ? Math.max(1, githubBehindEstimate) : 0);
  const aheadTotal = tracking.aheadCount;
  const hasUpdate = behindTotal > 0;

  let state = 'unknown';
  if (!local.isRepo) state = 'no_git';
  else if (hasUpdate && aheadTotal > 0) state = 'diverged';
  else if (hasUpdate) state = 'update_available';
  else if (aheadTotal > 0) state = 'ahead';
  else if (local.sha && (remote.sha === local.sha || remoteIsAncestorOfHead || (tracking.exists && tracking.behindCount === 0))) state = 'up_to_date';

  const blockReasons = [];
  if (!local.gitAvailable) blockReasons.push('Git ist auf diesem System nicht installiert.');
  if (local.gitAvailable && !local.isRepo) blockReasons.push('Projektverzeichnis ist kein Git-Repository.');
  if (local.detached) blockReasons.push('Detached HEAD – bitte auf einen Branch wechseln.');

  return {
    ok: true,
    checkedAt,
    standaloneUpdater: true,
    updaterPort: UPDATER_PORT,
    state,
    hasUpdate,
    behindCount: behindTotal,
    aheadCount: aheadTotal,
    remoteNewerThanTracking,
    canAutoUpdate: blockReasons.length === 0,
    blockReasons,
    updateRunning,
    compareUrl,
    fetchResult,
    repo: {
      owner: GITHUB_OWNER,
      name: GITHUB_REPO,
      fullName: `${GITHUB_OWNER}/${GITHUB_REPO}`,
      url: GITHUB_URL,
      defaultBranch: repoRes.data?.default_branch || 'main',
      description: repoRes.data?.description || '',
      stars: repoRes.data?.stargazers_count ?? null,
      openIssues: repoRes.data?.open_issues_count ?? null,
      pushedAt: repoRes.data?.pushed_at || null,
      visibility: repoRes.data?.private ? 'private' : 'public',
      tokenConfigured: !!GITHUB_TOKEN,
    },
    local,
    remote,
    tracking,
    release: releaseRes.ok && releaseRes.data ? {
      tagName: releaseRes.data.tag_name,
      name: releaseRes.data.name || releaseRes.data.tag_name,
      publishedAt: releaseRes.data.published_at || null,
      htmlUrl: releaseRes.data.html_url || `${GITHUB_URL}/releases`,
      notes: String(releaseRes.data.body || '').slice(0, 1200),
    } : null,
    pendingCommits,
    pendingFiles,
    unpushedCommits,
    rateLimit,
    gameServer,
    runtime: {
      appVersion: FILE_CONFIG.version || '2.0.0-dev',
      nodeVersion: process.version,
      platform: `${process.platform} (${process.arch})`,
      pid: process.pid,
      port: UPDATER_PORT,
      processManager: PROCESS_MANAGER,
      memoryMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
      startedAt: STARTED_AT,
      uptimeSec: Math.floor(process.uptime()),
    },
    history: readHistory().slice(0, 15),
  };
}

async function performUpdate({ autoStash = true, strategy = 'ff-only', actor = 'Admin (Update-Server)' }) {
  if (updateRunning) throw new HttpError(409, 'update_in_progress', 'Es läuft bereits ein Update.');
  updateRunning = true;
  const logs = [];
  let stashed = false;
  let stashRef = null;

  try {
    const brRes = await runGit(['rev-parse', '--abbrev-ref', 'HEAD']);
    const branch = safeBranchName(brRes.stdout);
    if (!branch) throw new HttpError(409, 'invalid_branch', 'Aktualisierung auf detached HEAD nicht möglich.');

    const fromSha = (await runGit(['rev-parse', 'HEAD'])).stdout;
    const isDirty = !!((await runGit(['status', '--porcelain=v1'])).stdout);
    if (isDirty) {
      if (!autoStash) throw new HttpError(409, 'dirty_worktree', 'Lokale Änderungen vorhanden. Aktiviere Auto-Stash oder bereinige das Arbeitsverzeichnis.');
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const stashOut = await runGit(['stash', 'push', '-u', '-m', `vaelith-auto-update-${stamp}`]);
      logs.push(`$ git stash push -u\n${stashOut.stdout || stashOut.stderr || 'ok'}`);
      if (!stashOut.ok) throw new HttpError(500, 'stash_failed', stashOut.stderr || 'git stash fehlgeschlagen.');
      stashed = true;
      stashRef = (await runGit(['stash', 'list', '-n', '1', '--format=%gd'])).stdout || 'stash@{0}';
    }

    const fetchRes = await runGit(['fetch', '--prune', 'origin', branch], { timeoutMs: 35_000 });
    logs.push(`$ git fetch --prune origin ${branch}\n${fetchRes.stdout || fetchRes.stderr || 'ok'}`);
    if (!fetchRes.ok) throw new HttpError(502, 'fetch_failed', fetchRes.stderr || 'git fetch fehlgeschlagen.');

    const [ahead, behind] = ((await runGit(['rev-list', '--left-right', '--count', `HEAD...origin/${branch}`])).stdout || '0 0').split(/\s+/).map((n) => Number(n) || 0);
    if (behind === 0) {
      if (stashed) { await runGit(['stash', 'pop']); stashed = false; stashRef = null; }
      return { ok: true, alreadyUpToDate: true, branch, fromSha, toSha: fromSha, stashed, stashRef, changedFiles: [], newCommits: [], serverChanged: false, logs: logs.join('\n\n'), status: await collectStatus({ doFetch: false }) };
    }

    const mode = strategy === 'merge' ? 'merge' : 'ff-only';
    if (mode === 'ff-only' && ahead > 0) {
      if (stashed) { await runGit(['stash', 'pop']); stashed = false; stashRef = null; }
      throw new HttpError(409, 'diverged_branch', `Lokal ${ahead} Commit(s) voraus und ${behind} hinter GitHub. Bitte „Merge“ als Strategie wählen.`);
    }

    const pullArgs = mode === 'merge' ? ['merge', '--no-edit', `origin/${branch}`] : ['merge', '--ff-only', `origin/${branch}`];
    const pullRes = await runGit(pullArgs, { timeoutMs: 45_000 });
    logs.push(`$ git ${pullArgs.join(' ')}\n${pullRes.stdout || pullRes.stderr || 'ok'}`);
    if (!pullRes.ok) {
      if (mode === 'merge') await runGit(['merge', '--abort']);
      throw new HttpError(409, 'merge_conflict', `Merge abgebrochen: ${pullRes.stderr || pullRes.stdout}`);
    }

    const toSha = (await runGit(['rev-parse', 'HEAD'])).stdout;
    const [diffRes, newCommitsRes] = await Promise.all([
      runGit(['diff', '--name-status', `${fromSha}..${toSha}`]),
      runGit(['log', `${fromSha}..${toSha}`, '-n', '40', '--format=%H%x1f%h%x1f%s%x1f%an%x1f%aI']),
    ]);
    const changedFiles = parseNameStatus(diffRes.stdout);
    const newCommits = parseGitLog(newCommitsRes.stdout);
    const serverChanged = changedFiles.some((f) => /^(server\/|package\.json)/.test(f.filename));

    await appendHistory({
      id: `upd_${Date.now().toString(36)}`,
      at: new Date().toISOString(),
      by: actor,
      branch,
      strategy: mode,
      fromSha: fromSha.slice(0, 7),
      toSha: toSha.slice(0, 7),
      commitsApplied: newCommits.length,
      filesChanged: changedFiles.length,
      stashed,
      stashRef,
      serverChanged,
    });

    return {
      ok: true,
      alreadyUpToDate: false,
      branch,
      fromSha,
      toSha,
      stashed,
      stashRef,
      changedFiles,
      newCommits,
      serverChanged,
      logs: logs.join('\n\n'),
      status: await collectStatus({ doFetch: false }),
    };
  } finally {
    updateRunning = false;
  }
}

async function restartGameService() {
  // Optional: expliziter PM2- oder systemd-Dienstname aus .env (sicher über execFile ohne Shell)
  const pm2Name = (ENV.UPDATER_PM2_GAME_NAME || '').trim();
  const systemdUnit = (ENV.UPDATER_SYSTEMD_GAME_UNIT || '').trim();

  if (pm2Name && /^[a-zA-Z0-9._-]{1,64}$/.test(pm2Name)) {
    const cmd = process.platform === 'win32' ? 'pm2.cmd' : 'pm2';
    const { stdout, stderr } = await execFileAsync(cmd, ['restart', pm2Name], { cwd: ROOT, timeout: 20_000, windowsHide: true });
    return { ok: true, mode: 'pm2', message: `PM2-Dienst „${pm2Name}“ neu gestartet.`, output: (stdout || stderr || '').trim() };
  }

  if (systemdUnit && /^[a-zA-Z0-9._@-]{1,80}$/.test(systemdUnit)) {
    const { stdout, stderr } = await execFileAsync('systemctl', ['restart', systemdUnit], { cwd: ROOT, timeout: 20_000 });
    return { ok: true, mode: 'systemd', message: `systemd-Dienst „${systemdUnit}“ neu gestartet.`, output: (stdout || stderr || '').trim() };
  }

  // Fallback: prüfe laufenden Spielserver auf GAME_PORT
  const gs = await probeGameServer();
  if (gs.type === 'vaelith-node' && gs.pid) {
    try { process.kill(gs.pid, 'SIGTERM'); } catch { /* ignore */ }
    if (gs.processManager && gs.processManager !== 'direct') {
      return { ok: true, mode: gs.processManager, message: `Vaelith-Server (PID ${gs.pid}) beendet – ${gs.processManager} startet ihn neu.` };
    }
    const child = spawn(process.execPath, [path.join(ROOT, 'server', 'vaelith-server.mjs')], {
      cwd: ROOT,
      detached: true,
      stdio: 'inherit',
      env: { ...process.env, VAELITH_RESTART_DELAY_MS: '800' },
    });
    child.unref();
    return { ok: true, mode: 'direct-respawn', message: `Vaelith-Server (alt PID ${gs.pid}) wird auf Port ${GAME_PORT} neu gestartet.` };
  }

  if (gs.type === 'offline') {
    const child = spawn(process.execPath, [path.join(ROOT, 'server', 'vaelith-server.mjs')], {
      cwd: ROOT,
      detached: true,
      stdio: 'inherit',
      env: { ...process.env },
    });
    child.unref();
    return { ok: true, mode: 'direct-start', message: `Vaelith-Server wurde auf Port ${GAME_PORT} gestartet.` };
  }

  return {
    ok: false,
    mode: gs.type,
    message: `Auf Port ${GAME_PORT} läuft aktuell ein statischer Server (${gs.type}). Konfiguriere UPDATER_PM2_GAME_NAME oder UPDATER_SYSTEMD_GAME_UNIT in .env oder starte das Spiel über vaelith-server.mjs.`,
  };
}

// ============================================================================
// HTTP SERVER
// ============================================================================
const server = http.createServer(async (req, res) => {
  applyCors(req, res);
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  // Unterstützt sowohl direkten Aufruf (/github/status) als auch Reverse-Proxy-Präfix (/updater/github/status)
  const p = url.pathname.replace(/^\/updater(?=\/|$)/, '') || '/';
  const m = req.method;

  try {
    if (p === '/health' && m === 'GET') {
      const gameServer = await probeGameServer();
      return sendJson(res, 200, {
        ok: true,
        service: 'vaelith-updater',
        startedAt: STARTED_AT,
        pid: process.pid,
        port: UPDATER_PORT,
        uptimeSec: Math.floor(process.uptime()),
        processManager: PROCESS_MANAGER,
        tokenRequired: !!UPDATER_TOKEN,
        gameServer,
      });
    }

    if (p === '/github/status' && m === 'GET') {
      assertAuthorized(req);
      const doFetch = url.searchParams.get('fetch') === '1';
      return sendJson(res, 200, await collectStatus({ doFetch }));
    }

    if (p === '/github/fetch' && m === 'POST') {
      assertAuthorized(req, { requireMutationHeader: true });
      return sendJson(res, 200, await collectStatus({ doFetch: true }));
    }

    if (p === '/github/update' && m === 'POST') {
      assertAuthorized(req, { requireMutationHeader: true });
      const body = await readJsonBody(req);
      return sendJson(res, 200, await performUpdate({
        autoStash: body.autoStash !== false,
        strategy: body.strategy === 'merge' ? 'merge' : 'ff-only',
      }));
    }

    if (p === '/github/stash-pop' && m === 'POST') {
      assertAuthorized(req, { requireMutationHeader: true });
      const pop = await runGit(['stash', 'pop']);
      if (!pop.ok) throw new HttpError(409, 'stash_pop_failed', pop.stderr || 'Stash-Wiederherstellung fehlgeschlagen.');
      return sendJson(res, 200, { ok: true, output: pop.stdout || pop.stderr || 'ok', status: await collectStatus({ doFetch: false }) });
    }

    if (p === '/service/restart-game' && m === 'POST') {
      assertAuthorized(req, { requireMutationHeader: true });
      const out = await restartGameService();
      return sendJson(res, out.ok ? 200 : 409, out);
    }

    if (p === '/service/restart-updater' && m === 'POST') {
      assertAuthorized(req, { requireMutationHeader: true });
      sendJson(res, 200, {
        ok: true,
        mode: PROCESS_MANAGER,
        pid: process.pid,
        previousStartedAt: STARTED_AT,
        message: PROCESS_MANAGER === 'direct'
          ? 'Update-Server startet sich selbst neu …'
          : `Update-Server beendet sich für Neustart über ${PROCESS_MANAGER} …`,
      });
      setTimeout(() => {
        const finish = () => {
          if (PROCESS_MANAGER === 'direct') {
            try {
              const child = spawn(process.execPath, process.argv.slice(1), {
                cwd: ROOT,
                detached: true,
                stdio: 'inherit',
                env: { ...process.env, VAELITH_RESTART_DELAY_MS: '700' },
              });
              child.unref();
            } catch (err) { console.error('[updater] respawn failed:', err); }
            process.exit(0);
          } else {
            process.exit(PROCESS_MANAGER === 'pm2' ? 0 : 75);
          }
        };
        const t = setTimeout(finish, 2000);
        t.unref();
        try {
          server.close(() => { clearTimeout(t); finish(); });
          if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
        } catch { clearTimeout(t); finish(); }
      }, 250);
      return;
    }

    throw new HttpError(404, 'not_found', 'Unbekannter Updater-Endpunkt.');
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    if (status === 500) console.error('[updater]', e);
    if (!res.headersSent) sendJson(res, status, { ok: false, error: e.code || 'server_error', message: status === 500 ? 'Interner Updater-Fehler.' : e.message });
    else res.end();
  }
});

if (process.argv.includes('--check')) {
  console.log('ok');
} else {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const delay = Math.min(5000, Math.max(0, Number(process.env.VAELITH_RESTART_DELAY_MS || 0)));
  let attempts = 0;
  const listen = () => {
    server.listen(UPDATER_PORT, UPDATER_HOST, () => {
      console.log(`\n  ✦ VAELITH Update- & Dienst-Server`);
      console.log(`  Adresse:  http://${UPDATER_HOST}:${UPDATER_PORT}`);
      console.log(`  Repo:     ${GITHUB_URL}`);
      console.log(`  Modus:    ${PROCESS_MANAGER} (PID ${process.pid})`);
      console.log(`  Schutz:   ${UPDATER_TOKEN ? 'UPDATER_TOKEN aktiv' : 'Nur localhost (127.0.0.1)'}\n`);
    });
  };
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE' && attempts < 6) {
      attempts += 1;
      setTimeout(listen, 450);
    } else {
      console.error('[updater] Start fehlgeschlagen:', err);
      process.exit(1);
    }
  });
  if (delay > 0) setTimeout(listen, delay);
  else listen();
}

export { server };
