#!/usr/bin/env node
/**
 * VAELITH – THE FRACTURED VEIL · Portal & API Server
 * ---------------------------------------------------------------------------
 * Zero-dependency Node.js (>= 18) server that replaces `python -m http.server`.
 *
 *  • Static hosting of the portal (index.html), the game (play.html), the admin
 *    suite (admin.html) and all assets – with a strict allow-list. Secrets
 *    (.env, server/, backups/, documents/, *.zip) are NEVER served.
 *  • Server-side authentication: Discord OAuth2 Authorization-Code flow (client
 *    secret stays on the server) + optional local accounts (scrypt hashes).
 *    Internal Vaelith user IDs are independent from Discord IDs.
 *  • HttpOnly session cookies, same-origin + custom-header CSRF protection.
 *  • Server-side permission checks for: portal configuration (admin), editorial
 *    archive notes (editor/admin), blueprint save/delete (designer permission),
 *    game access policy (play.html).
 *  • Discord guild-sync and role→permission mapping, configured independently.
 *  • Bot API (`/api/bot/*`) secured with VAELITH_BOT_API_KEY – the Discord bot
 *    talks to the Vaelith API, never to the storage layer directly.
 *
 * Storage: JSON files in server/data/ (atomic writes). Interface is isolated in
 * the `store` object so it can later be swapped for MySQL (config.database).
 *
 * Start:  node server/vaelith-server.mjs      (or start.bat / start.sh)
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
const SERVER_STARTED_AT = new Date().toISOString();

function detectProcessManager() {
  if (process.env.pm_id !== undefined || process.env.PM2_HOME) return 'pm2';
  if (process.env.INVOCATION_ID || process.env.SYSTEMD_EXEC_PID) return 'systemd';
  if (fs.existsSync('/.dockerenv')) return 'docker';
  return 'direct';
}
const PROCESS_MANAGER = detectProcessManager();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(__dirname, 'data');

// ============================================================================
// 1. ENVIRONMENT & CONFIG
// ============================================================================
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

const PORT = Number(ENV.SERVER_PORT || ENV.WEB_PORT || 8000);
const HOST = ENV.SERVER_HOST || '127.0.0.1';
const PUBLIC_ORIGIN = (ENV.SERVER_PUBLIC_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
const COOKIE_SECURE = PUBLIC_ORIGIN.startsWith('https://');
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days
const GITHUB_OWNER = (ENV.GITHUB_OWNER || FILE_CONFIG.github?.owner || 'AmFearLiath').trim();
const GITHUB_REPO = (ENV.GITHUB_REPO || FILE_CONFIG.github?.repo || 'Emberwild').trim();
const GITHUB_TOKEN = (ENV.GITHUB_TOKEN || '').trim();
const GITHUB_URL = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}`;
const UPDATER_PORT = Number(ENV.UPDATER_PORT || 8090);
const UPDATER_HOST = ENV.UPDATER_HOST || '127.0.0.1';

let managedUpdaterChild = null;
const managedUpdaterLogs = [];
function pushUpdaterLog(line) {
  const clean = String(line || '').trim();
  if (!clean) return;
  for (const l of clean.split(/\r?\n/)) {
    managedUpdaterLogs.push(`[${new Date().toLocaleTimeString('de-DE')}] ${l}`);
    if (managedUpdaterLogs.length > 50) managedUpdaterLogs.shift();
  }
}

async function probeUpdaterHealth() {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), 1600);
  try {
    const res = await fetch(`http://${UPDATER_HOST === '0.0.0.0' ? '127.0.0.1' : UPDATER_HOST}:${UPDATER_PORT}/health`, { signal: controller.signal });
    if (res.ok) {
      const j = await res.json();
      if (j?.ok) return { running: true, ...j, managed: !!managedUpdaterChild, logs: managedUpdaterLogs.slice(-30) };
    }
  } catch { /* not running */ } finally {
    clearTimeout(t);
  }
  return {
    running: false,
    port: UPDATER_PORT,
    pid: null,
    uptimeSec: 0,
    startedAt: null,
    managed: !!managedUpdaterChild,
    logs: managedUpdaterLogs.slice(-30),
  };
}

const DISCORD = {
  clientId: ENV.DISCORD_CLIENT_ID || FILE_CONFIG.discord?.clientId || '',
  clientSecret: ENV.DISCORD_CLIENT_SECRET || '',
  botToken: ENV.DISCORD_BOT_TOKEN || '',
  guildId: ENV.DISCORD_GUILD_ID || FILE_CONFIG.discord?.guildId || '',
  callbackUri: ENV.DISCORD_OAUTH_CALLBACK_URI || '',
  legacyRedirectUri: ENV.DISCORD_REDIRECT_URI || FILE_CONFIG.discord?.redirectUri || `${PUBLIC_ORIGIN}/`,
};

function isLocalHostname(h) {
  return /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(String(h || '').split(':')[0]);
}

function resolveRequestOrigin(req) {
  if (ENV.PORTAL_PUBLIC_URL) return ENV.PORTAL_PUBLIC_URL.replace(/\/$/, '');
  const xfHost = String(req?.headers?.['x-forwarded-host'] || '').split(',')[0].trim();
  const host = xfHost || String(req?.headers?.host || '').trim();
  if (host && !isLocalHostname(host)) {
    const xfProto = String(req?.headers?.['x-forwarded-proto'] || '').split(',')[0].trim();
    const proto = xfProto || (req?.socket?.encrypted ? 'https' : 'https');
    return `${proto}://${host}`;
  }
  if (DISCORD.legacyRedirectUri && !/localhost|127\.0\.0\.1/i.test(DISCORD.legacyRedirectUri)) {
    try { return new URL(DISCORD.legacyRedirectUri).origin; } catch { /* ignore */ }
  }
  if (host) {
    const xfProto = String(req?.headers?.['x-forwarded-proto'] || '').split(',')[0].trim();
    const proto = xfProto || (req?.socket?.encrypted ? 'https' : 'http');
    return `${proto}://${host}`;
  }
  return PUBLIC_ORIGIN;
}

function resolveDiscordCallbackUri(req) {
  if (DISCORD.callbackUri) return DISCORD.callbackUri;
  if (ENV.DISCORD_REDIRECT_URI && !/localhost|127\.0\.0\.1/i.test(ENV.DISCORD_REDIRECT_URI)) {
    // If DISCORD_REDIRECT_URI already points to the callback endpoint, use it as-is; otherwise append /api/auth/discord/callback to its origin
    if (/\/api\/auth\/discord\/callback\/?$/i.test(ENV.DISCORD_REDIRECT_URI)) return ENV.DISCORD_REDIRECT_URI;
  }
  return `${resolveRequestOrigin(req)}/api/auth/discord/callback`;
}

function resolveLegacyRedirectUri(req) {
  if (ENV.DISCORD_REDIRECT_URI && !/localhost|127\.0\.0\.1/i.test(ENV.DISCORD_REDIRECT_URI)) {
    return ENV.DISCORD_REDIRECT_URI;
  }
  const origin = resolveRequestOrigin(req);
  if (!/localhost|127\.0\.0\.1/i.test(origin)) return `${origin}/`;
  return DISCORD.legacyRedirectUri;
}
const BOT_API_KEY = ENV.VAELITH_BOT_API_KEY || '';
const ADMIN_DISCORD_IDS = String(ENV.VAELITH_ADMIN_DISCORD_IDS || '').split(',').map((s) => s.trim()).filter(Boolean);

// ============================================================================
// 2. ROLES & PERMISSIONS (single source of truth on the server)
// ============================================================================
export const ROLES = ['guest', 'player', 'builder', 'editor', 'admin'];
const ROLE_RANK = Object.fromEntries(ROLES.map((r, i) => [r, i]));

function permissionsFor(role, portalConfig) {
  const rank = ROLE_RANK[role] ?? 0;
  const saveRoles = portalConfig?.architect?.saveRoles || ['player', 'builder', 'editor', 'admin'];
  return {
    canPlay: true,
    canUseDesigner: true,                       // demo mode is public
    canSaveBlueprints: saveRoles.includes(role),
    canPublishBlueprints: rank >= ROLE_RANK.builder,
    canEditEditorial: rank >= ROLE_RANK.editor,
    canAccessAdmin: rank >= ROLE_RANK.admin,
    canManagePortal: rank >= ROLE_RANK.admin,
  };
}

