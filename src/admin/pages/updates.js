// GitHub Update Center: Installierten Stand mit AmFearLiath/Emberwild auf GitHub vergleichen & direkt aktualisieren.
import { el, add, clear, card, stat, button, tag, tabs, table, select, empty, ask, icon, copy, when } from '../kit.js';

const DEFAULT_OWNER = 'AmFearLiath';
const DEFAULT_REPO = 'Emberwild';
const DEFAULT_URL = `https://github.com/${DEFAULT_OWNER}/${DEFAULT_REPO}`;

let _peekCache = { at: 0, data: null };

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
  const res = await fetch(url, { credentials: 'same-origin', ...opts, headers });
  let payload = null;
  try { payload = await res.json(); } catch { /* ignore */ }
  return { ok: res.ok, status: res.status, data: payload };
}

/** Öffentlicher GitHub-Fallback, wenn der lokale Node-Server nicht erreichbar oder keine Server-Sitzung aktiv ist. */
async function fetchPublicGitHubFallback(reasonCode, reasonMessage) {
  const checkedAt = new Date().toISOString();
  const base = `https://api.github.com/repos/${DEFAULT_OWNER}/${DEFAULT_REPO}`;
  const ghHeaders = { Accept: 'application/vnd.github+json' };

  let repo = null;
  let commits = [];
  let release = null;
  let ghError = null;

  try {
    const [rRepo, rCommits, rRel] = await Promise.all([
      fetch(base, { headers: ghHeaders }),
      fetch(`${base}/commits?per_page=15`, { headers: ghHeaders }),
      fetch(`${base}/releases/latest`, { headers: ghHeaders }),
    ]);
    if (rRepo.ok) repo = await rRepo.json();
    else ghError = `GitHub API HTTP ${rRepo.status}`;
    if (rCommits.ok) commits = await rCommits.json();
    if (rRel.ok) release = await rRel.json();
  } catch (e) {
    ghError = e?.message || 'GitHub nicht erreichbar';
  }

  const head = Array.isArray(commits) && commits[0] ? commits[0] : null;
  const branch = repo?.default_branch || 'main';
  return {
    ok: true,
    fallback: true,
    fallbackCode: reasonCode,
    fallbackReason: reasonMessage,
    checkedAt,
    state: 'readonly',
    hasUpdate: false,
    behindCount: 0,
    aheadCount: 0,
    canAutoUpdate: false,
    blockReasons: [reasonMessage],
    compareUrl: `${DEFAULT_URL}/commits/${encodeURIComponent(branch)}`,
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
      isRepo: false,
      branch: null,
      sha: null,
      shortSha: null,
      subject: null,
      author: null,
      date: null,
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
    let loading = true;
    let busy = false;
    let activeTab = 'pending';
    let autoStash = true;
    let strategy = 'ff-only';
    let showDirtyList = false;
    let lastAction = null; // { tone: 'ok'|'warn'|'bad', title, detail, logs, serverChanged, reloadRecommended }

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
        const res = doFetch
          ? await apiJson('/api/admin/github/fetch', { method: 'POST', body: '{}' })
          : await apiJson('/api/admin/github/status');

        if (res.ok && res.data?.ok) {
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
          status = await fetchPublicGitHubFallback(
            'auth',
            'Für Live-Git-Abgleich und 1-Klick-Updates muss eine angemeldete Admin-Sitzung auf dem Vaelith-Server bestehen. Im Lesemodus wird der aktuelle GitHub-Stand angezeigt.'
          );
          activeTab = 'pending';
        } else {
          status = await fetchPublicGitHubFallback(
            'no_server',
            'Der Vaelith Node-Server (/api/admin/github/status) ist aktuell nicht aktiv. Starte das Spiel über start.bat oder „node server/vaelith-server.mjs“ für lokale Versionsprüfung und 1-Klick-Updates.'
          );
          activeTab = 'pending';
        }
      } catch {
        status = await fetchPublicGitHubFallback(
          'offline',
          'Keine Verbindung zum lokalen Vaelith-Server. Zeige öffentlichen GitHub-Stand im Lesemodus.'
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
        const res = await apiJson('/api/admin/github/update', {
          method: 'POST',
          body: JSON.stringify({ autoStash, strategy }),
        });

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
        const res = await apiJson('/api/admin/github/stash-pop', { method: 'POST', body: '{}' });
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
        const res = await apiJson('/api/admin/server/reload', { method: 'POST', body: '{}' });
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

    const waitForServerBack = async (previousStartedAt) => {
      const deadline = Date.now() + 35_000;
      await new Promise((r) => setTimeout(r, 1200));
      while (alive && Date.now() < deadline) {
        try {
          const res = await fetch('/api/health', { cache: 'no-store' });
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

    const restartServer = async () => {
      if (busy || status?.fallback) return;
      const pm = status?.runtime?.processManager || 'direct';
      const pmHint = pm === 'direct'
        ? 'Erkannter Modus: Direktbetrieb (Self-Respawn). Der Server startet automatisch eine neue Instanz auf demselben Port.'
        : `Erkannter Modus: Prozess-Manager (${pm}). Der Dienst beendet sich sauber und wird durch ${pm} automatisch neu gestartet.`;
      const ok = await ask(
        'Vaelith-Server jetzt neu starten?',
        `Alle laufenden Verbindungen werden kurz getrennt (~2–4 Sekunden).\n\n${pmHint}`,
        { yes: 'Server neu starten', no: 'Abbrechen', danger: true }
      );
      if (!ok) return;

      busy = true;
      lastAction = {
        tone: 'warn',
        title: 'Vaelith-Server wird neu gestartet …',
        detail: 'Sende Neustart-Signal und warte automatisch, bis der Dienst wieder erreichbar ist.',
        logs: '',
        serverChanged: false,
        reloadRecommended: false,
      };
      renderHeaderActions();
      render();

      try {
        const res = await apiJson('/api/admin/server/restart', { method: 'POST', body: '{}' });
        if (!res.ok || !res.data?.ok) {
          lastAction = {
            tone: 'bad',
            title: 'Server-Neustart abgelehnt',
            detail: res.data?.message || `HTTP ${res.status}`,
            logs: '',
          };
          busy = false;
          if (alive) { renderHeaderActions(); render(); }
          return;
        }

        const prevStartedAt = res.data.previousStartedAt || status?.runtime?.startedAt || null;
        lastAction = {
          tone: 'warn',
          title: 'Neustart läuft – warte auf Vaelith-Server …',
          detail: `${res.data.message || 'Dienst startet neu.'} (Vorherige PID: ${res.data.pid || '–'})`,
          logs: '',
        };
        if (alive) render();

        const back = await waitForServerBack(prevStartedAt);
        if (!alive) return;

        if (back.ok) {
          lastAction = {
            tone: 'ok',
            title: `Vaelith-Server erfolgreich neu gestartet (PID ${back.health?.pid || '–'})`,
            detail: `Dienst ist wieder online (Modus: ${back.health?.processManager || pm}). Du kannst die Seite bei Bedarf neu laden.`,
            logs: '',
            serverChanged: false,
            reloadRecommended: true,
          };
          toast('Vaelith-Server ist wieder online!');
          busy = false;
          await loadStatus({ doFetch: false });
          return;
        }

        lastAction = {
          tone: 'warn',
          title: 'Server noch nicht wieder erreichbar',
          detail: 'Falls der Server nicht unter systemd/PM2/Docker läuft, starte ihn bitte kurz über die Konsole oder dein Hosting-Panel neu und klicke danach auf „GitHub prüfen“.',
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
      if (s.fallback || !s.canAutoUpdate) return null;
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

    const buildServicesCard = (s) => {
      if (s.fallback || !s.runtime) return null;
      const rt = s.runtime;
      const pmLabels = {
        pm2: 'PM2 Prozess-Manager',
        systemd: 'systemd Dienst',
        docker: 'Docker Container',
        direct: 'Direktbetrieb (Self-Respawn)',
      };
      const pmLabel = pmLabels[rt.processManager] || rt.processManager || 'Direktbetrieb';

      return card('Server & Dienste',
        el('div', { class: 'adm-upd-opts', style: 'justify-content:space-between;margin-bottom:0' },
          el('div', { style: 'display:grid;gap:4px;min-width:240px;flex:1' },
            el('div', { class: 'row wrap' },
              el('b', { text: 'Vaelith Portal- & API-Server', style: 'color:var(--parch-bright)' }),
              tag('Online', 'ok'),
              tag(pmLabel, 'if')
            ),
            el('span', {
              style: 'color:var(--parch-dim);font-size:13.5px',
              text: `PID ${rt.pid ?? '–'} · Node ${rt.nodeVersion} · ${rt.memoryMb ?? '–'} MB RAM · Laufzeit ${fmtUptime(rt.uptimeSec)} · ${rt.platform}`,
            })
          ),
          el('div', { class: 'row wrap' },
            button('Config & Caches neu laden', () => reloadServerConfig(), { icon: 'refresh', disabled: busy, title: 'Lädt config.json und JSON-Datencaches ohne Unterbrechung neu' }),
            button('Vaelith-Server neu starten', () => restartServer(), { icon: 'pulse', danger: true, disabled: busy, title: 'Startet den Node-Server sauber neu (funktioniert mit systemd, PM2, Docker & Direktbetrieb)' })
          )
        )
      );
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

    return () => { alive = false; };
  },
};
