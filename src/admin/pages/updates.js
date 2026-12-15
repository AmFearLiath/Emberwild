// GitHub Update Center: Installierten Stand mit AmFearLiath/Emberwild auf GitHub vergleichen & direkt aktualisieren.
import { el, add, clear, card, stat, button, tag, tabs, table, select, empty, ask, icon, copy, when } from '../kit.js';

const DEFAULT_OWNER = 'AmFearLiath';
const DEFAULT_REPO = 'Emberwild';
const DEFAULT_URL = `https://github.com/${DEFAULT_OWNER}/${DEFAULT_REPO}`;
const LS_UPDATER_URL = 'vaelith_updater_url';
const LS_UPDATER_TOKEN = 'vaelith_updater_token';

let _peekCache = { at: 0, data: null };

function isLocalBrowser() {
  return /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(location.hostname || '');
}

function getSavedUpdaterUrl() {
  try {
    const saved = (localStorage.getItem(LS_UPDATER_URL) || '').trim();
    if (saved) return saved.replace(/\/$/, '');
  } catch { /* ignore */ }
  return isLocalBrowser() ? 'http://127.0.0.1:8090' : `${location.origin}/updater`;
}

function getSavedUpdaterToken() {
  try { return (localStorage.getItem(LS_UPDATER_TOKEN) || '').trim(); } catch { return ''; }
}

function saveUpdaterConfig(url, token) {
  try {
    if (url && url.trim()) localStorage.setItem(LS_UPDATER_URL, url.trim().replace(/\/$/, ''));
    else localStorage.removeItem(LS_UPDATER_URL);
    if (token && token.trim()) localStorage.setItem(LS_UPDATER_TOKEN, token.trim());
    else localStorage.removeItem(LS_UPDATER_TOKEN);
  } catch { /* ignore */ }
}

function generateSecureToken() {
  const bytes = new Uint8Array(20);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `vlth_${hex}`;
}

function toast(msg) {
  let box = document.getElementById('adm-toasts');
  if (!box) {
    box = el('div', { id: 'adm-toasts' });
    document.body.append(box);
  }
  const item = el('div', { text: msg });
  box.append(item);
  setTimeout(() => item.remove(), 4200);
}

function relTime(iso) {
  if (!iso) return '–';
  const diff = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (!Number.isFinite(diff)) return when(iso);
  if (diff < 60) return 'gerade eben';
  if (diff < 3600) return `vor ${Math.floor(diff / 60)} Min.`;
  if (diff < 86400) return `vor ${Math.floor(diff / 3600)} Std.`;
  if (diff < 86400 * 30) return `vor ${Math.floor(diff / 86400)} Tg.`;
  return when(iso);
}

function fmtUptime(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m} Min.`;
}

function extLink(label, href, opts = {}) {
  return el('a', {
    class: `adm-btn${opts.quiet ? ' quiet' : ''}${opts.main ? ' main' : ''}`,
    href,
    target: '_blank',
    rel: 'noopener noreferrer',
    title: opts.title || href,
  }, opts.icon ? icon(opts.icon) : null, el('span', { text: label }));
}

function shaLink(shortSha, fullSha, href) {
  if (!shortSha) return el('span', { text: '–' });
  const a = el('a', {
    class: 'adm-upd-sha',
    href: href || (fullSha ? `${DEFAULT_URL}/commit/${fullSha}` : DEFAULT_URL),
    target: '_blank',
    rel: 'noopener noreferrer',
    title: fullSha || shortSha,
  }, el('span', { text: shortSha }));
  return a;
}

function fileTone(kind) {
  if (kind === 'added') return ['Neu', 'ok'];
  if (kind === 'removed') return ['Gelöscht', 'bad'];
  if (kind === 'renamed') return ['Umbenannt', 'if'];
  return ['Geändert', 'warn'];
}

async function apiJson(url, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  if (opts.method && opts.method !== 'GET') {
    headers['X-Vaelith-Request'] = '1';
    if (opts.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
  }
  const isExternal = /^https?:\/\//i.test(url) && !url.startsWith(location.origin);
  const res = await fetch(url, { credentials: isExternal ? 'omit' : 'same-origin', ...opts, headers });
  let payload = null;
  try { payload = await res.json(); } catch { /* ignore */ }
  return { ok: res.ok, status: res.status, data: payload };
}

function updaterHeaders() {
  const tok = getSavedUpdaterToken();
  return tok ? { 'X-Vaelith-Updater-Token': tok } : {};
}

async function probePhpUpdater(doFetch = false) {
  try {
    const url = doFetch ? 'api/github-update.php?action=fetch' : 'api/github-update.php?action=status';
    const res = await apiJson(url, {
      method: doFetch ? 'POST' : 'GET',
      body: doFetch ? '{}' : undefined,
      headers: updaterHeaders(),
    });
    // Wenn ein statischer Server (z. B. Python) die PHP-Datei als Rohtext liefert, ist res.data === null -> ignorieren!
    if (res.ok && res.data?.ok && res.data?.phpUpdater) {
      return { ok: true, mode: 'php', data: res.data };
    }
    if ((res.status === 401 || res.status === 403) && res.data && typeof res.data.error === 'string') {
      return { ok: false, authError: true, status: res.status, message: res.data.message || 'UPDATER_TOKEN erforderlich.' };
    }
  } catch { /* PHP updater not available */ }
  return null;
}

async function probeStandaloneUpdater(doFetch = false) {
  const base = getSavedUpdaterUrl();
  if (!base) return null;
  try {
    const url = doFetch ? `${base}/github/fetch` : `${base}/github/status`;
    const res = await apiJson(url, {
      method: doFetch ? 'POST' : 'GET',
      body: doFetch ? '{}' : undefined,
      headers: updaterHeaders(),
    });
    if (res.ok && res.data?.ok) return { ok: true, mode: 'standalone', base, data: res.data };
    if (res.status === 401 || res.status === 403) return { ok: false, authError: true, status: res.status, base, message: res.data?.message || 'Updater-Token erforderlich.' };
  } catch { /* standalone updater not running */ }
  return null;
}

/** Öffentlicher GitHub-Fallback (vergleicht zusätzlich automatisch mit version.json, falls vorhanden). */
async function fetchPublicGitHubFallback(reasonCode, reasonMessage) {
  const checkedAt = new Date().toISOString();
  const base = `https://api.github.com/repos/${DEFAULT_OWNER}/${DEFAULT_REPO}`;
  const ghHeaders = { Accept: 'application/vnd.github+json' };

  let repo = null;
  let commits = [];
  let release = null;
  let localVer = null;
  let ghError = null;

  try {
    const [rRepo, rCommits, rRel, rVer] = await Promise.all([
      fetch(base, { headers: ghHeaders }),
      fetch(`${base}/commits?per_page=15`, { headers: ghHeaders }),
      fetch(`${base}/releases/latest`, { headers: ghHeaders }),
      fetch('version.json', { cache: 'no-store' }).catch(() => null),
    ]);
    if (rRepo.ok) repo = await rRepo.json();
    else ghError = `GitHub API HTTP ${rRepo.status}`;
    if (rCommits.ok) commits = await rCommits.json();
    if (rRel.ok) release = await rRel.json();
    if (rVer && rVer.ok) {
      try { localVer = await rVer.json(); } catch { /* ignore */ }
    }
  } catch (e) {
    ghError = e?.message || 'GitHub nicht erreichbar';
  }

  const head = Array.isArray(commits) && commits[0] ? commits[0] : null;
  const branch = repo?.default_branch || 'main';
  const localSha = localVer?.sha || null;
  const localShort = localVer?.shortSha || (localSha ? localSha.slice(0, 7) : null);
  const remoteSha = head?.sha || null;
  const remoteShort = remoteSha ? remoteSha.slice(0, 7) : null;
  const matchesHead = !!(localShort && remoteShort && (remoteSha?.startsWith(localShort) || localSha?.startsWith(remoteShort)));
  const unseenCount = (localShort && Array.isArray(commits))
    ? (() => {
        const idx = commits.findIndex((c) => c.sha?.startsWith(localShort));
        return idx === -1 ? (matchesHead ? 0 : 1) : idx;
      })()
    : 0;
  return {
    ok: true,
    fallback: true,
    fallbackCode: reasonCode,
    fallbackReason: reasonMessage,
    checkedAt,
    state: localShort ? (matchesHead ? 'up_to_date' : 'update_available') : 'readonly',
    hasUpdate: !!(localShort && !matchesHead && remoteShort),
    behindCount: unseenCount,
    aheadCount: 0,
    canAutoUpdate: false,
    blockReasons: [reasonMessage],
    compareUrl: localShort && remoteShort ? `${DEFAULT_URL}/compare/${localShort}...${remoteShort}` : `${DEFAULT_URL}/commits/${encodeURIComponent(branch)}`,
    repo: {
      owner: DEFAULT_OWNER,
      name: DEFAULT_REPO,
      fullName: `${DEFAULT_OWNER}/${DEFAULT_REPO}`,
      url: DEFAULT_URL,
      defaultBranch: branch,
      description: repo?.description || '',
      stars: repo?.stargazers_count ?? null,
      openIssues: repo?.open_issues_count ?? null,
      pushedAt: repo?.pushed_at || null,
      visibility: repo?.private ? 'private' : 'public',
      tokenConfigured: false,
    },
    local: {
      gitAvailable: false,
      isRepo: !!localShort,
      branch: localVer?.branch || branch,
      sha: localSha,
      shortSha: localShort,
      subject: localVer?.subject || null,
      author: localVer?.author || null,
      date: localVer?.date || null,
      dirtyFiles: [],
      stashList: [],
      branches: [],
      recentCommits: [],
    },
    remote: {
      reachable: !!head,
      error: ghError,
      branch,
      sha: head?.sha || null,
      shortSha: head?.sha ? head.sha.slice(0, 7) : null,
      subject: head?.commit?.message ? String(head.commit.message).split(/\r?\n/)[0] : null,
      message: head?.commit?.message || null,
      author: head?.commit?.author?.name || head?.author?.login || null,
      authorLogin: head?.author?.login || null,
      authorAvatar: head?.author?.avatar_url || null,
      date: head?.commit?.author?.date || null,
      htmlUrl: head?.html_url || DEFAULT_URL,
      commitsUrl: `${DEFAULT_URL}/commits/${encodeURIComponent(branch)}`,
    },
    release: release ? {
      tagName: release.tag_name,
      name: release.name || release.tag_name,
      publishedAt: release.published_at || null,
      htmlUrl: release.html_url || `${DEFAULT_URL}/releases`,
      notes: String(release.body || '').slice(0, 1200),
    } : null,
    pendingCommits: Array.isArray(commits) ? commits.map((c) => ({
      sha: c.sha,
      shortSha: (c.sha || '').slice(0, 7),
      subject: String(c.commit?.message || '').split(/\r?\n/)[0],
      author: c.commit?.author?.name || c.author?.login || 'Unbekannt',
      authorAvatar: c.author?.avatar_url || null,
      date: c.commit?.author?.date || null,
      htmlUrl: c.html_url || `${DEFAULT_URL}/commit/${c.sha}`,
    })) : [],
    pendingFiles: [],
    unpushedCommits: [],
    runtime: null,
    history: [],
  };
}