// ============================================================================
// 3. STORAGE LAYER (JSON files, atomic writes)
// ============================================================================
const DEFAULT_PORTAL_CONFIG = {
  version: 1,
  defaultTheme: 'veil',
  themes: { veil: true, archive: true, resonance: true, ancient: true },
  languages: { default: 'de', enabled: ['de', 'en'] },
  modules: { awakening: true, world: true, archives: true, architect: true, sanctuary: true },
  navigation: { order: ['awakening', 'world', 'archives', 'architect', 'sanctuary'], showLaunchButton: true },
  presentation: { introEnabled: true, resonanceEffects: true, parallax: true, soundModeAvailable: true },
  gameAccess: { policy: 'public' }, // 'public' | 'registered'
  architect: { saveRoles: ['player', 'builder', 'editor', 'admin'], maxBlueprintsPerUser: 50, maxBlueprintBytes: 600000 },
  discord: {
    guildSync: { enabled: false, guildId: '', requireMembership: false },
    roleMapping: { enabled: false, guildId: '', mappings: [] }, // [{ discordRoleId, role }]
    inviteUrl: '',
  },
  news: [
    {
      id: 'news_2026_11_12_portal',
      date: '2026-11-12',
      tag: 'portal',
      title: { de: 'Das Vaelith-Portal öffnet seine Tore', en: 'The Vaelith Portal opens its gates' },
      body: {
        de: 'Emberwild wird zu „Vaelith – The Fractured Veil“. Das neue Portal vereint Welt, Wissensarchiv, Bauplan-Studio und Spielerportal mit Discord-Anmeldung.',
        en: 'Emberwild becomes "Vaelith – The Fractured Veil". The new portal unites the world, the knowledge archive, the blueprint studio and the player sanctuary with Discord sign-in.',
      },
    },
    {
      id: 'news_2026_11_12_items',
      date: '2026-11-12',
      tag: 'devlog',
      title: { de: 'Über 1.100 Gegenstände & 234 Rezepte im Katalog', en: '1,100+ items & 234 recipes catalogued' },
      body: {
        de: 'Der neue Gegenstandskatalog mit Seltenheitsstufen R1–R6, Herkunftswelten und Rezeptketten ist im Spiel und im Archiv synchronisiert.',
        en: 'The new item catalogue with rarity grades R1–R6, worlds of origin and recipe chains is synchronized between the game and the archive.',
      },
    },
    {
      id: 'news_2026_11_11_quests',
      date: '2026-11-11',
      tag: 'devlog',
      title: { de: 'Quest-, NPC- und Item-System verknüpft', en: 'Quest, NPC and item systems linked' },
      body: {
        de: 'Alle Quests wurden an die neue Lore der sechs Akte angepasst und fest mit NPCs und Gegenständen verbunden.',
        en: 'All quests were rewritten for the six-act lore and are now firmly linked with NPCs and items.',
      },
    },
  ],
};

const store = {
  files: {
    users: path.join(DATA_DIR, 'users.json'),
    sessions: path.join(DATA_DIR, 'sessions.json'),
    portal: path.join(DATA_DIR, 'portal-config.json'),
    blueprints: path.join(DATA_DIR, 'blueprints.json'),
    editorial: path.join(DATA_DIR, 'editorial.json'),
    savegames: path.join(DATA_DIR, 'savegames.json'),
    todos: path.join(DATA_DIR, 'todos.json'),
    updates: path.join(DATA_DIR, 'updates.json'),
  },
  cache: {},
  _writeQueue: Promise.resolve(),

  read(name, fallback) {
    if (this.cache[name] !== undefined) return this.cache[name];
    try {
      this.cache[name] = JSON.parse(fs.readFileSync(this.files[name], 'utf8'));
    } catch {
      this.cache[name] = structuredClone(fallback);
    }
    return this.cache[name];
  },

  write(name) {
    const file = this.files[name];
    const data = JSON.stringify(this.cache[name], null, 2);
    this._writeQueue = this._writeQueue.then(async () => {
      await fsp.mkdir(DATA_DIR, { recursive: true });
      const tmp = `${file}.${process.pid}.tmp`;
      await fsp.writeFile(tmp, data, 'utf8');
      await fsp.rename(tmp, file);
    }).catch((e) => console.error('[store] write failed', name, e));
    return this._writeQueue;
  },
};

function deepMerge(base, patch) {
  if (Array.isArray(patch) || typeof patch !== 'object' || patch === null) return patch;
  const out = { ...(base || {}) };
  for (const [k, v] of Object.entries(patch)) {
    out[k] = (v && typeof v === 'object' && !Array.isArray(v) && base && typeof base[k] === 'object' && !Array.isArray(base[k]))
      ? deepMerge(base[k], v)
      : v;
  }
  return out;
}

function getPortalConfig() {
  const stored = store.read('portal', {});
  return deepMerge(DEFAULT_PORTAL_CONFIG, stored);
}

function publicPortalConfig(cfg = getPortalConfig()) {
  return {
    defaultTheme: cfg.defaultTheme,
    themes: cfg.themes,
    languages: cfg.languages,
    modules: cfg.modules,
    navigation: cfg.navigation,
    presentation: cfg.presentation,
    gameAccess: { policy: cfg.gameAccess?.policy || 'public' },
    architect: { saveRoles: cfg.architect?.saveRoles },
    discord: { inviteUrl: cfg.discord?.inviteUrl || '', loginAvailable: !!(DISCORD.clientId && DISCORD.clientSecret) },
  };
}

// ============================================================================
// 4. USERS & SESSIONS
// ============================================================================
const users = () => store.read('users', { users: [] }).users;
const sessions = () => store.read('sessions', { sessions: {} }).sessions;

function newId(prefix) {
  return `${prefix}_${Date.now().toString(36)}${crypto.randomBytes(5).toString('hex')}`;
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password, salt, expected) {
  if (!salt || !expected) return false;
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expected, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function publicUser(u) {
  if (!u) return null;
  const cfg = getPortalConfig();
  return {
    id: u.id,
    displayName: u.displayName || u.discord?.globalName || u.username || 'Wanderer',
    username: u.username || null,
    role: u.role,
    permissions: permissionsFor(u.role, cfg),
    discord: u.discord ? {
      id: u.discord.id,
      username: u.discord.username,
      globalName: u.discord.globalName,
      avatar: u.discord.avatar,
      linkedAt: u.discord.linkedAt,
      guildMember: !!u.discord.guildMember,
    } : null,
    hasLocalLogin: !!u.passwordHash,
    preferences: u.preferences || {},
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt,
  };
}

function createSession(userId) {
  const sid = crypto.randomBytes(32).toString('base64url');
  sessions()[sid] = { userId, createdAt: Date.now(), expiresAt: Date.now() + SESSION_TTL_MS };
  store.write('sessions');
  return sid;
}

function destroySession(sid) {
  if (sid && sessions()[sid]) {
    delete sessions()[sid];
    store.write('sessions');
  }
}

function purgeExpiredSessions() {
  const all = sessions();
  let changed = false;
  for (const [sid, s] of Object.entries(all)) {
    if (!s || s.expiresAt < Date.now()) { delete all[sid]; changed = true; }
  }
  if (changed) store.write('sessions');
}

function ensureBootstrapAdmin() {
  const name = ENV.VAELITH_ADMIN_USER;
  const pass = ENV.VAELITH_ADMIN_PASSWORD;
  if (!name || !pass) return;
  const list = users();
  let admin = list.find((u) => u.username && u.username.toLowerCase() === name.toLowerCase());
  if (!admin) {
    const { salt, hash } = hashPassword(pass);
    admin = {
      id: newId('vu'), username: name, displayName: name, role: 'admin',
      passwordSalt: salt, passwordHash: hash, discord: null, preferences: {},
      createdAt: new Date().toISOString(), lastLoginAt: null,
    };
    list.push(admin);
    store.write('users');
    console.log(`[auth] Bootstrap-Administrator "${name}" angelegt.`);
  }
}

// ============================================================================
// 5. HTTP HELPERS
// ============================================================================
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.gif': 'image/gif', '.ico': 'image/x-icon',
  '.gltf': 'model/gltf+json', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream', '.fbx': 'application/octet-stream',
  '.obj': 'text/plain', '.mtl': 'text/plain', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
  '.hdr': 'application/octet-stream', '.ktx2': 'image/ktx2', '.exr': 'application/octet-stream',
};

const PUBLIC_ROOT_FILES = new Set(['index.html', 'play.html', 'admin.html', 'favicon.ico', 'robots.txt', 'sitemap.xml']);
const PUBLIC_DIRS = ['src', 'assets', 'vendor', 'admin'];

function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function cookie(name, value, { maxAge, httpOnly = true } = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`, 'Path=/', 'SameSite=Lax'];
  if (httpOnly) parts.push('HttpOnly');
  if (COOKIE_SECURE) parts.push('Secure');
  if (maxAge !== undefined) parts.push(`Max-Age=${Math.floor(maxAge / 1000)}`);
  return parts.join('; ');
}

function securityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
}

function sendJson(res, status, payload, headers = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(body);
}

function redirect(res, location, headers = {}) {
  res.writeHead(302, { Location: location, 'Cache-Control': 'no-store', ...headers });
  res.end();
}

class HttpError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}

async function readJsonBody(req, limit = 1_000_000) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new HttpError(413, 'payload_too_large', 'Anfrage zu groß.')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(new HttpError(400, 'invalid_json', 'Ungültiges JSON.')); }
    });
    req.on('error', reject);
  });
}

/** CSRF: state-changing requests must be same-origin AND carry the custom header. */
function assertSameOriginMutation(req) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return;
  if (req.headers['x-vaelith-request'] !== '1') throw new HttpError(403, 'csrf', 'Fehlender Sicherheits-Header.');
  const origin = req.headers.origin;
  if (origin) {
    const host = req.headers.host;
    try {
      if (new URL(origin).host !== host) throw new HttpError(403, 'csrf', 'Fremder Ursprung abgelehnt.');
    } catch (e) {
      if (e instanceof HttpError) throw e;
      throw new HttpError(403, 'csrf', 'Ungültiger Ursprung.');
    }
  }
}

function currentUser(req) {
  const sid = parseCookies(req).vaelith_sid;
  if (!sid) return { sid: null, user: null };
  const s = sessions()[sid];
  if (!s || s.expiresAt < Date.now()) return { sid, user: null };
  const user = users().find((u) => u.id === s.userId) || null;
  if (user?.status === 'banned') return { sid, user: null };
  return { sid, user };
}

function requireUser(req) {
  const { user } = currentUser(req);
  if (!user) throw new HttpError(401, 'unauthenticated', 'Anmeldung erforderlich.');
  return user;
}

function requirePermission(req, perm) {
  const user = requireUser(req);
  if (!permissionsFor(user.role, getPortalConfig())[perm]) throw new HttpError(403, 'forbidden', 'Keine Berechtigung.');
  return user;
}

// simple per-IP rate limiting for auth endpoints
const rateBuckets = new Map();
function rateLimit(req, key, max = 20, windowMs = 60_000) {
  const ip = req.socket.remoteAddress || 'unknown';
  const id = `${key}:${ip}`;
  const now = Date.now();
  const b = rateBuckets.get(id) || { n: 0, reset: now + windowMs };
  if (now > b.reset) { b.n = 0; b.reset = now + windowMs; }
  b.n += 1;
  rateBuckets.set(id, b);
  if (b.n > max) throw new HttpError(429, 'rate_limited', 'Zu viele Anfragen. Bitte kurz warten.');
}

// ============================================================================
// 6. DISCORD OAUTH2 (Authorization Code Grant)
// ============================================================================
const oauthStates = new Map(); // state -> { createdAt, mode, linkUserId, returnTo }

function discordScopes(cfg) {
  const scopes = ['identify'];
  if (cfg.discord?.guildSync?.enabled || cfg.discord?.roleMapping?.enabled) scopes.push('guilds.members.read');
  return scopes;
}

async function discordFetch(url, token, tokenType = 'Bearer') {
  const res = await fetch(url, { headers: { Authorization: `${tokenType} ${token}` } });
  if (!res.ok) {
    const err = new Error(`Discord API ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

function resolveRoleFromDiscord(user, member, cfg) {
  let role = user.role || 'player';
  if (ADMIN_DISCORD_IDS.includes(String(user.discord?.id))) return 'admin';
  const mapping = cfg.discord?.roleMapping;
  if (mapping?.enabled && member && Array.isArray(member.roles)) {
    let best = 'player';
    for (const m of mapping.mappings || []) {
      if (member.roles.includes(String(m.discordRoleId)) && (ROLE_RANK[m.role] ?? 0) > (ROLE_RANK[best] ?? 0)) best = m.role;
    }
    // Only manage roles up to "editor" via mapping unless explicitly mapped to admin
    role = best;
  }
  return role;
}

async function handleDiscordCallback(req, res, url) {
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const errParam = url.searchParams.get('error');
  const cookieState = parseCookies(req).vaelith_oauth_state;
  const meta = state ? oauthStates.get(state) : null;
  const clearState = cookie('vaelith_oauth_state', '', { maxAge: 0 });
  // Errors go back to where the login started (the game or the portal), so the player sees why it failed.
  const back = (status) => {
    const target = meta?.returnTo || '/#/sanctuary';
    const sep = target.includes('?') ? '&' : '?';
    return redirect(res, `${target}${sep}auth=${encodeURIComponent(status)}`, { 'Set-Cookie': clearState });
  };

  if (errParam) return back('cancelled');
  if (!code || !state || !meta || state !== cookieState || Date.now() - meta.createdAt > 10 * 60_000) return back('invalid_state');
  oauthStates.delete(state);

  try {
    const cfg = getPortalConfig();
    const callbackUri = meta.callbackUri || resolveDiscordCallbackUri(req);
    const tokenRes = await fetch('https://discord.com/api/v10/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: DISCORD.clientId,
        client_secret: DISCORD.clientSecret,
        grant_type: 'authorization_code',
        code,
        redirect_uri: callbackUri,
      }),
    });
    if (!tokenRes.ok) throw new Error(`token_exchange_${tokenRes.status}`);
    const token = await tokenRes.json();
    const dc = await discordFetch('https://discord.com/api/v10/users/@me', token.access_token);

    // Guild membership (independent features: guildSync / roleMapping)
    let member = null;
    const guildId = cfg.discord?.roleMapping?.guildId || cfg.discord?.guildSync?.guildId || DISCORD.guildId;
    const wantsGuild = (cfg.discord?.guildSync?.enabled || cfg.discord?.roleMapping?.enabled) && guildId;
    if (wantsGuild) {
      try {
        member = await discordFetch(`https://discord.com/api/v10/users/@me/guilds/${guildId}/member`, token.access_token);
      } catch (e) {
        member = null; // 404 = not a member
      }
      if (cfg.discord?.guildSync?.enabled && cfg.discord.guildSync.requireMembership && !member) return back('guild_required');
    }

    const discordInfo = {
      id: String(dc.id),
      username: dc.username,
      globalName: dc.global_name || dc.username,
      avatar: dc.avatar ? `https://cdn.discordapp.com/avatars/${dc.id}/${dc.avatar}.png?size=128` : null,
      linkedAt: new Date().toISOString(),
      guildMember: !!member,
      guildRoles: member?.roles || [],
    };

    const list = users();
    let user = null;
    if (meta.mode === 'link' && meta.linkUserId) {
      user = list.find((u) => u.id === meta.linkUserId) || null;
      const holder = list.find((u) => u.discord?.id === discordInfo.id && u.id !== meta.linkUserId);
      if (holder) return back('discord_already_linked');
    }
    if (!user) user = list.find((u) => u.discord?.id === discordInfo.id) || null;
    if (!user) {
      user = {
        id: newId('vu'), // internal ID – independent from the Discord ID
        username: null,
        displayName: discordInfo.globalName,
        role: 'player',
        discord: null,
        preferences: {},
        createdAt: new Date().toISOString(),
        lastLoginAt: null,
      };
      list.push(user);
    }
    if (user.status === 'banned') return back('banned');
    user.discord = { ...(user.discord || {}), ...discordInfo, linkedAt: user.discord?.linkedAt || discordInfo.linkedAt };
    user.role = user.roleLocked ? user.role : resolveRoleFromDiscord(user, member, cfg);
    user.lastLoginAt = new Date().toISOString();
    store.write('users');

    const sid = createSession(user.id);
    res.writeHead(302, {
      Location: `${meta.returnTo || '/#/sanctuary'}${(meta.returnTo || '').includes('?') ? '&' : '?'}auth=ok`,
      'Set-Cookie': [clearState, cookie('vaelith_sid', sid, { maxAge: SESSION_TTL_MS })],
      'Cache-Control': 'no-store',
    });
    res.end();
  } catch (e) {
    console.error('[discord] OAuth callback failed:', e.message);
    return back('discord_error');
  }
}

// ============================================================================
// 7. BLUEPRINT VALIDATION
// ============================================================================
function validateSavegameDoc(saveDoc) {
  if (!saveDoc || typeof saveDoc !== 'object') throw new HttpError(400, 'invalid_savegame', 'Spielstand-Objekt fehlt.');
  if (saveDoc.version === undefined) saveDoc.version = 1;
  if (!Array.isArray(saveDoc.characters)) throw new HttpError(400, 'invalid_savegame', 'Ungültige Charakter-Liste.');
  if (saveDoc.characters.length > 20) throw new HttpError(400, 'invalid_savegame', 'Zu viele Charaktere (max. 20).');

  const VALID_CLASSES = ['ironclad', 'hexweaver', 'gravecaller'];
  for (const c of saveDoc.characters) {
    if (!c || typeof c !== 'object') throw new HttpError(400, 'invalid_savegame', 'Ungültiges Charakter-Element.');
    if (!c.id || typeof c.id !== 'string') throw new HttpError(400, 'invalid_savegame', 'Charakter ohne ID.');
    if (c.cls && !VALID_CLASSES.includes(c.cls)) throw new HttpError(400, 'invalid_savegame', `Ungültige Charakterklasse: ${c.cls}`);
    if (typeof c.level === 'number' && (c.level < 1 || c.level > 100)) {
      throw new HttpError(400, 'invalid_savegame', 'Charakterlevel außerhalb des zulässigen Bereichs (1–100).');
    }
    if (typeof c.gold === 'number' && (c.gold < 0 || c.gold > 100_000_000)) {
      throw new HttpError(400, 'invalid_savegame', 'Goldbestand außerhalb des Sicherheitslimits.');
    }
    if (c.potions !== undefined && typeof c.potions === 'number') {
      c.potions = Math.max(0, Math.min(16, Math.floor(c.potions)));
    }
    if (c.manaPotions !== undefined && typeof c.manaPotions === 'number') {
      c.manaPotions = Math.max(0, Math.min(16, Math.floor(c.manaPotions)));
    }
  }

  const rawSize = Buffer.byteLength(JSON.stringify(saveDoc));
  const MAX_SAVE_BYTES = 5_000_000; // 5 MB
  if (rawSize > MAX_SAVE_BYTES) {
    throw new HttpError(413, 'savegame_too_large', `Spielstand überschreitet maximale Größe (${rawSize} > ${MAX_SAVE_BYTES} Bytes).`);
  }
  return rawSize;
}