/** Kurzer, gecachter Check für die Übersichtsseite (blockiert das Öffnen nicht). */
export async function peekGitHubUpdate() {
  if (_peekCache.data && Date.now() - _peekCache.at < 120_000) return _peekCache.data;
  try {
    const php = await probePhpUpdater(false);
    if (php?.ok && php.data?.ok) {
      _peekCache = { at: Date.now(), data: php.data };
      return php.data;
    }
    const standalone = await probeStandaloneUpdater(false);
    if (standalone?.ok && standalone.data?.ok) {
      _peekCache = { at: Date.now(), data: standalone.data };
      return standalone.data;
    }
    const res = await apiJson('/api/admin/github/status');
    if (res.ok && res.data?.ok) {
      _peekCache = { at: Date.now(), data: res.data };
      return res.data;
    }
  } catch { /* ignore */ }
  return null;
}

export default {
  async mount(root, ctx) {
    let alive = true;
    let status = null;
    let backendMode = 'none'; // 'php' | 'standalone' | 'integrated' | 'none'
    let activeBase = getSavedUpdaterUrl();
    let loading = true;
    let busy = false;
    let activeTab = 'pending';
    let autoStash = true;
    let strategy = 'ff-only';
    let showDirtyList = false;
    let showConnSettings = false;
    let showTokenPlain = false;
    let showUpdaterLogs = false;
    let generatedToken = '';
    let lastAction = null; // { tone: 'ok'|'warn'|'bad', title, detail, logs, serverChanged, reloadRecommended }
    let live = {
      checkedAt: null,
      php: { online: false, info: null },
      updater: { online: false, pid: null, port: 8090, uptimeSec: 0, tokenRequired: false, managed: false, logs: [] },
      node: { online: false, pid: null, uptimeSec: 0, processManager: null, canControlUpdater: false },
    };

    const refreshLiveServices = async ({ silent = true } = {}) => {
      const base = getSavedUpdaterUrl();
      const [rPhp, rUpd, rNode, rNodeUpd] = await Promise.all([
        fetch('api/github-update.php?action=health', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        base ? fetch(`${base}/health`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null) : Promise.resolve(null),
        fetch('/api/health', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        apiJson('/api/admin/updater/status').catch(() => ({ ok: false, data: null })),
      ]);

      const phpOnline = !!(rPhp && rPhp.ok && rPhp.service === 'vaelith-php-updater');
      const nodeOnline = !!(rNode && rNode.ok && rNode.server === 'vaelith-portal') || !!(phpOnline && rPhp.gameNodeOnline);
      const updOnline = !!(rUpd && rUpd.ok && rUpd.service === 'vaelith-updater') || !!(rNodeUpd.ok && rNodeUpd.data?.running) || !!(phpOnline && rPhp.updaterNodeOnline);

      live = {
        checkedAt: new Date().toISOString(),
        php: { online: phpOnline, info: phpOnline ? rPhp : null },
        updater: {
          online: updOnline,
          pid: rUpd?.pid || rNodeUpd.data?.pid || rPhp?.updaterNodePid || null,
          port: rUpd?.port || rNodeUpd.data?.port || 8090,
          uptimeSec: rUpd?.uptimeSec ?? rNodeUpd.data?.uptimeSec ?? 0,
          tokenRequired: !!(rUpd?.tokenRequired || rNodeUpd.data?.tokenRequired),
          managed: !!(rNodeUpd.ok && rNodeUpd.data?.managed),
          logs: (rNodeUpd.ok && Array.isArray(rNodeUpd.data?.logs)) ? rNodeUpd.data.logs : live.updater.logs,
        },
        node: {
          online: nodeOnline,
          pid: rNode?.pid || rPhp?.gameNodePid || null,
          uptimeSec: rNode?.uptimeSec ?? 0,
          processManager: rNode?.processManager || null,
          canControlUpdater: !!(rNodeUpd.ok && rNodeUpd.data?.ok) || !!(phpOnline && rPhp.canStartNode),
          canStartNodeViaPhp: !!(phpOnline && rPhp.canStartNode),
        },
      };

      if (alive && !silent) render();
      else if (alive) {
        const host = root.querySelector('[data-live-services]');
        if (host) {
          clear(host);
          host.append(buildLiveServiceCards());
        }
      }
    };

    const startStandaloneUpdater = async () => {
      if (busy) return;
      busy = true;
      showUpdaterLogs = true;
      renderHeaderActions();
      render();
      try {
        const usePhp = backendMode === 'php' || (live.php.online && live.node.canStartNodeViaPhp && !live.node.online);
        const res = usePhp
          ? await apiJson('api/github-update.php?action=start-updater', { method: 'POST', body: '{}', headers: updaterHeaders() })
          : await apiJson('/api/admin/updater/start', { method: 'POST', body: '{}' });
        if (res.ok && res.data?.ok) {
          if (Array.isArray(res.data.logs)) live.updater.logs = res.data.logs;
          lastAction = {
            tone: 'ok',
            title: 'Update-Server gestartet',
            detail: res.data.message || `Update-Server läuft jetzt auf Port ${res.data.port || 8090}.`,
            logs: (res.data.logs || []).join('\n'),
          };
          toast('Update-Server läuft!');
          await refreshLiveServices({ silent: true });
          await loadStatus({ doFetch: false });
          return;
        }
        lastAction = {
          tone: 'bad',
          title: 'Update-Server konnte nicht gestartet werden',
          detail: res.data?.message || `HTTP ${res.status}`,
          logs: (res.data?.logs || []).join('\n'),
        };
      } finally {
        busy = false;
        if (alive) { renderHeaderActions(); render(); }
      }
    };

    const stopStandaloneUpdater = async () => {
      if (busy) return;
      const ok = await ask('Update-Server (Port ' + (live.updater.port || 8090) + ') stoppen?', 'Der separate Update-Server wird sauber beendet. Das Spiel läuft weiter.', { yes: 'Stoppen', no: 'Abbrechen', danger: true });
      if (!ok) return;
      busy = true;
      renderHeaderActions();
      render();
      try {
        const usePhp = backendMode === 'php' || (live.php.online && live.node.canStartNodeViaPhp);
        const res = usePhp
          ? await apiJson('api/github-update.php?action=stop-updater', { method: 'POST', body: '{}', headers: updaterHeaders() })
          : await apiJson('/api/admin/updater/stop', { method: 'POST', body: '{}' });
        if (res.ok && res.data?.ok) {
          if (Array.isArray(res.data.logs)) live.updater.logs = res.data.logs;
          toast('Update-Server gestoppt.');
          await refreshLiveServices({ silent: true });
          await loadStatus({ doFetch: false });
          return;
        }
        toast(res.data?.message || 'Stoppen fehlgeschlagen.');
      } finally {
        busy = false;
        if (alive) { renderHeaderActions(); render(); }
      }
    };

    const controlNodeGameViaPhp = async (action) => {
      if (busy) return;
      if (action === 'stop') {
        const ok = await ask('Vaelith Node-Server stoppen?', 'Der Node-Hintergrunddienst wird beendet.', { yes: 'Stoppen', no: 'Abbrechen', danger: true });
        if (!ok) return;
      }
      busy = true;
      renderHeaderActions();
      render();
      try {
        const res = await apiJson(`api/github-update.php?action=${action === 'start' ? 'start-node' : 'stop-node'}`, {
          method: 'POST',
          body: '{}',
          headers: updaterHeaders(),
        });
        if (res.ok && res.data?.ok) {
          lastAction = {
            tone: 'ok',
            title: action === 'start' ? 'Vaelith Node-Server gestartet' : 'Vaelith Node-Server gestoppt',
            detail: res.data.message || 'Befehl ausgeführt.',
            logs: Array.isArray(res.data.logs) ? res.data.logs.join('\n') : '',
          };
          toast(res.data.message || 'Ausgeführt.');
        } else {
          lastAction = {
            tone: 'bad',
            title: action === 'start' ? 'Vaelith Node-Server konnte nicht gestartet werden' : 'Stoppen fehlgeschlagen',
            detail: res.data?.message || `HTTP ${res.status}`,
            logs: Array.isArray(res.data?.logs) ? res.data.logs.join('\n') : '',
          };
        }
        await refreshLiveServices({ silent: true });
      } finally {
        busy = false;
        if (alive) { renderHeaderActions(); render(); }
      }
    };

    const callBackend = (action, bodyObj = null) => {
      if (backendMode === 'php') {
        const map = {
          status: ['GET', 'api/github-update.php?action=status'],
          fetch: ['POST', 'api/github-update.php?action=fetch'],
          update: ['POST', 'api/github-update.php?action=update'],
          reload: ['POST', 'api/github-update.php?action=reload'],
        };
        const [method, url] = map[action];
        return apiJson(url, {
          method,
          headers: updaterHeaders(),
          body: method === 'POST' ? JSON.stringify(bodyObj || {}) : undefined,
        });
      }
      if (backendMode === 'standalone') {
        const map = {
          status: ['GET', `${activeBase}/github/status`],
          fetch: ['POST', `${activeBase}/github/fetch`],
          update: ['POST', `${activeBase}/github/update`],
          stashPop: ['POST', `${activeBase}/github/stash-pop`],
          restartGame: ['POST', `${activeBase}/service/restart-game`],
          restartUpdater: ['POST', `${activeBase}/service/restart-updater`],
        };
        const [method, url] = map[action];
        return apiJson(url, {
          method,
          headers: updaterHeaders(),
          body: method === 'POST' ? JSON.stringify(bodyObj || {}) : undefined,
        });
      }
      const map = {
        status: ['GET', '/api/admin/github/status'],
        fetch: ['POST', '/api/admin/github/fetch'],
        update: ['POST', '/api/admin/github/update'],
        stashPop: ['POST', '/api/admin/github/stash-pop'],
        reload: ['POST', '/api/admin/server/reload'],
        restartGame: ['POST', '/api/admin/server/restart'],
      };
      const [method, url] = map[action];
      return apiJson(url, {
        method,
        body: method === 'POST' ? JSON.stringify(bodyObj || {}) : undefined,
      });
    };

    const renderHeaderActions = () => {
      const repoUrl = status?.repo?.url || DEFAULT_URL;
      const items = [
        button(busy ? 'Prüft …' : 'GitHub prüfen', () => checkNow(true), { icon: 'refresh', disabled: busy || loading, title: 'Führt git fetch aus und vergleicht mit GitHub' }),
        extLink('GitHub öffnen', repoUrl, { icon: 'ext', quiet: true }),
      ];
      if (status?.hasUpdate && status?.canAutoUpdate && !status?.fallback) {
        items.unshift(button(
          busy ? 'Aktualisiert …' : `Update installieren (${status.behindCount})`,
          () => runUpdate(),
          { icon: 'down', main: true, disabled: busy }
        ));
      }
      ctx.actions(...items);
    };

    const loadStatus = async ({ doFetch = false } = {}) => {
      loading = !status;
      busy = true;
      renderHeaderActions();
      render();
      try {
        // 1. Zuerst Webhosting PHP-Updater (/api/github-update.php – braucht weder SSH noch .bat/.sh!) prüfen
        const php = await probePhpUpdater(doFetch);
        if (php?.ok && php.data?.ok) {
          backendMode = 'php';
          status = php.data;
          _peekCache = { at: Date.now(), data: status };
          if (!status.hasUpdate && activeTab === 'pending') activeTab = 'history';
          if (status.hasUpdate && doFetch) activeTab = 'pending';
          if (doFetch) {
            toast(status.hasUpdate
              ? `Update gefunden: ${status.behindCount} neue Commit(s) auf GitHub.`
              : 'GitHub-Prüfung abgeschlossen – alles aktuell.');
          }
          return;
        }
        if (php?.authError) {
          backendMode = 'none';
          showConnSettings = true;
          status = await fetchPublicGitHubFallback(
            'auth',
            `Webhosting PHP-Updater erkannt, aber geschützt: ${php.message}`
          );
          activeTab = 'pending';
          return;
        }

        // 2. Getrennten Update-Server (z. B. Port 8090 oder /updater) prüfen
        const standalone = await probeStandaloneUpdater(doFetch);
        if (standalone?.ok && standalone.data?.ok) {
          backendMode = 'standalone';
          activeBase = standalone.base;
          status = standalone.data;
          _peekCache = { at: Date.now(), data: status };
          if (status.state === 'diverged') strategy = 'merge';
          else if (status.state === 'update_available') strategy = 'ff-only';
          if (!status.hasUpdate && activeTab === 'pending') activeTab = 'local';
          if (status.hasUpdate && activeTab === 'local' && doFetch) activeTab = 'pending';
          if (doFetch) {
            toast(status.hasUpdate
              ? `Update gefunden: ${status.behindCount} neue Commit(s) auf GitHub.`
              : 'GitHub-Prüfung abgeschlossen – alles abgeglichen.');
          }
          return;
        }

        if (standalone?.authError) {
          backendMode = 'none';
          showConnSettings = true;
          status = await fetchPublicGitHubFallback(
            'auth',
            `Update-Server (${standalone.base}) erreichbar, aber Zugriff verweigert: ${standalone.message} Trage unten deinen UPDATER_TOKEN ein.`
          );
          activeTab = 'pending';
          return;
        }

        // 2. Fallback: integrierter Vaelith Node-Server auf demselben Origin
        const res = doFetch
          ? await apiJson('/api/admin/github/fetch', { method: 'POST', body: '{}' })
          : await apiJson('/api/admin/github/status');

        if (res.ok && res.data?.ok) {
          backendMode = 'integrated';
          status = res.data;
          _peekCache = { at: Date.now(), data: status };
          if (status.state === 'diverged') strategy = 'merge';
          else if (status.state === 'update_available') strategy = 'ff-only';
          if (!status.hasUpdate && activeTab === 'pending') activeTab = 'local';
          if (status.hasUpdate && activeTab === 'local' && doFetch) activeTab = 'pending';
          if (doFetch) {
            toast(status.hasUpdate
              ? `Update gefunden: ${status.behindCount} neue Commit(s) auf GitHub.`
              : 'GitHub-Prüfung abgeschlossen – alles abgeglichen.');
          }
        } else if (res.status === 401 || res.status === 403) {
          backendMode = 'none';
          status = await fetchPublicGitHubFallback(
            'auth',
            'Für Live-Git-Abgleich und 1-Klick-Updates melde dich als Admin an oder starte den separaten Update-Server (start-updater.bat / Port 8090).'
          );
          activeTab = 'pending';
        } else {
          backendMode = 'none';
          status = await fetchPublicGitHubFallback(
            'no_server',
            'Kein Update-Server erreichbar. Starte „start-updater.bat“ (Port 8090, läuft unabhängig neben dem Spiel!) oder „node server/vaelith-server.mjs“ für lokale Versionsprüfung und 1-Klick-Updates.'
          );
          activeTab = 'pending';
        }
      } catch {
        backendMode = 'none';
        status = await fetchPublicGitHubFallback(
          'offline',
          'Keine Verbindung zum Update-Server. Zeige öffentlichen GitHub-Stand im Lesemodus.'
        );
        activeTab = 'pending';
      } finally {
        loading = false;
        busy = false;
        if (alive) {
          renderHeaderActions();
          render();
        }
      }
    };

    const checkNow = (doFetch) => loadStatus({ doFetch });

    const runUpdate = async () => {
      if (!status || !status.hasUpdate || busy) return;
      const dirtyCount = status.local?.dirtyFiles?.length || 0;
      const modeLabel = strategy === 'merge' ? 'Merge (lokale + GitHub-Änderungen zusammenführen)' : 'Fast-Forward (sauberer Sprung auf GitHub-Stand)';
      const lines = [
        `Branch: ${status.local?.branch || 'main'}`,
        `Ausstehende Commits von GitHub: ${status.behindCount}`,
        `Methode: ${modeLabel}`,
        dirtyCount > 0
          ? (autoStash
            ? `Hinweis: ${dirtyCount} ungespeicherte lokale Datei(en) werden vorher per git stash gesichert.`
            : `Warnung: ${dirtyCount} ungespeicherte lokale Datei(en) vorhanden – automatisches Sichern ist AUS!`)
          : 'Arbeitsverzeichnis ist sauber.',
      ];

      const ok = await ask(
        'Jetzt von GitHub aktualisieren?',
        lines.join('\n'),
        { yes: 'Update starten', no: 'Abbrechen' }
      );
      if (!ok) return;

      busy = true;
      lastAction = null;
      renderHeaderActions();
      render();

      try {
        const res = await callBackend('update', { autoStash, strategy });

        if (res.ok && res.data?.ok) {
          const d = res.data;
          if (d.status) {
            status = d.status;
            _peekCache = { at: Date.now(), data: status };
          }
          if (d.alreadyUpToDate) {
            lastAction = {
              tone: 'ok',
              title: 'Bereits auf dem neuesten Stand',
              detail: 'Auf GitHub lagen keine weiteren Commits vor.',
              logs: d.logs || '',
              serverChanged: false,
              reloadRecommended: false,
            };
            toast('Bereits auf dem neuesten Stand.');
          } else {
            const cCount = d.newCommits?.length || 0;
            const fCount = d.changedFiles?.length || 0;
            const stashNote = d.stashed ? ` Lokale Änderungen wurden in ${d.stashRef || 'git stash'} gesichert.` : '';
            lastAction = {
              tone: d.serverChanged ? 'warn' : 'ok',
              title: `Erfolgreich aktualisiert (${(d.fromSha || '').slice(0, 7)} → ${(d.toSha || '').slice(0, 7)})`,
              detail: `${cCount} Commit(s) und ${fCount} geänderte Datei(en) von GitHub eingespielt.${stashNote}${d.serverChanged ? ' Server-Dateien wurden geändert – bitte den Vaelith-Server kurz neu starten.' : ''}`,
              logs: d.logs || '',
              serverChanged: !!d.serverChanged,
              reloadRecommended: true,
              changedFiles: d.changedFiles || [],
            };
            activeTab = 'history';
            toast('GitHub-Update erfolgreich eingespielt!');
          }
        } else {
          const errMsg = res.data?.message || `Update fehlgeschlagen (HTTP ${res.status}).`;
          lastAction = {
            tone: 'bad',
            title: 'Aktualisierung nicht durchgeführt',
            detail: errMsg,
            logs: res.data?.logs || '',
            serverChanged: false,
            reloadRecommended: false,
          };
          toast(errMsg);
        }
      } catch (e) {
        lastAction = {
          tone: 'bad',
          title: 'Verbindungsfehler beim Update',
          detail: e?.message || 'Der Server hat während des Updates nicht geantwortet.',
          logs: '',
          serverChanged: false,
          reloadRecommended: false,
        };
      } finally {
        busy = false;
        if (alive) {
          renderHeaderActions();
          render();
        }
      }
    };

    const popStash = async () => {
      if (busy) return;
      const ok = await ask(
        'Letzten git stash wiederherstellen?',
        'Die zuletzt automatisch gesicherten lokalen Änderungen werden wieder auf das Arbeitsverzeichnis angewendet (git stash pop).',
        { yes: 'Wiederherstellen', no: 'Abbrechen' }
      );
      if (!ok) return;
      busy = true;
      renderHeaderActions();
      render();
      try {
        const res = await callBackend('stashPop');
        if (res.ok && res.data?.ok) {
          if (res.data.status) status = res.data.status;
          lastAction = {
            tone: 'ok',
            title: 'Stash wiederhergestellt',
            detail: 'Die gesicherten Änderungen wurden zurückgespielt.',
            logs: res.data.output || '',
            serverChanged: false,
            reloadRecommended: false,
          };
          toast('Stash wiederhergestellt.');
        } else {
          lastAction = {
            tone: 'bad',
            title: 'Stash-Wiederherstellung fehlgeschlagen',
            detail: res.data?.message || 'Konflikt beim Anwenden des Stash.',
            logs: '',
          };
        }
      } finally {
        busy = false;
        if (alive) {
          renderHeaderActions();
          render();
        }
      }
    };

    const reloadServerConfig = async () => {
      if (busy) return;
      busy = true;
      renderHeaderActions();
      render();
      try {
        const res = await callBackend('reload');
        if (res.ok && res.data?.ok) {
          lastAction = {
            tone: 'ok',
            title: 'Konfiguration & Caches neu geladen',
            detail: res.data.message || 'config.json und Server-Datencache wurden ohne Neustart aktualisiert.',
            logs: '',
            serverChanged: false,
            reloadRecommended: false,
          };
          toast('Server-Caches neu geladen.');
        } else {
          toast(res.data?.message || 'Neuladen fehlgeschlagen.');
        }
      } finally {
        busy = false;
        if (alive) {
          renderHeaderActions();
          render();
        }
      }
    };

    const waitForServerBack = async (healthUrl, previousStartedAt) => {
      const deadline = Date.now() + 35_000;
      await new Promise((r) => setTimeout(r, 1200));
      while (alive && Date.now() < deadline) {
        try {
          const res = await fetch(healthUrl, { cache: 'no-store' });
          if (res.ok) {
            const j = await res.json();
            if (j?.ok && (!previousStartedAt || j.startedAt !== previousStartedAt)) {
              return { ok: true, health: j };
            }
          }
        } catch { /* server restarting */ }
        await new Promise((r) => setTimeout(r, 1100));
      }
      return { ok: false, health: null };
    };

    const restartServer = async (target = 'game') => {
      if (busy || status?.fallback) return;
      const isUpdater = target === 'updater' && backendMode === 'standalone';
      const label = isUpdater ? 'Update-Server (Port ' + (status?.updaterPort || 8090) + ')' : 'Vaelith Spiel-/Portal-Server';
      const pm = status?.runtime?.processManager || 'direct';
      const pmHint = pm === 'direct'
        ? 'Erkannter Modus: Direktbetrieb (Self-Respawn). Der Dienst startet automatisch eine neue Instanz.'
        : `Erkannter Modus: Prozess-Manager (${pm}). Der Dienst wird über ${pm} sauber neu gestartet.`;
      const ok = await ask(
        `${label} jetzt neu starten?`,
        `Laufende Verbindungen zu diesem Dienst werden kurz unterbrochen (~2–4 Sekunden).\n\n${pmHint}`,
        { yes: 'Jetzt neu starten', no: 'Abbrechen', danger: true }
      );
      if (!ok) return;

      busy = true;
      lastAction = {
        tone: 'warn',
        title: `${label} wird neu gestartet …`,
        detail: 'Sende Neustart-Signal und warte automatisch auf Rückmeldung.',
        logs: '',
        serverChanged: false,
        reloadRecommended: false,
      };
      renderHeaderActions();
      render();

      try {
        const res = await callBackend(isUpdater ? 'restartUpdater' : 'restartGame');
        if (!res.ok || !res.data?.ok) {
          lastAction = {
            tone: 'bad',
            title: 'Dienst-Neustart nicht ausgeführt',
            detail: res.data?.message || `HTTP ${res.status}`,
            logs: res.data?.output || '',
          };
          busy = false;
          if (alive) { renderHeaderActions(); render(); }
          return;
        }

        // Wenn der getrennte Update-Server den Spielserver neu startet, bleibt der Update-Server selbst online!
        if (backendMode === 'standalone' && !isUpdater) {
          lastAction = {
            tone: 'ok',
            title: 'Spiel-/Portal-Server neu gestartet',
            detail: res.data.message || 'Neustart-Befehl erfolgreich ausgeführt.',
            logs: res.data.output || '',
            reloadRecommended: true,
          };
          toast('Spielserver-Neustart ausgelöst!');
          busy = false;
          await new Promise((r) => setTimeout(r, 1200));
          if (alive) await loadStatus({ doFetch: false });
          return;
        }

        const prevStartedAt = res.data.previousStartedAt || status?.runtime?.startedAt || null;
        const healthUrl = isUpdater ? `${activeBase}/health` : '/api/health';
        lastAction = {
          tone: 'warn',
          title: `Neustart läuft – warte auf ${label} …`,
          detail: `${res.data.message || 'Dienst startet neu.'} (Vorherige PID: ${res.data.pid || '–'})`,
          logs: '',
        };
        if (alive) render();

        const back = await waitForServerBack(healthUrl, prevStartedAt);
        if (!alive) return;

        if (back.ok) {
          lastAction = {
            tone: 'ok',
            title: `${label} erfolgreich neu gestartet (PID ${back.health?.pid || '–'})`,
            detail: `Dienst ist wieder online (Modus: ${back.health?.processManager || pm}).`,
            logs: '',
            serverChanged: false,
            reloadRecommended: !isUpdater,
          };
          toast(`${label} ist wieder online!`);
          busy = false;
          await loadStatus({ doFetch: false });
          return;
        }

        lastAction = {
          tone: 'warn',
          title: 'Dienst noch nicht wieder erreichbar',
          detail: 'Falls der Dienst nicht unter systemd/PM2/Docker läuft, starte ihn kurz über die Konsole neu und klicke danach auf „GitHub prüfen“.',
          logs: '',
          reloadRecommended: true,
        };
      } catch (e) {
        lastAction = {
          tone: 'bad',
          title: 'Verbindung während des Neustarts unterbrochen',
          detail: e?.message || 'Bitte prüfe in ein paar Sekunden erneut.',
          logs: '',
          reloadRecommended: true,
        };
      } finally {
        busy = false;
        if (alive) {
          renderHeaderActions();
          render();
        }
      }
    };

    const buildHero = (s) => {
      let cls = 'adm-upd-hero';
      let badgeText = 'Unbekannt';
      let badgeTone = '';
      let headline = 'Status wird ermittelt …';
      let desc = '';

      if (s.fallback) {
        cls += ' is-ahead';
        badgeText = s.fallbackCode === 'auth' ? 'Server-Login nötig' : 'Lesemodus';
        badgeTone = 'warn';
        headline = `GitHub-Stand: ${s.repo.fullName}`;
        desc = s.fallbackReason;
      } else if (s.state === 'update_available') {
        cls += ' is-update';
        badgeText = `${s.behindCount} Update${s.behindCount === 1 ? '' : 's'} verfügbar`;
        badgeTone = 'warn';
        headline = 'Auf GitHub liegt eine neuere Version bereit';
        desc = `Dein Server läuft auf ${s.local.shortSha || '–'} (${s.local.branch || 'main'}), auf GitHub ist bereits ${s.remote.shortSha || s.tracking?.shortSha || '–'} veröffentlicht.`;
      } else if (s.state === 'diverged') {
        cls += ' is-diverged';
        badgeText = `${s.behindCount} neu · ${s.aheadCount} lokal voraus`;
        badgeTone = 'warn';
        headline = 'GitHub-Update verfügbar (abweichende Stände)';
        desc = `Auf GitHub gibt es ${s.behindCount} neue Commit(s), gleichzeitig liegen lokal ${s.aheadCount} eigene Commit(s) vor. Du kannst beide Stände unten über die Merge-Strategie zusammenführen.`;
      } else if (s.state === 'up_to_date') {
        cls += ' is-ok';
        badgeText = 'Aktuell';
        badgeTone = 'ok';
        headline = 'Deine Installation ist auf dem neuesten Stand';
        desc = `Lokal (${s.local.shortSha || '–'}) stimmt exakt mit ${s.repo.fullName} (${s.remote.branch || s.local.branch || 'main'}) überein.`;
      } else if (s.state === 'ahead') {
        cls += ' is-ahead';
        badgeText = `${s.aheadCount} Commit${s.aheadCount === 1 ? '' : 's'} voraus`;
        badgeTone = 'if';
        headline = 'Lokale Version ist neuer als GitHub';
        desc = `Du hast ${s.aheadCount} lokale Commit(s) auf „${s.local.branch}“, die noch nicht zu ${s.repo.fullName} gepusht wurden. Auf GitHub liegen aktuell keine neueren Updates vor.`;
      } else {
        badgeText = s.state === 'no_git' ? 'Kein Git-Repo' : 'Status offen';
        badgeTone = 'bad';
        headline = s.state === 'no_git' ? 'Lokales Verzeichnis ist kein Git-Repository' : 'Versionsvergleich unvollständig';
        desc = (s.blockReasons && s.blockReasons[0]) || s.remote?.error || 'Git- oder GitHub-Abgleich konnte nicht vollständig durchgeführt werden.';
      }

      const cta = el('div', { class: 'adm-upd-cta' });
      // Prominent Update Button – erscheint gezielt nur dann, wenn es tatsächlich ein Update auf GitHub gibt!
      if (s.hasUpdate && s.canAutoUpdate && !s.fallback) {
        cta.append(
          el('button', {
            type: 'button',
            class: 'adm-btn main upd-pulse',
            disabled: busy,
            onclick: () => runUpdate(),
          }, icon('down'), el('span', { text: busy ? 'Update läuft …' : `Jetzt von GitHub aktualisieren (${s.behindCount})` }))
        );
      }
      cta.append(
        button(busy ? 'Prüft …' : 'Jetzt prüfen', () => checkNow(true), { icon: 'refresh', disabled: busy }),
        s.compareUrl ? extLink('Diff auf GitHub', s.compareUrl, { icon: 'ext', quiet: true }) : null
      );

      return el('section', { class: cls },
        el('div', { class: 'adm-upd-hero-main' },
          el('h2', {}, el('span', { text: headline }), tag(badgeText, badgeTone)),
          el('p', { text: desc }),
          el('div', { class: 'adm-upd-hero-meta' },
            el('span', { text: `Repository: ${s.repo.fullName}` }),
            el('span', { text: `Zuletzt geprüft: ${when(s.checkedAt)}` }),
            s.rateLimit?.remaining != null ? el('span', { text: `GitHub API-Limit: ${s.rateLimit.remaining}/${s.rateLimit.limit}` }) : null,
            s.remoteNewerThanTracking ? tag('GitHub hat neue Commits seit letztem git fetch', 'warn') : null
          )
        ),
        cta
      );
    };

    const buildComparisonGrid = (s) => {
      const l = s.local || {};
      const r = s.remote || {};
      const rt = s.runtime;
      const dirtyCount = l.dirtyFiles?.length || 0;

      // Linke Karte: Lokal installiert
      const localCard = el('section', { class: 'adm-upd-box' },
        el('header', {},
          el('h3', { text: 'Bei dir installiert (Lokal)' }),
          l.branch ? tag(l.branch, l.detached ? 'bad' : 'fx') : tag('Nicht ermittelt', '')
        ),
        l.sha ? el('div', { class: 'adm-upd-commit' },
          el('b', { text: l.subject || '(ohne Commit-Nachricht)' }),
          el('div', { class: 'meta' },
            shaLink(l.shortSha, l.sha, `${s.repo.url}/commit/${l.sha}`),
            button('', async () => { if (await copy(l.sha)) toast(`Commit-Hash ${l.shortSha} kopiert.`); }, { icon: 'copy', quiet: true, title: 'Vollen Commit-Hash kopieren' }),
            el('span', { text: l.author || '–' }),
            el('span', { text: `${relTime(l.date)} (${when(l.date)})` })
          )
        ) : empty('Kein lokaler Git-Stand verfügbar', s.fallback ? 'Im Lesemodus ohne Server-Zugriff ist der lokale Git-Commit nicht sichtbar.' : 'Kein Git-Verlauf gefunden.'),
        el('ul', { class: 'adm-upd-kv' },
          el('li', {}, el('span', { text: 'Arbeitsverzeichnis' }), el('b', {}, dirtyCount === 0
            ? tag('Sauber (keine offenen Änderungen)', 'ok')
            : tag(`${dirtyCount} geänderte Datei${dirtyCount === 1 ? '' : 'en'}`, 'warn'))),
          el('li', {}, el('span', { text: 'Gesicherte Stashes' }), el('b', { text: l.stashList?.length ? `${l.stashList.length} Stash-Eintrag${l.stashList.length === 1 ? '' : 'e'}` : 'Keine' })),
          rt ? el('li', {}, el('span', { text: 'Spiel-/Server-Version' }), el('b', { text: `${rt.appVersion} · Node ${rt.nodeVersion}` })) : null,
          rt ? el('li', {}, el('span', { text: 'Server-Laufzeit' }), el('b', { text: `${fmtUptime(rt.uptimeSec)} (seit ${when(rt.startedAt)})` })) : null,
          l.gitVersion ? el('li', {}, el('span', { text: 'Git-Engine' }), el('b', { text: l.gitVersion })) : null
        )
      );

      // Lokale Änderungen & Stash-Aktionen
      if (dirtyCount > 0 || (l.stashList?.length > 0 && !s.fallback)) {
        const row = el('div', { class: 'row wrap' });
        if (dirtyCount > 0) {
          row.append(button(showDirtyList ? 'Geänderte Dateien ausblenden' : `${dirtyCount} lokale Änderungen anzeigen`, () => {
            showDirtyList = !showDirtyList;
            render();
          }, { quiet: true }));
        }
        if (l.stashList?.length > 0 && !s.fallback) {
          row.append(button('Letzten Stash zurückholen', () => popStash(), { icon: 'undo', disabled: busy }));
        }
        localCard.append(row);
        if (showDirtyList && dirtyCount > 0) {
          localCard.append(el('div', { class: 'adm-upd-filelist' },
            l.dirtyFiles.slice(0, 60).map((f) => el('div', { class: 'f' }, tag(f.code, f.code === '??' ? 'if' : 'warn'), el('span', { text: f.path })))
          ));
        }
      }

      // Rechte Karte: Aktuell auf GitHub
      const remoteCard = el('section', { class: 'adm-upd-box' },
        el('header', {},
          el('h3', { text: `Aktuell auf GitHub (${s.repo.name})` }),
          r.reachable ? tag(r.branch || s.repo.defaultBranch, 'ok') : tag('Nicht erreichbar', 'bad')
        ),
        r.sha ? el('div', { class: 'adm-upd-commit' },
          el('b', { text: r.subject || '(ohne Commit-Nachricht)' }),
          el('div', { class: 'meta' },
            shaLink(r.shortSha, r.sha, r.htmlUrl),
            r.authorAvatar ? el('img', { class: 'adm-upd-avatar', src: r.authorAvatar, alt: '' }) : null,
            el('span', { text: r.authorLogin ? `${r.author} (@${r.authorLogin})` : (r.author || '–') }),
            el('span', { text: `${relTime(r.date)} (${when(r.date)})` })
          )
        ) : empty('GitHub-Commit nicht geladen', r.error || 'Keine Antwort von api.github.com erhalten.'),
        s.release ? el('div', { class: 'adm-upd-release' },
          el('div', { class: 'row between wrap' },
            el('b', { text: `Neuestes Release: ${s.release.name} (${s.release.tagName})` }),
            el('span', { text: when(s.release.publishedAt) })
          ),
          s.release.notes ? el('p', { text: s.release.notes.slice(0, 260) + (s.release.notes.length > 260 ? ' …' : ''), style: 'margin-top:6px;color:var(--parch-dim)' }) : null
        ) : null,
        el('ul', { class: 'adm-upd-kv' },
          el('li', {}, el('span', { text: 'Repository' }), el('b', { text: s.repo.fullName })),
          el('li', {}, el('span', { text: 'Standard-Branch' }), el('b', { text: s.repo.defaultBranch || 'main' })),
          el('li', {}, el('span', { text: 'Letzter Push auf GitHub' }), el('b', { text: s.repo.pushedAt ? `${relTime(s.repo.pushedAt)} (${when(s.repo.pushedAt)})` : '–' })),
          s.repo.stars != null ? el('li', {}, el('span', { text: 'Sterne / Offene Issues' }), el('b', { text: `${s.repo.stars} ★ · ${s.repo.openIssues ?? 0} Issues` })) : null,
          el('li', {}, el('span', { text: 'API-Authentifizierung' }), el('b', { text: s.repo.tokenConfigured ? 'GITHUB_TOKEN aktiv (5.000/Std.)' : 'Öffentlich (60 Anfragen/Std.)' }))
        ),
        el('div', { class: 'row wrap' },
          extLink('Repository', s.repo.url, { icon: 'ext' }),
          extLink('Alle Commits', r.commitsUrl || `${s.repo.url}/commits`, { icon: 'branch', quiet: true }),
          s.release ? extLink('Releases', s.release.htmlUrl, { icon: 'scroll', quiet: true }) : null
        )
      );

      return el('div', { class: 'adm-upd-grid' }, localCard, remoteCard);
    };

    const buildUpdateOptions = (s) => {
      if (s.fallback || !s.canAutoUpdate || backendMode === 'php') return null;
      const stashCb = el('input', {
        type: 'checkbox',
        checked: autoStash,
        onchange: (e) => { autoStash = e.target.checked; },
      });
      const stratSel = select('Update-Methode', [
        ['ff-only', 'Sicher (Fast-Forward – nur wenn lokal nichts voraus ist)'],
        ['merge', 'Zusammenführen (Merge – verbindet lokale & GitHub-Commits)'],
      ], strategy, (v) => { strategy = v; });

      return el('section', { class: 'adm-upd-opts' },
        stratSel,
        el('label', { class: 'adm-upd-check' }, stashCb, el('span', { text: 'Ungespeicherte lokale Änderungen vor dem Update automatisch sichern (git stash -u)' })),
        s.hasUpdate ? button(busy ? 'Aktualisiert …' : 'Jetzt aktualisieren', () => runUpdate(), { icon: 'down', main: true, disabled: busy }) : null
      );
    };

    const buildLastActionBanner = () => {
      if (!lastAction) return null;
      return el('section', { class: `adm-upd-banner ${lastAction.tone || ''}` },
        el('div', { style: 'flex:1;min-width:240px' },
          el('b', { text: lastAction.title, style: 'display:block;color:var(--parch-bright);margin-bottom:3px' }),
          el('span', { text: lastAction.detail, style: 'color:var(--parch-dim);font-size:14px' }),
          lastAction.logs ? el('pre', { class: 'adm-upd-console', text: lastAction.logs }) : null
        ),
        el('div', { class: 'row wrap' },
          lastAction.serverChanged && !status?.fallback ? button('Vaelith-Server neu starten', () => restartServer(), { icon: 'refresh', danger: true, disabled: busy }) : null,
          lastAction.reloadRecommended ? button('Anwendung jetzt neu laden', () => location.reload(), { icon: 'refresh', main: true }) : null,
          button('Ausblenden', () => { lastAction = null; render(); }, { quiet: true })
        )
      );
    };

    const buildLiveServiceCards = () => {
      const phpCard = el('div', { class: `adm-upd-live-card${live.php.online ? ' on' : ''}` },
        el('div', {},
          el('div', { class: 'adm-upd-live-head' },
            el('span', { class: 'adm-upd-live-title' }, el('i', { class: `adm-upd-dot${live.php.online ? ' on' : ''}` }), el('span', { text: 'Webhosting PHP-Updater' })),
            tag(live.php.online ? 'Bereit' : 'Inaktiv', live.php.online ? 'ok' : '')
          ),
          el('p', {
            class: 'adm-upd-live-meta',
            text: live.php.online
              ? `PHP ${live.php.info?.phpVersion || '–'} · Git: ${live.php.info?.gitAvailable ? (live.php.info?.hasGitDir ? 'OK (git pull)' : 'Installiert (Delta-Sync)') : 'Delta-Sync'} · Node.js: ${live.php.info?.nodeAvailable ? (live.php.info?.nodeVersion || 'OK') : 'Nicht verfügbar'} · Schreibbar: ${live.php.info?.writable ? 'Ja' : 'Nein'}`
              : 'api/github-update.php – auf PHP-Webhosting (ohne .sh/SSH) automatisch bereit.',
          })
        ),
        el('div', { class: 'row wrap' },
          live.php.online ? button('OPcache leeren', () => reloadServerConfig(), { icon: 'refresh', disabled: busy }) : null,
          button('Status prüfen', () => refreshLiveServices({ silent: false }), { quiet: true, disabled: busy })
        )
      );

      const updCard = el('div', { class: `adm-upd-live-card${live.updater.online ? ' on' : ''}` },
        el('div', {},
          el('div', { class: 'adm-upd-live-head' },
            el('span', { class: 'adm-upd-live-title' }, el('i', { class: `adm-upd-dot${live.updater.online ? ' on' : ''}` }), el('span', { text: `Update-Server (Port ${live.updater.port || 8090})` })),
            tag(live.updater.online ? 'Online' : 'Offline', live.updater.online ? 'ok' : '')
          ),
          el('p', {
            class: 'adm-upd-live-meta',
            text: live.updater.online
              ? `PID ${live.updater.pid || '–'} · Laufzeit ${fmtUptime(live.updater.uptimeSec)} · ${live.updater.tokenRequired ? 'Token geschützt' : 'Nur localhost'}`
              : (live.node.canControlUpdater
                ? 'Kann direkt über den Button unten gestartet werden.'
                : 'Läuft getrennt vom Spiel. Startbar im Admin-Panel (wenn Node-Server läuft) oder per „node server/vaelith-updater.mjs“.'),
          })
        ),
        el('div', { class: 'row wrap' },
          !live.updater.online && live.node.canControlUpdater
            ? button(busy ? 'Startet …' : 'Update-Server starten', () => startStandaloneUpdater(), { icon: 'play', main: true, disabled: busy })
            : null,
          live.updater.online && live.node.canControlUpdater
            ? button('Stoppen', () => stopStandaloneUpdater(), { icon: 'close', danger: true, disabled: busy })
            : null,
          live.updater.online && backendMode === 'standalone'
            ? button('Neustarten', () => restartServer('updater'), { icon: 'refresh', disabled: busy })
            : null,
          !live.updater.online && !live.node.canControlUpdater
            ? button('Startbefehl kopieren', async () => { if (await copy('node server/vaelith-updater.mjs')) toast('Startbefehl kopiert: node server/vaelith-updater.mjs'); }, { icon: 'copy' })
            : null,
          live.updater.logs.length
            ? button(showUpdaterLogs ? 'Logs ausblenden' : `Live-Logs (${live.updater.logs.length})`, () => { showUpdaterLogs = !showUpdaterLogs; render(); }, { quiet: true })
            : null
        )
      );

      const nodeCard = el('div', { class: `adm-upd-live-card${live.node.online ? ' on' : ''}` },
        el('div', {},
          el('div', { class: 'adm-upd-live-head' },
            el('span', { class: 'adm-upd-live-title' }, el('i', { class: `adm-upd-dot${live.node.online ? ' on' : ''}` }), el('span', { text: 'Vaelith Haupt-Server' })),
            tag(live.node.online ? 'Online' : 'Offline', live.node.online ? 'ok' : '')
          ),
          el('p', {
            class: 'adm-upd-live-meta',
            text: live.node.online
              ? `PID ${live.node.pid || '–'} · Laufzeit ${fmtUptime(live.node.uptimeSec)} · Modus: ${live.node.processManager || 'direct'}`
              : (live.node.canStartNodeViaPhp
                ? `Node ${live.php.info?.nodeVersion || ''} auf dem Hosting erkannt – kann direkt gestartet werden.`
                : (live.php.online && !live.php.info?.execAvailable
                  ? 'PHP exec() ist vom Hoster deaktiviert – Node-Prozesse können hier nicht gestartet werden.'
                  : (live.php.online && !live.php.info?.nodeAvailable
                    ? 'Node.js ist auf diesem Webhosting nicht installiert (PHP-Updater übernimmt alle Updates).'
                    : 'Kein Node-Hauptserver auf diesem Origin aktiv.'))),
          })
        ),
        el('div', { class: 'row wrap' },
          !live.node.online && live.node.canStartNodeViaPhp
            ? button(busy ? 'Startet …' : 'Vaelith-Server starten', () => controlNodeGameViaPhp('start'), { icon: 'play', main: true, disabled: busy })
            : null,
          live.node.online && live.node.canStartNodeViaPhp && backendMode === 'php'
            ? button('Stoppen', () => controlNodeGameViaPhp('stop'), { icon: 'close', danger: true, disabled: busy })
            : null,
          live.node.online && !status?.fallback && backendMode !== 'php'
            ? button('Server neu starten', () => restartServer('game'), { icon: 'pulse', danger: true, disabled: busy })
            : null,
          backendMode === 'integrated'
            ? button('Caches neu laden', () => reloadServerConfig(), { icon: 'refresh', disabled: busy })
            : null
        )
      );

      return el('div', {},
        el('div', { class: 'adm-upd-live-grid' }, phpCard, updCard, nodeCard),
        showUpdaterLogs && live.updater.logs.length
          ? el('pre', { class: 'adm-upd-console', text: live.updater.logs.join('\n') })
          : null
      );
    };

    const buildServicesCard = (s) => {
      const rt = s.runtime;
      const pmLabels = {
        pm2: 'PM2 Prozess-Manager',
        systemd: 'systemd Dienst',
        docker: 'Docker Container',
        direct: 'Direktbetrieb (Self-Respawn)',
        'php-webhosting': 'Webhosting PHP-Updater (ohne SSH / ohne .sh)',
      };
      const pmLabel = pmLabels[rt?.processManager] || rt?.processManager || 'Direktbetrieb';

      const connToggle = button(
        showConnSettings ? 'Einrichtung & Token ausblenden' : 'Token-Generator & Verbindung',
        () => { showConnSettings = !showConnSettings; render(); },
        { quiet: true }
      );

      let connBox = null;
      if (showConnSettings || s.fallback) {
        const currentTok = generatedToken || getSavedUpdaterToken();
        const urlInp = el('input', {
          class: 'adm-input',
          type: 'url',
          value: getSavedUpdaterUrl(),
          placeholder: 'http://127.0.0.1:8090 oder https://vaelith.gamechiller.de/updater',
        });
        const tokInp = el('input', {
          class: 'adm-input',
          type: showTokenPlain ? 'text' : 'password',
          value: currentTok,
          placeholder: 'UPDATER_TOKEN aus der .env (oder rechts generieren)',
          oninput: () => { generatedToken = tokInp.value.trim(); },
        });
        const envLineCode = el('code', {
          text: currentTok ? `UPDATER_TOKEN=${currentTok}` : 'UPDATER_TOKEN=<auf „Token generieren“ klicken>',
        });

        connBox = el('div', { class: 'adm-upd-opts', style: 'margin-top:12px;margin-bottom:0;align-items:flex-end' },
          el('label', { class: 'adm-field', style: 'flex:1.25;min-width:230px' }, el('span', { text: 'Update-Server URL (optional, eigener Port)' }), urlInp),
          el('label', { class: 'adm-field', style: 'flex:1.15;min-width:220px' }, el('span', { text: 'UPDATER_TOKEN (für gehosteten Server)' }), tokInp),
          el('div', { class: 'row wrap' },
            button('Token generieren', () => {
              const t = generateSecureToken();
              generatedToken = t;
              showTokenPlain = true;
              tokInp.value = t;
              tokInp.type = 'text';
              envLineCode.textContent = `UPDATER_TOKEN=${t}`;
              toast('Neuer sicherer Token erzeugt – jetzt in .env kopieren & speichern!');
              render();
            }, { icon: 'plus', title: 'Erzeugt einen kryptografisch sicheren Token für deine .env' }),
            button(showTokenPlain ? 'Verbergen' : 'Anzeigen', () => {
              showTokenPlain = !showTokenPlain;
              tokInp.type = showTokenPlain ? 'text' : 'password';
              render();
            }, { quiet: true }),
            button('Speichern & verbinden', () => {
              saveUpdaterConfig(urlInp.value, tokInp.value);
              generatedToken = '';
              showConnSettings = false;
              toast('Verbindung & Token gespeichert – prüfe …');
              loadStatus({ doFetch: false });
            }, { icon: 'refresh', main: true, disabled: busy })
          ),
          el('div', { class: 'adm-upd-tokenbar' },
            el('span', { text: 'Für deine .env auf dem Server:', style: 'color:var(--parch-dim)' }),
            envLineCode,
            button('.env-Zeile kopieren', async () => {
              const tok = tokInp.value.trim() || generatedToken;
              if (!tok) { toast('Bitte zuerst auf „Token generieren“ klicken.'); return; }
              if (await copy(`UPDATER_TOKEN=${tok}`)) toast('Kopiert: UPDATER_TOKEN=… (jetzt in .env einfügen)');
            }, { icon: 'copy' })
          )
        );
      }

      const liveHost = el('div', { dataset: { liveServices: '1' } }, buildLiveServiceCards());
      const headerRow = el('div', { class: 'row between wrap', style: 'margin-bottom:10px' },
        el('span', {
          style: 'color:var(--parch-dim);font-size:13.5px',
          text: rt
            ? `Aktiver Kanal: ${pmLabel} · ${rt.nodeVersion} · ${rt.memoryMb ?? '–'} MB RAM · Live-Status aktualisiert alle 6 Sek.`
            : 'Live-Status aller Update-Dienste (aktualisiert alle 6 Sek.).',
        }),
        connToggle
      );

      return card('Live-Dienste, Server-Steuerung & Token-Generator', headerRow, liveHost, connBox);
    };

    const buildDetailTabs = (s) => {
      const pending = s.pendingCommits || [];
      const files = s.pendingFiles || [];
      const localCommits = s.local?.recentCommits || [];
      const unpushedSet = new Set((s.unpushedCommits || []).map((c) => c.sha));
      const history = s.history || [];

      const tabItems = [
        ['pending', s.fallback ? 'Neueste GitHub-Commits' : 'Ausstehende Updates', pending.length],
        ['files', 'Geänderte Dateien', files.length],
        ['local', 'Lokaler Verlauf', localCommits.length],
        ['history', 'Update-Protokoll', history.length],
      ];

      const host = el('div', { class: 'adm-view' });
      const drawTab = (id) => {
        activeTab = id;
        clear(host);

        if (id === 'pending') {
          if (!pending.length) {
            host.append(empty(
              'Keine ausstehenden GitHub-Updates',
              'Auf GitHub wurden keine neueren Commits gefunden, die noch nicht bei dir installiert sind.'
            ));
            return;
          }
          host.append(table([
            ['Commit', (c) => shaLink(c.shortSha, c.sha, c.htmlUrl)],
            ['Beschreibung', (c) => el('span', { text: c.subject || '–' })],
            ['Autor', (c) => el('div', { class: 'row' }, c.authorAvatar ? el('img', { class: 'adm-upd-avatar', src: c.authorAvatar, alt: '' }) : null, el('span', { text: c.author || '–' }))],
            ['Datum', (c) => el('span', { text: relTime(c.date), title: when(c.date) }), 'r'],
          ], pending));
        } else if (id === 'files') {
          if (!files.length) {
            host.append(empty(
              'Keine ausstehenden Dateiänderungen',
              'Sobald ein GitHub-Update ansteht, siehst du hier exakt, welche Dateien hinzugefügt, geändert oder entfernt werden.'
            ));
            return;
          }
          host.append(table([
            ['Status', (f) => { const [lbl, tone] = fileTone(f.kind); return tag(lbl, tone); }],
            ['Dateipfad', (f) => el('code', { text: f.filename })],
            ['Änderungen', (f) => (f.additions != null || f.deletions != null)
              ? el('span', {}, tag(`+${f.additions || 0}`, 'ok'), ' ', tag(`-${f.deletions || 0}`, 'bad'))
              : el('span', { text: f.code || '–' }), 'r'],
          ], files));
        } else if (id === 'local') {
          if (!localCommits.length) {
            host.append(empty('Kein lokaler Verlauf', 'Der lokale Git-Verlauf ist nur mit aktivem Vaelith-Server verfügbar.'));
            return;
          }
          host.append(table([
            ['Commit', (c) => shaLink(c.shortSha, c.sha, c.htmlUrl)],
            ['Beschreibung', (c) => el('span', {},
              el('span', { text: c.subject || '–' }),
              unpushedSet.has(c.sha) ? tag('lokal voraus', 'if') : null
            )],
            ['Autor', (c) => c.author || '–'],
            ['Datum', (c) => el('span', { text: relTime(c.date), title: when(c.date) }), 'r'],
          ], localCommits));
        } else if (id === 'history') {
          if (!history.length) {
            host.append(empty(
              'Noch keine Updates über das Admin-Panel',
              'Sobald du hier ein Update von GitHub ausführst, wird jeder Lauf mit Zeitstempel, Commit-Sprung und Benutzer dauerhaft protokolliert.'
            ));
            return;
          }
          host.append(table([
            ['Zeitpunkt', (h) => when(h.at)],
            ['Durchgeführt von', (h) => h.by || '–'],
            ['Sprung', (h) => el('span', {}, el('code', { text: `${h.fromSha} → ${h.toSha}` }), h.branch ? tag(h.branch, '') : null)],
            ['Umfang', (h) => el('span', {},
              el('span', { text: `${h.commitsApplied ?? 0} Commits · ${h.filesChanged ?? 0} Dateien` }),
              h.stashed ? tag('Stash', 'warn') : null,
              h.serverChanged ? tag('Server-Neustart', 'bad') : null
            )],
          ], history));
        }
      };

      const tabBar = tabs(tabItems, activeTab, drawTab);
      drawTab(activeTab);
      return card('Änderungen, Verlauf & Protokoll', tabBar, host);
    };

    const render = () => {
      clear(root);
      if (loading && !status) {
        root.append(el('div', { class: 'adm-wait', text: 'Vergleiche installierte Version mit GitHub (AmFearLiath/Emberwild) …' }));
        return;
      }
      if (!status) {
        root.append(empty('GitHub-Status konnte nicht geladen werden', 'Prüfe deine Verbindung oder versuche es erneut.', button('Erneut versuchen', () => checkNow(false), { main: true })));
        return;
      }

      const s = status;
      const syncLabel = s.fallback
        ? 'Lesemodus'
        : s.state === 'up_to_date'
          ? 'Aktuell'
          : s.state === 'update_available'
            ? `${s.behindCount} verfügbar`
            : s.state === 'diverged'
              ? `${s.behindCount} neu / ${s.aheadCount} vor`
              : s.state === 'ahead'
                ? `${s.aheadCount} voraus`
                : 'Offen';

      const syncTone = s.hasUpdate ? 'warn' : (s.state === 'up_to_date' ? 'ok' : '');
      const dirtyCount = s.local?.dirtyFiles?.length || 0;

      add(
        root,
        buildHero(s),
        buildLastActionBanner(),
        el('div', { class: 'adm-stats' },
          stat('Installiert', s.local?.shortSha || '–', s.local?.branch ? `Branch ${s.local.branch}` : 'nicht ermittelt'),
          stat('GitHub (Aktuell)', s.remote?.shortSha || '–', s.remote?.date ? relTime(s.remote.date) : (s.remote?.error || '–')),
          stat('Abgleich', syncLabel, s.hasUpdate ? 'Update auf GitHub bereit' : (s.aheadCount > 0 ? 'lokal noch nicht gepusht' : 'synchron'), { tone: syncTone }),
          stat('Arbeitsverzeichnis', dirtyCount === 0 ? 'Sauber' : `${dirtyCount} offen`, s.local?.stashList?.length ? `${s.local.stashList.length} Stash(es)` : 'keine Stashes', { tone: dirtyCount > 0 ? 'warn' : 'ok' })
        ),
        buildUpdateOptions(s),
        buildServicesCard(s),
        buildComparisonGrid(s),
        buildDetailTabs(s)
      );
    };

    renderHeaderActions();
    loadStatus({ doFetch: false });
    refreshLiveServices({ silent: true });
    const liveTimer = setInterval(() => {
      if (alive && !busy) refreshLiveServices({ silent: true });
    }, 6000);

    return () => {
      alive = false;
      clearInterval(liveTimer);
    };
  },
};