function validateBlueprintDoc(doc, maxBytes) {
  if (!doc || typeof doc !== 'object') throw new HttpError(400, 'invalid_blueprint', 'Bauplan fehlt.');
  if (typeof doc.id !== 'string' || !/^[\w.\-:]{3,120}$/.test(doc.id)) throw new HttpError(400, 'invalid_blueprint', 'Ungültige Bauplan-ID.');
  if (!doc.blueprint || !Array.isArray(doc.blueprint.components)) throw new HttpError(400, 'invalid_blueprint', 'Bauplan ohne Komponentenliste.');
  if (doc.blueprint.components.length > 4000) throw new HttpError(400, 'invalid_blueprint', 'Zu viele Komponenten (max. 4000).');
  const size = Buffer.byteLength(JSON.stringify(doc));
  if (size > maxBytes) throw new HttpError(413, 'blueprint_too_large', `Bauplan zu groß (${size} > ${maxBytes} Bytes).`);
  return size;
}

// ============================================================================
// 7b. GITHUB UPDATE MANAGER
// ============================================================================
let githubUpdateRunning = false;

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
      try {
        const j = await res.json();
        if (j?.message) msg = j.message;
      } catch { /* ignore */ }
      return { ok: false, status: res.status, error: msg, data: null, rateLimit };
    }
    const data = await res.json();
    return { ok: true, status: res.status, error: null, data, rateLimit };
  } catch (err) {
    return { ok: false, status: 0, error: err?.name === 'AbortError' ? 'Zeitüberschreitung bei GitHub-Anfrage.' : (err?.message || 'Netzwerkfehler'), data: null, rateLimit: null };
  } finally {
    clearTimeout(timer);
  }
}

async function collectGitHubUpdateStatus({ doFetch = false } = {}) {
  const checkedAt = new Date().toISOString();
  const gitVer = await runGit(['--version']);
  const gitAvailable = gitVer.ok;
  let fetchResult = null;

  let local = {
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

  let tracking = {
    ref: null,
    exists: false,
    sha: null,
    shortSha: null,
    aheadCount: 0,
    behindCount: 0,
  };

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

  // Live GitHub REST API query
  const targetBranch = safeBranchName(local.branch) || 'main';
  const [repoRes, branchCommitRes, releaseRes] = await Promise.all([
    githubApiFetch(''),
    githubApiFetch(`/commits/${encodeURIComponent(targetBranch)}`),
    githubApiFetch('/releases/latest'),
  ]);

  let activeCommitRes = branchCommitRes;
  let remoteBranchUsed = targetBranch;
  if (!branchCommitRes.ok && repoRes.ok && repoRes.data?.default_branch && repoRes.data.default_branch !== targetBranch) {
    remoteBranchUsed = repoRes.data.default_branch;
    activeCommitRes = await githubApiFetch(`/commits/${encodeURIComponent(remoteBranchUsed)}`);
  }

  const rateLimit = activeCommitRes.rateLimit || repoRes.rateLimit || null;
  const ghError = !activeCommitRes.ok ? activeCommitRes.error : (!repoRes.ok ? repoRes.error : null);

  let remote = {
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

  const repoMeta = {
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
  };

  const release = releaseRes.ok && releaseRes.data ? {
    tagName: releaseRes.data.tag_name,
    name: releaseRes.data.name || releaseRes.data.tag_name,
    publishedAt: releaseRes.data.published_at || null,
    htmlUrl: releaseRes.data.html_url || `${GITHUB_URL}/releases`,
    notes: String(releaseRes.data.body || '').slice(0, 1200),
  } : null;

  // Determine whether remote HEAD on GitHub is actually newer than local HEAD
  let remoteIsAncestorOfHead = false;
  let remoteNewerThanTracking = false;
  if (local.isRepo && remote.sha) {
    if (local.sha && remote.sha === local.sha) {
      remoteIsAncestorOfHead = true;
    } else {
      const anc = await runGit(['merge-base', '--is-ancestor', remote.sha, 'HEAD']);
      remoteIsAncestorOfHead = anc.ok;
    }
    if (tracking.sha && remote.sha !== tracking.sha) {
      remoteNewerThanTracking = true;
    }
  }

  let pendingCommits = localPendingCommits;
  let pendingFiles = localPendingFiles;
  let compareUrl = local.sha && remote.sha ? `${GITHUB_URL}/compare/${local.shortSha}...${remote.shortSha}` : `${GITHUB_URL}/commits/${encodeURIComponent(remoteBranchUsed)}`;
  let githubBehindEstimate = tracking.behindCount;

  // Enrich pending commits / changed files from GitHub Compare API if remote has commits we don't have locally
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
    } else if (!pendingCommits.length) {
      // Local HEAD may not be pushed to GitHub (diverged); show recent remote commits from GitHub branch
      const listRes = await githubApiFetch(`/commits?sha=${encodeURIComponent(remoteBranchUsed)}&per_page=15`);
      if (listRes.ok && Array.isArray(listRes.data)) {
        const localSet = new Set(local.recentCommits.map((x) => x.sha));
        const unseen = [];
        for (const c of listRes.data) {
          if (localSet.has(c.sha)) break;
          unseen.push({
            sha: c.sha,
            shortSha: (c.sha || '').slice(0, 7),
            subject: String(c.commit?.message || '').split(/\r?\n/)[0],
            author: c.commit?.author?.name || c.author?.login || 'Unbekannt',
            authorAvatar: c.author?.avatar_url || null,
            date: c.commit?.author?.date || null,
            htmlUrl: c.html_url || `${GITHUB_URL}/commit/${c.sha}`,
          });
        }
        if (unseen.length) {
          pendingCommits = unseen;
          githubBehindEstimate = Math.max(githubBehindEstimate, unseen.length);
        }
      }
    }
  }

  const remoteHasUnseenCommit = !!(remote.reachable && remote.sha && local.sha && remote.sha !== local.sha && !remoteIsAncestorOfHead);
  const behindTotal = Math.max(tracking.behindCount, remoteHasUnseenCommit ? Math.max(1, githubBehindEstimate) : 0);
  const aheadTotal = tracking.aheadCount;
  const hasUpdate = behindTotal > 0;

  let state = 'unknown';
  if (!local.isRepo) {
    state = 'no_git';
  } else if (hasUpdate && aheadTotal > 0) {
    state = 'diverged';
  } else if (hasUpdate) {
    state = 'update_available';
  } else if (aheadTotal > 0) {
    state = 'ahead';
  } else if (local.sha && (remote.sha === local.sha || remoteIsAncestorOfHead || (tracking.exists && tracking.behindCount === 0))) {
    state = 'up_to_date';
  }

  const blockReasons = [];
  if (!local.gitAvailable) blockReasons.push('Git ist auf diesem Server nicht installiert oder nicht im PATH.');
  if (local.gitAvailable && !local.isRepo) blockReasons.push('Das Projektverzeichnis ist kein Git-Repository (.git fehlt).');
  if (local.detached) blockReasons.push('HEAD ist ausgehängt (detached HEAD) – bitte zuerst auf einen Branch wechseln.');

  const updatesDb = store.read('updates', { history: [] });

  return {
    ok: true,
    checkedAt,
    state,
    hasUpdate,
    behindCount: behindTotal,
    aheadCount: aheadTotal,
    remoteNewerThanTracking,
    canAutoUpdate: blockReasons.length === 0,
    blockReasons,
    updateRunning: githubUpdateRunning,
    compareUrl,
    fetchResult,
    repo: repoMeta,
    local,
    remote,
    tracking,
    release,
    pendingCommits,
    pendingFiles,
    unpushedCommits,
    rateLimit,
    runtime: {
      appVersion: FILE_CONFIG.version || '2.0.0-dev',
      nodeVersion: process.version,
      platform: `${process.platform} (${process.arch})`,
      pid: process.pid,
      processManager: PROCESS_MANAGER,
      memoryMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
      startedAt: SERVER_STARTED_AT,
      uptimeSec: Math.floor(process.uptime()),
    },
    history: (updatesDb.history || []).slice(0, 15),
  };
}

async function performGitHubUpdate({ user, autoStash = true, strategy = 'ff-only' }) {
  if (githubUpdateRunning) {
    throw new HttpError(409, 'update_in_progress', 'Es läuft bereits eine GitHub-Aktualisierung. Bitte kurz warten.');
  }
  githubUpdateRunning = true;
  const logs = [];
  let stashed = false;
  let stashRef = null;

  try {
    const inside = await runGit(['rev-parse', '--is-inside-work-tree']);
    if (!inside.ok || inside.stdout !== 'true') {
      throw new HttpError(400, 'no_git_repo', 'Dieses Verzeichnis ist kein Git-Repository.');
    }

    const brRes = await runGit(['rev-parse', '--abbrev-ref', 'HEAD']);
    const branch = safeBranchName(brRes.stdout);
    if (!branch) {
      throw new HttpError(409, 'invalid_branch', 'Aktualisierung auf detached HEAD oder ungültigem Branch nicht möglich.');
    }

    const fromRes = await runGit(['rev-parse', 'HEAD']);
    const fromSha = fromRes.stdout;

    const statusRes = await runGit(['status', '--porcelain=v1']);
    const isDirty = !!(statusRes.ok && statusRes.stdout);
    if (isDirty) {
      if (!autoStash) {
        throw new HttpError(409, 'dirty_worktree', 'Es gibt ungespeicherte lokale Änderungen. Aktiviere „Lokale Änderungen automatisch sichern (git stash)“ oder bereinige das Arbeitsverzeichnis.');
      }
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const stashOut = await runGit(['stash', 'push', '-u', '-m', `vaelith-auto-update-${stamp}`]);
      logs.push(`$ git stash push -u\n${stashOut.stdout || stashOut.stderr || 'ok'}`);
      if (!stashOut.ok) {
        throw new HttpError(500, 'stash_failed', `Automatisches Sichern (git stash) fehlgeschlagen: ${stashOut.stderr || stashOut.stdout}`);
      }
      stashed = true;
      const topStash = await runGit(['stash', 'list', '-n', '1', '--format=%gd']);
      stashRef = topStash.ok ? topStash.stdout : 'stash@{0}';
    }

    const fetchRes = await runGit(['fetch', '--prune', 'origin', branch], { timeoutMs: 35_000 });
    logs.push(`$ git fetch --prune origin ${branch}\n${fetchRes.stdout || fetchRes.stderr || 'ok'}`);
    if (!fetchRes.ok) {
      throw new HttpError(502, 'fetch_failed', `git fetch von GitHub fehlgeschlagen: ${fetchRes.stderr || fetchRes.stdout}`);
    }

    const countsRes = await runGit(['rev-list', '--left-right', '--count', `HEAD...origin/${branch}`]);
    const [ahead, behind] = (countsRes.stdout || '0 0').split(/\s+/).map((n) => Number(n) || 0);

    if (behind === 0) {
      if (stashed) {
        const pop = await runGit(['stash', 'pop']);
        logs.push(`$ git stash pop (keine neuen Commits)\n${pop.stdout || pop.stderr || 'ok'}`);
        stashed = false;
        stashRef = null;
      }
      const fresh = await collectGitHubUpdateStatus({ doFetch: false });
      return {
        ok: true,
        alreadyUpToDate: true,
        branch,
        fromSha,
        toSha: fromSha,
        stashed,
        stashRef,
        changedFiles: [],
        newCommits: [],
        serverChanged: false,
        logs: logs.join('\n\n'),
        status: fresh,
      };
    }

    const mode = strategy === 'merge' ? 'merge' : 'ff-only';
    if (mode === 'ff-only' && ahead > 0) {
      if (stashed) {
        await runGit(['stash', 'pop']);
        stashed = false;
        stashRef = null;
      }
      throw new HttpError(
        409,
        'diverged_branch',
        `Dein lokaler Branch „${branch}“ ist ${ahead} Commit(s) voraus und ${behind} hinter GitHub. Wähle die Strategie „Merge (Zusammenführen)“, um beide Stände zu verbinden.`
      );
    }

    const pullArgs = mode === 'merge'
      ? ['merge', '--no-edit', `origin/${branch}`]
      : ['merge', '--ff-only', `origin/${branch}`];
    const pullRes = await runGit(pullArgs, { timeoutMs: 45_000 });
    logs.push(`$ git ${pullArgs.join(' ')}\n${pullRes.stdout || pullRes.stderr || 'ok'}`);
    if (!pullRes.ok) {
      // Abort a conflicted merge cleanly so the server never stays broken
      if (mode === 'merge') {
        const ab = await runGit(['merge', '--abort']);
        logs.push(`$ git merge --abort\n${ab.stdout || ab.stderr || 'abgebrochen'}`);
      }
      throw new HttpError(
        409,
        'merge_conflict',
        `Zusammenführen abgebrochen (Konflikt oder Sperre): ${pullRes.stderr || pullRes.stdout}`
      );
    }

    const toRes = await runGit(['rev-parse', 'HEAD']);
    const toSha = toRes.stdout;

    const [diffRes, newCommitsRes] = await Promise.all([
      runGit(['diff', '--name-status', `${fromSha}..${toSha}`]),
      runGit(['log', `${fromSha}..${toSha}`, '-n', '40', '--format=%H%x1f%h%x1f%s%x1f%an%x1f%aI']),
    ]);
    const changedFiles = parseNameStatus(diffRes.stdout);
    const newCommits = parseGitLog(newCommitsRes.stdout);
    const serverChanged = changedFiles.some((f) => /^(server\/|package\.json|package-lock\.json)/.test(f.filename));

    const updatesDb = store.read('updates', { history: [] });
    updatesDb.history.unshift({
      id: newId('upd'),
      at: new Date().toISOString(),
      by: publicUser(user).displayName,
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
    updatesDb.history = updatesDb.history.slice(0, 30);
    store.write('updates');

    const fresh = await collectGitHubUpdateStatus({ doFetch: false });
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
      status: fresh,
    };
  } finally {
    githubUpdateRunning = false;
  }
}

// ============================================================================
// 8. API ROUTER
// ============================================================================
async function handleApi(req, res, url) {
  const p = url.pathname;
  const m = req.method;
  assertSameOriginMutation(req);

  // ---- health & public config
  if (p === '/api/health') {
    return sendJson(res, 200, {
      ok: true,
      server: 'vaelith-portal',
      version: FILE_CONFIG.version || '2.0.0-dev',
      startedAt: SERVER_STARTED_AT,
      pid: process.pid,
      uptimeSec: Math.floor(process.uptime()),
      processManager: PROCESS_MANAGER,
      time: new Date().toISOString(),
    });
  }
  if (p === '/api/portal/config' && m === 'GET') return sendJson(res, 200, publicPortalConfig());
  if (p === '/api/news' && m === 'GET') {
    const news = [...(getPortalConfig().news || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    return sendJson(res, 200, { news });
  }

  // ---- session
  if (p === '/api/session' && m === 'GET') {
    const { user } = currentUser(req);
    return sendJson(res, 200, { authenticated: !!user, user: publicUser(user), permissions: permissionsFor(user?.role || 'guest', getPortalConfig()) });
  }

  // ---- discord oauth
  if (p === '/api/auth/discord/login' && m === 'GET') {
    rateLimit(req, 'oauth', 30);
    if (!DISCORD.clientId || !DISCORD.clientSecret) return redirect(res, '/#/sanctuary?auth=discord_not_configured');
    const state = crypto.randomBytes(24).toString('base64url');
    const mode = url.searchParams.get('mode') === 'link' ? 'link' : 'login';
    const { user } = currentUser(req);
    const rawReturn = url.searchParams.get('return') || '/#/sanctuary';
    const returnTo = rawReturn.startsWith('/') && !rawReturn.startsWith('//') ? rawReturn : '/#/sanctuary';
    const callbackUri = resolveDiscordCallbackUri(req);
    oauthStates.set(state, { createdAt: Date.now(), mode, linkUserId: mode === 'link' ? user?.id : null, returnTo, callbackUri });
    const cfg = getPortalConfig();
    const authUrl = new URL('https://discord.com/oauth2/authorize');
    authUrl.searchParams.set('client_id', DISCORD.clientId);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('redirect_uri', callbackUri);
    authUrl.searchParams.set('scope', discordScopes(cfg).join(' '));
    authUrl.searchParams.set('state', state);
    authUrl.searchParams.set('prompt', 'none');
    return redirect(res, authUrl.toString(), { 'Set-Cookie': cookie('vaelith_oauth_state', state, { maxAge: 10 * 60_000 }) });
  }
  if (p === '/api/auth/discord/callback' && m === 'GET') return handleDiscordCallback(req, res, url);

  if (p === '/api/auth/local' && m === 'POST') {
    rateLimit(req, 'login', 10);
    const { username, password } = await readJsonBody(req, 10_000);
    const u = users().find((x) => x.username && x.username.toLowerCase() === String(username || '').trim().toLowerCase());
    if (!u || !verifyPassword(password, u.passwordSalt, u.passwordHash)) throw new HttpError(401, 'invalid_credentials', 'Benutzername oder Kennwort falsch.');
    if (u.status === 'banned') throw new HttpError(403, 'banned', 'Dieses Konto ist gesperrt.');
    u.lastLoginAt = new Date().toISOString();
    store.write('users');
    const sid = createSession(u.id);
    return sendJson(res, 200, { ok: true, user: publicUser(u) }, { 'Set-Cookie': cookie('vaelith_sid', sid, { maxAge: SESSION_TTL_MS }) });
  }

  if (p === '/api/auth/logout' && m === 'POST') {
    const { sid } = currentUser(req);
    destroySession(sid);
    return sendJson(res, 200, { ok: true }, { 'Set-Cookie': cookie('vaelith_sid', '', { maxAge: 0 }) });
  }

  // ---- personal
  if (p === '/api/me/preferences' && m === 'PUT') {
    const user = requireUser(req);
    const body = await readJsonBody(req, 10_000);
    const prefs = { ...(user.preferences || {}) };
    if (['veil', 'archive', 'resonance', 'ancient'].includes(body.theme)) prefs.theme = body.theme;
    if (['de', 'en'].includes(body.lang)) prefs.lang = body.lang;
    if (typeof body.sound === 'boolean') prefs.sound = body.sound;
    if (typeof body.reducedMotion === 'boolean') prefs.reducedMotion = body.reducedMotion;
    user.preferences = prefs;
    store.write('users');
    return sendJson(res, 200, { ok: true, preferences: prefs });
  }
  if (p === '/api/me/discord' && m === 'DELETE') {
    const user = requireUser(req);
    if (!user.passwordHash) throw new HttpError(409, 'last_login_method', 'Discord ist dein einziger Anmeldeweg und kann nicht getrennt werden.');
    user.discord = null;
    store.write('users');
    return sendJson(res, 200, { ok: true, user: publicUser(user) });
  }

  // ---- blueprints (The Architect)
  if (p === '/api/blueprints' && m === 'GET') {
    const { user } = currentUser(req);
    const all = store.read('blueprints', { blueprints: [] }).blueprints;
    const scope = url.searchParams.get('scope') || 'public';
    const list = all.filter((b) => (scope === 'mine' ? user && b.ownerId === user.id : b.visibility === 'public'));
    return sendJson(res, 200, {
      blueprints: list.map((b) => ({ id: b.id, name: b.name, category: b.category, ownerName: b.ownerName, ownerId: b.ownerId, visibility: b.visibility, updatedAt: b.updatedAt, componentCount: b.componentCount, size: b.size })),
    });
  }
  const bpMatch = p.match(/^\/api\/blueprints\/([\w.\-:]{3,120})$/);
  if (bpMatch && m === 'GET') {
    const { user } = currentUser(req);
    const bp = store.read('blueprints', { blueprints: [] }).blueprints.find((b) => b.id === bpMatch[1]);
    if (!bp || (bp.visibility !== 'public' && bp.ownerId !== user?.id)) throw new HttpError(404, 'not_found', 'Bauplan nicht gefunden.');
    return sendJson(res, 200, { blueprint: bp.doc, meta: { ownerName: bp.ownerName, visibility: bp.visibility, updatedAt: bp.updatedAt } });
  }
  if (p === '/api/blueprints' && m === 'POST') {
    const user = requirePermission(req, 'canSaveBlueprints');
    const cfg = getPortalConfig();
    const body = await readJsonBody(req, (cfg.architect?.maxBlueprintBytes || 600000) + 20_000);
    const doc = body.blueprint;
    const size = validateBlueprintDoc(doc, cfg.architect?.maxBlueprintBytes || 600000);
    const wantsPublic = body.visibility === 'public';
    if (wantsPublic && !permissionsFor(user.role, cfg).canPublishBlueprints) throw new HttpError(403, 'forbidden', 'Veröffentlichen erfordert die Rolle „Baumeister“.');
    const db = store.read('blueprints', { blueprints: [] });
    const existing = db.blueprints.find((b) => b.id === doc.id);
    if (existing && existing.ownerId !== user.id && user.role !== 'admin') throw new HttpError(403, 'forbidden', 'Dieser Bauplan gehört einem anderen Spieler.');
    if (!existing && db.blueprints.filter((b) => b.ownerId === user.id).length >= (cfg.architect?.maxBlueprintsPerUser || 50)) {
      throw new HttpError(409, 'quota', 'Maximale Anzahl gespeicherter Baupläne erreicht.');
    }
    const record = {
      id: doc.id,
      name: String(doc.name || 'Bauplan').slice(0, 120),
      category: String(doc.category || 'housing').slice(0, 40),
      ownerId: existing?.ownerId || user.id,
      ownerName: existing?.ownerName || publicUser(user).displayName,
      visibility: wantsPublic ? 'public' : 'private',
      componentCount: doc.blueprint.components.length,
      size,
      updatedAt: new Date().toISOString(),
      doc,
    };
    if (existing) Object.assign(existing, record); else db.blueprints.push(record);
    store.write('blueprints');
    return sendJson(res, 200, { ok: true, id: record.id, visibility: record.visibility });
  }
  if (bpMatch && m === 'DELETE') {
    const user = requireUser(req);
    const db = store.read('blueprints', { blueprints: [] });
    const idx = db.blueprints.findIndex((b) => b.id === bpMatch[1]);
    if (idx < 0) throw new HttpError(404, 'not_found', 'Bauplan nicht gefunden.');
    if (db.blueprints[idx].ownerId !== user.id && user.role !== 'admin') throw new HttpError(403, 'forbidden', 'Keine Berechtigung.');
    db.blueprints.splice(idx, 1);
    store.write('blueprints');
    return sendJson(res, 200, { ok: true });
  }

  // ---- editorial layer (The Archives)
  if (p === '/api/editorial' && m === 'GET') return sendJson(res, 200, { notes: store.read('editorial', { notes: {} }).notes });
  const edMatch = p.match(/^\/api\/editorial\/([\w.\-:]{3,160})$/);
  if (edMatch && m === 'PUT') {
    const user = requirePermission(req, 'canEditEditorial');
    const body = await readJsonBody(req, 40_000);
    const lang = ['de', 'en'].includes(body.lang) ? body.lang : 'de';
    const text = String(body.text || '').slice(0, 8000);
    const db = store.read('editorial', { notes: {} });
    db.notes[edMatch[1]] = { ...(db.notes[edMatch[1]] || {}), [lang]: text, updatedBy: publicUser(user).displayName, updatedAt: new Date().toISOString() };
    store.write('editorial');
    return sendJson(res, 200, { ok: true, note: db.notes[edMatch[1]] });
  }

  // ---- administration
  if (p === '/api/admin/portal/config' && m === 'GET') {
    requirePermission(req, 'canManagePortal');
    return sendJson(res, 200, { config: getPortalConfig() });
  }
  if (p === '/api/admin/portal/config' && m === 'PUT') {
    requirePermission(req, 'canManagePortal');
    const body = await readJsonBody(req, 200_000);
    const next = deepMerge(getPortalConfig(), body.config || {});
    if (!['veil', 'archive', 'resonance', 'ancient'].includes(next.defaultTheme)) next.defaultTheme = 'veil';
    if (!['public', 'registered'].includes(next.gameAccess?.policy)) next.gameAccess = { policy: 'public' };
    next.discord.roleMapping.mappings = (next.discord.roleMapping.mappings || [])
      .filter((x) => x && /^\d{5,25}$/.test(String(x.discordRoleId)) && ROLES.includes(x.role) && x.role !== 'guest')
      .map((x) => ({ discordRoleId: String(x.discordRoleId), role: x.role }));
    store.cache.portal = next;
    store.write('portal');
    return sendJson(res, 200, { ok: true, config: next });
  }
  if (p === '/api/admin/integrations' && m === 'GET') {
    requirePermission(req, 'canAccessAdmin');
    const cfg = getPortalConfig();
    return sendJson(res, 200, {
      discordOAuth: { clientIdConfigured: !!DISCORD.clientId, clientSecretConfigured: !!DISCORD.clientSecret, callbackUri: DISCORD.callbackUri },
      discordBot: { tokenConfigured: !!DISCORD.botToken, apiKeyConfigured: !!BOT_API_KEY },
      guildSync: cfg.discord.guildSync,
      roleMapping: { enabled: cfg.discord.roleMapping.enabled, guildId: cfg.discord.roleMapping.guildId, mappingCount: cfg.discord.roleMapping.mappings.length },
      storage: { type: 'json-files', database: !!FILE_CONFIG.database?.enabled },
      users: users().length,
      sessions: Object.keys(sessions()).length,
      blueprints: store.read('blueprints', { blueprints: [] }).blueprints.length,
    });
  }
  if (p === '/api/admin/users' && m === 'GET') {
    requirePermission(req, 'canAccessAdmin');
    return sendJson(res, 200, { users: users().map(publicUser) });
  }
  const roleMatch = p.match(/^\/api\/admin\/users\/([\w]+)\/role$/);
  if (roleMatch && m === 'PUT') {
    const admin = requirePermission(req, 'canAccessAdmin');
    const body = await readJsonBody(req, 5_000);
    const target = users().find((u) => u.id === roleMatch[1]);
    if (!target) throw new HttpError(404, 'not_found', 'Benutzer nicht gefunden.');
    if (!ROLES.includes(body.role) || body.role === 'guest') throw new HttpError(400, 'invalid_role', 'Ungültige Rolle.');
    if (target.id === admin.id && body.role !== 'admin') throw new HttpError(409, 'self_demote', 'Eigene Admin-Rolle kann nicht entzogen werden.');
    target.role = body.role;
    target.roleLocked = !!body.lock;
    store.write('users');
    return sendJson(res, 200, { ok: true, user: publicUser(target) });
  }

  // ---- savegame synchronization (cloud backup & cross-device validation)
  if (p === '/api/savegame/sync' && m === 'POST') {
    const user = requireUser(req);
    const body = await readJsonBody(req, 6_000_000);
    const saveDoc = body.savegame;
    validateSavegameDoc(saveDoc);

    const db = store.read('savegames', { savegames: {} });
    db.savegames[user.id] = {
      userId: user.id,
      userDisplayName: publicUser(user).displayName,
      characterCount: saveDoc.characters.length,
      characters: saveDoc.characters.map((c) => ({
        id: c.id,
        name: c.name,
        cls: c.cls,
        level: c.level,
        updated: c.updated,
      })),
      updatedAt: new Date().toISOString(),
      doc: saveDoc,
    };
    store.write('savegames');
    return sendJson(res, 200, { ok: true, syncedAt: db.savegames[user.id].updatedAt, characters: db.savegames[user.id].characters });
  }

  if (p === '/api/savegame/load' && m === 'GET') {
    const user = requireUser(req);
    const db = store.read('savegames', { savegames: {} });
    const record = db.savegames[user.id];
    if (!record) return sendJson(res, 200, { ok: true, exists: false, savegame: null });
    return sendJson(res, 200, { ok: true, exists: true, updatedAt: record.updatedAt, savegame: record.doc });
  }

  // Admin savegame inspection
  if (p === '/api/admin/savegames' && m === 'GET') {
    requirePermission(req, 'canAccessAdmin');
    const db = store.read('savegames', { savegames: {} });
    const list = Object.values(db.savegames).map((s) => ({
      userId: s.userId,
      userDisplayName: s.userDisplayName,
      characterCount: s.characterCount,
      characters: s.characters,
      updatedAt: s.updatedAt,
    }));
    return sendJson(res, 200, { ok: true, savegames: list });
  }

  const adminSaveMatch = p.match(/^\/api\/admin\/savegames\/([\w]+)$/);
  if (adminSaveMatch && m === 'GET') {
    requirePermission(req, 'canAccessAdmin');
    const db = store.read('savegames', { savegames: {} });
    const record = db.savegames[adminSaveMatch[1]];
    if (!record) throw new HttpError(404, 'not_found', 'Spielstand nicht gefunden.');
    return sendJson(res, 200, { ok: true, record });
  }

  // ---- ToDo, Ideen- & Konzept-Board API
  if (p === '/api/admin/todos' && m === 'GET') {
    requirePermission(req, 'canAccessAdmin');
    const db = store.read('todos', { todos: [] });
    return sendJson(res, 200, { ok: true, todos: db.todos });
  }

  if (p === '/api/admin/todos' && m === 'POST') {
    const user = requirePermission(req, 'canAccessAdmin');
    const body = await readJsonBody(req, 200_000);
    if (!body.title || typeof body.title !== 'string') throw new HttpError(400, 'invalid_todo', 'Titel fehlt.');

    const db = store.read('todos', { todos: [] });
    const newTodo = {
      id: 'todo_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 6),
      title: String(body.title).trim().slice(0, 200),
      description: String(body.description || '').slice(0, 10000),
      category: String(body.category || 'general').slice(0, 50),
      priority: ['low', 'medium', 'high', 'masterpiece'].includes(body.priority) ? body.priority : 'medium',
      status: ['idea', 'planned', 'in_progress', 'review', 'done'].includes(body.status) ? body.status : 'idea',
      tags: Array.isArray(body.tags) ? body.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 12) : [],
      assigneeRole: ROLES.includes(body.assigneeRole) ? body.assigneeRole : 'admin',
      checklist: Array.isArray(body.checklist) ? body.checklist.map((c) => ({
        id: c.id || ('cl_' + Math.random().toString(36).substring(2, 6)),
        text: String(c.text || '').slice(0, 200),
        done: !!c.done,
      })).slice(0, 30) : [],
      createdBy: publicUser(user).displayName,
      createdById: user.id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    db.todos.unshift(newTodo);
    store.write('todos');
    return sendJson(res, 201, { ok: true, todo: newTodo });
  }

  const todoMatch = p.match(/^\/api\/admin\/todos\/([\w]+)$/);
  if (todoMatch && m === 'PUT') {
    requirePermission(req, 'canAccessAdmin');
    const body = await readJsonBody(req, 200_000);
    const db = store.read('todos', { todos: [] });
    const idx = db.todos.findIndex((t) => t.id === todoMatch[1]);
    if (idx === -1) throw new HttpError(404, 'not_found', 'Eintrag nicht gefunden.');

    const t = db.todos[idx];
    if (body.title) t.title = String(body.title).trim().slice(0, 200);
    if (body.description !== undefined) t.description = String(body.description).slice(0, 10000);
    if (body.category) t.category = String(body.category).slice(0, 50);
    if (body.priority && ['low', 'medium', 'high', 'masterpiece'].includes(body.priority)) t.priority = body.priority;
    if (body.status && ['idea', 'planned', 'in_progress', 'review', 'done'].includes(body.status)) t.status = body.status;
    if (Array.isArray(body.tags)) t.tags = body.tags.map((x) => String(x).trim()).filter(Boolean).slice(0, 12);
    if (body.assigneeRole && ROLES.includes(body.assigneeRole)) t.assigneeRole = body.assigneeRole;
    if (Array.isArray(body.checklist)) {
      t.checklist = body.checklist.map((c) => ({
        id: c.id || ('cl_' + Math.random().toString(36).substring(2, 6)),
        text: String(c.text || '').slice(0, 200),
        done: !!c.done,
      })).slice(0, 30);
    }
    t.updatedAt = new Date().toISOString();
    store.write('todos');
    return sendJson(res, 200, { ok: true, todo: t });
  }

  if (todoMatch && m === 'DELETE') {
    requirePermission(req, 'canAccessAdmin');
    const db = store.read('todos', { todos: [] });
    const idx = db.todos.findIndex((t) => t.id === todoMatch[1]);
    if (idx === -1) throw new HttpError(404, 'not_found', 'Eintrag nicht gefunden.');
    db.todos.splice(idx, 1);
    store.write('todos');
    return sendJson(res, 200, { ok: true });
  }

  // ---- GitHub Update Center (Admin only)
  if (p === '/api/admin/github/status' && m === 'GET') {
    requirePermission(req, 'canAccessAdmin');
    const doFetch = url.searchParams.get('fetch') === '1';
    const data = await collectGitHubUpdateStatus({ doFetch });
    return sendJson(res, 200, data);
  }

  if (p === '/api/admin/github/fetch' && m === 'POST') {
    requirePermission(req, 'canAccessAdmin');
    const data = await collectGitHubUpdateStatus({ doFetch: true });
    return sendJson(res, 200, data);
  }

  if (p === '/api/admin/github/update' && m === 'POST') {
    const admin = requirePermission(req, 'canAccessAdmin');
    const body = await readJsonBody(req, 10_000);
    const result = await performGitHubUpdate({
      user: admin,
      autoStash: body.autoStash !== false,
      strategy: body.strategy === 'merge' ? 'merge' : 'ff-only',
    });
    return sendJson(res, 200, result);
  }

  if (p === '/api/admin/github/stash-pop' && m === 'POST') {
    requirePermission(req, 'canAccessAdmin');
    const popRes = await runGit(['stash', 'pop']);
    if (!popRes.ok) {
      throw new HttpError(409, 'stash_pop_failed', `Stash konnte nicht wiederhergestellt werden: ${popRes.stderr || popRes.stdout}`);
    }
    const status = await collectGitHubUpdateStatus({ doFetch: false });
    return sendJson(res, 200, { ok: true, output: popRes.stdout || popRes.stderr || 'Stash wiederhergestellt.', status });
  }

  // ---- Standalone Update-Server Start / Stop / Live-Status (Admin only)
  if (p === '/api/admin/updater/status' && m === 'GET') {
    requirePermission(req, 'canAccessAdmin');
    return sendJson(res, 200, { ok: true, ...(await probeUpdaterHealth()) });
  }

  if (p === '/api/admin/updater/start' && m === 'POST') {
    const admin = requirePermission(req, 'canAccessAdmin');
    const current = await probeUpdaterHealth();
    if (current.running) {
      return sendJson(res, 200, { ok: true, alreadyRunning: true, message: `Update-Server läuft bereits auf Port ${UPDATER_PORT} (PID ${current.pid}).`, ...current });
    }
    const scriptPath = path.join(ROOT, 'server', 'vaelith-updater.mjs');
    if (!fs.existsSync(scriptPath)) {
      throw new HttpError(404, 'updater_missing', 'server/vaelith-updater.mjs wurde nicht gefunden.');
    }
    pushUpdaterLog(`Start angefordert von ${publicUser(admin).displayName} (Port ${UPDATER_PORT}) …`);
    const child = spawn(process.execPath, [scriptPath], {
      cwd: ROOT,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
      env: { ...process.env, UPDATER_PORT: String(UPDATER_PORT), UPDATER_HOST },
    });
    managedUpdaterChild = child;
    child.stdout?.on('data', (d) => pushUpdaterLog(d.toString('utf8')));
    child.stderr?.on('data', (d) => pushUpdaterLog('[err] ' + d.toString('utf8')));
    child.on('exit', (code, sig) => {
      pushUpdaterLog(`Prozess beendet (code=${code ?? 'null'}, sig=${sig ?? 'none'}).`);
      if (managedUpdaterChild === child) managedUpdaterChild = null;
    });

    // Kurz warten bis /health antwortet (max. 4 Sekunden)
    let status = await probeUpdaterHealth();
    for (let i = 0; i < 12 && !status.running; i += 1) {
      await new Promise((r) => setTimeout(r, 320));
      status = await probeUpdaterHealth();
    }
    return sendJson(res, status.running ? 200 : 500, {
      ok: status.running,
      message: status.running
        ? `Update-Server erfolgreich auf Port ${UPDATER_PORT} gestartet (PID ${status.pid}).`
        : 'Update-Server wurde gestartet, antwortet aber noch nicht auf /health. Prüfe das Protokoll.',
      ...status,
    });
  }

  if (p === '/api/admin/updater/stop' && m === 'POST') {
    const admin = requirePermission(req, 'canAccessAdmin');
    const current = await probeUpdaterHealth();
    const pid = managedUpdaterChild?.pid || current.pid;
    if (!current.running && !managedUpdaterChild) {
      return sendJson(res, 200, { ok: true, alreadyStopped: true, message: 'Update-Server läuft derzeit nicht.', ...current });
    }
    pushUpdaterLog(`Stopp angefordert von ${publicUser(admin).displayName} (PID ${pid || '–'}).`);
    try {
      if (managedUpdaterChild) managedUpdaterChild.kill('SIGTERM');
      else if (pid) process.kill(pid, 'SIGTERM');
    } catch { /* ignore */ }
    for (let i = 0; i < 10; i += 1) {
      await new Promise((r) => setTimeout(r, 250));
      const check = await probeUpdaterHealth();
      if (!check.running) {
        return sendJson(res, 200, { ok: true, message: 'Update-Server wurde sauber beendet.', ...check });
      }
    }
    const finalStatus = await probeUpdaterHealth();
    return sendJson(res, 200, { ok: !finalStatus.running, message: finalStatus.running ? 'Update-Server läuft noch.' : 'Update-Server gestoppt.', ...finalStatus });
  }

  // ---- Server & Service Control (Admin only)
  if (p === '/api/admin/server/reload' && m === 'POST') {
    requirePermission(req, 'canAccessAdmin');
    store.cache = {};
    try {
      FILE_CONFIG = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8'));
    } catch { /* optional */ }
    return sendJson(res, 200, {
      ok: true,
      reloadedAt: new Date().toISOString(),
      message: 'Konfiguration und Datencache wurden neu geladen.',
    });
  }

  if (p === '/api/admin/server/restart' && m === 'POST') {
    const admin = requirePermission(req, 'canAccessAdmin');
    const mode = PROCESS_MANAGER;
    console.log(`[server] Neustart angefordert von ${publicUser(admin).displayName} (Modus: ${mode}, PID: ${process.pid})`);

    sendJson(res, 200, {
      ok: true,
      mode,
      pid: process.pid,
      previousStartedAt: SERVER_STARTED_AT,
      message: mode === 'direct'
        ? 'Vaelith-Server startet sich selbst neu …'
        : `Vaelith-Server beendet sich für Neustart über ${mode} …`,
    });

    // Wait briefly so HTTP response flushes completely before closing socket
    setTimeout(() => {
      const finish = () => {
        if (mode === 'direct') {
          try {
            const child = spawn(process.execPath, process.argv.slice(1), {
              cwd: ROOT,
              detached: true,
              stdio: 'inherit',
              windowsHide: false,
              env: { ...process.env, VAELITH_RESTART_DELAY_MS: '700' },
            });
            child.unref();
          } catch (err) {
            console.error('[server] Self-Respawn fehlgeschlagen:', err);
          }
          process.exit(0);
        } else {
          // Exit code 75 (EX_TEMPFAIL) triggers Restart=on-failure AND Restart=always in systemd/Docker; PM2 restarts on any exit
          process.exit(mode === 'pm2' ? 0 : 75);
        }
      };

      const hardTimer = setTimeout(finish, 2500);
      hardTimer.unref();
      try {
        server.close(() => {
          clearTimeout(hardTimer);
          finish();
        });
        if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
      } catch {
        clearTimeout(hardTimer);
        finish();
      }
    }, 300);
    return;
  }

  // ---- Discord bot API (bot -> Vaelith API, never direct storage access)
  if (p.startsWith('/api/bot/')) {
    const auth = String(req.headers.authorization || '');
    if (!BOT_API_KEY || auth !== `Bot-Key ${BOT_API_KEY}`) throw new HttpError(401, 'bot_unauthorized', 'Ungültiger Bot-Schlüssel.');
    if (p === '/api/bot/status') {
      return sendJson(res, 200, { ok: true, players: users().length, activeSessions: Object.keys(sessions()).length, news: (getPortalConfig().news || []).slice(0, 3) });
    }
    const pm = p.match(/^\/api\/bot\/players\/by-discord\/(\d{5,25})$/);
    if (pm) {
      const u = users().find((x) => x.discord?.id === pm[1]);
      if (!u) throw new HttpError(404, 'not_found', 'Kein verknüpftes Vaelith-Konto.');
      const pub = publicUser(u);
      return sendJson(res, 200, { player: { id: pub.id, displayName: pub.displayName, role: pub.role, createdAt: pub.createdAt, lastLoginAt: pub.lastLoginAt } });
    }
    throw new HttpError(404, 'not_found', 'Unbekannter Bot-Endpunkt.');
  }

  throw new HttpError(404, 'not_found', 'Unbekannter API-Endpunkt.');
}

// ============================================================================
// 9. STATIC FILES (allow-list) + sanitized legacy config endpoints
// ============================================================================
function sanitizedConfigJson(req) {
  const c = structuredClone(FILE_CONFIG);
  if (c.database) { delete c.database.password; delete c.database.user; }
  if (c.discord) { delete c.discord.clientSecret; c.discord.clientId = DISCORD.clientId; c.discord.redirectUri = resolveLegacyRedirectUri(req); c.discord.guildId = DISCORD.guildId; }
  c.portal = { server: true, oauthFlow: 'authorization_code' };
  return c;
}

async function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/') rel = '/index.html';

  // Legacy compatibility: the game fetches config.json and .env – serve only public values.
  if (rel === '/config.json') return sendJson(res, 200, sanitizedConfigJson(req));
  if (rel === '/.env') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(`# public values only\nDISCORD_CLIENT_ID=${DISCORD.clientId}\nDISCORD_REDIRECT_URI=${resolveLegacyRedirectUri(req)}\nDISCORD_GUILD_ID=${DISCORD.guildId}\n`);
  }

  // Game access policy (server-side)
  if (rel === '/play.html') {
    const policy = getPortalConfig().gameAccess?.policy || 'public';
    if (policy === 'registered' && !currentUser(req).user) return redirect(res, '/#/sanctuary?auth=login_required_for_game');
  }

  const segments = rel.split('/').filter(Boolean);
  if (segments.some((s) => s.startsWith('.') || s === '..')) return sendJson(res, 404, { error: 'not_found' });
  const top = segments[0];
  const allowed = segments.length === 1 ? PUBLIC_ROOT_FILES.has(top) : PUBLIC_DIRS.includes(top);
  if (!allowed) return sendJson(res, 404, { error: 'not_found' });

  const abs = path.resolve(ROOT, ...segments);
  if (!abs.startsWith(ROOT + path.sep)) return sendJson(res, 404, { error: 'not_found' });

  let stat;
  try { stat = await fsp.stat(abs); } catch { return sendJson(res, 404, { error: 'not_found' }); }
  let filePath = abs;
  if (stat.isDirectory()) {
    filePath = path.join(abs, 'index.html');
    try { stat = await fsp.stat(filePath); } catch { return sendJson(res, 404, { error: 'not_found' }); }
  }

  const ext = path.extname(filePath).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  const etag = `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, { ETag: etag }); return res.end(); }
  const isCode = ['.html', '.js', '.mjs', '.css', '.json'].includes(ext);
  res.writeHead(200, {
    'Content-Type': type,
    'Content-Length': stat.size,
    ETag: etag,
    'Cache-Control': isCode ? 'no-cache' : 'public, max-age=86400',
  });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(filePath).pipe(res);
}

// ============================================================================
// 10. SERVER
// ============================================================================
const server = http.createServer(async (req, res) => {
  securityHeaders(res);
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    if (!['GET', 'HEAD'].includes(req.method)) throw new HttpError(405, 'method_not_allowed', 'Methode nicht erlaubt.');
    return await serveStatic(req, res, url);
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    if (status === 500) console.error('[server]', e);
    if (!res.headersSent) sendJson(res, status, { error: e.code || 'server_error', message: status === 500 ? 'Interner Serverfehler.' : e.message });
    else res.end();
  }
});

if (process.argv.includes('--check')) {
  // Self-test hook used by tools/test_portal_server.mjs
  console.log('ok');
} else {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  ensureBootstrapAdmin();
  purgeExpiredSessions();
  setInterval(purgeExpiredSessions, 60 * 60 * 1000).unref();

  const startDelay = Math.min(5000, Math.max(0, Number(process.env.VAELITH_RESTART_DELAY_MS || 0)));
  let listenAttempts = 0;
  const startListening = () => {
    server.listen(PORT, HOST, () => {
      console.log(`\n  ✦ VAELITH – The Fractured Veil`);
      console.log(`  Portal:   ${PUBLIC_ORIGIN}/`);
      console.log(`  Spiel:    ${PUBLIC_ORIGIN}/play.html`);
      console.log(`  Admin:    ${PUBLIC_ORIGIN}/admin.html`);
      console.log(`  Modus:    ${PROCESS_MANAGER} (PID ${process.pid})`);
      console.log(`  Discord OAuth2: ${DISCORD.clientId && DISCORD.clientSecret ? 'konfiguriert' : 'NICHT konfiguriert (DISCORD_CLIENT_ID / DISCORD_CLIENT_SECRET)'}`);
      console.log(`  Callback-URI:   ${DISCORD.callbackUri}\n`);
    });
  };
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE' && listenAttempts < 6) {
      listenAttempts += 1;
      console.warn(`[server] Port ${PORT} noch belegt – neuer Versuch (${listenAttempts}/6) …`);
      setTimeout(startListening, 450);
    } else {
      console.error('[server] Start fehlgeschlagen:', err);
      process.exit(1);
    }
  });
  if (startDelay > 0) setTimeout(startListening, startDelay);
  else startListening();
}

export { server, permissionsFor, validateBlueprintDoc, deepMerge, DEFAULT_PORTAL_CONFIG };

