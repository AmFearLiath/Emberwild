// Lagebezogene Sätze & Zweier-Gespräche der Bewohner von Hallstein (G.npcDialogue). Ohne Sprachmodell:
// Regeln mit Vorrang wählen, WAS gesagt wird (Verletzung, Reittier, Begrüßung nach Beziehungsrang, Erinnerung,
// Gerücht, Beziehung, Wetter, Tageszeit, Persönlichkeit); der Textbestand in data/locales/npcLines.*.js liefert,
// WIE es gesagt wird. Eine Sperrliste je Figur und für die ganze Stadt verhindert, dass Sätze sich wiederholen.
// Einstellungen und eigene Sätze kommen aus der Verwaltung (localStorage, CFG_KEY / CUSTOM_KEY).
import { G } from '../core/G.js';
import { i18n } from '../core/i18n.js';
import { getPersonality, residentName } from './npcProfiles.js';
import linesDe from '../data/locales/npcLines.de.js';
import linesEn from '../data/locales/npcLines.en.js';

i18n.register('de', { npc_lines: linesDe });
i18n.register('en', { npc_lines: linesEn });

export const CFG_KEY = 'emberwild.npcMinds.cfg';
export const CUSTOM_KEY = 'emberwild.npcLines.custom.v1';

/** Stellschrauben (Sekunden). In der Verwaltung unter „Bewohner-KI“ einstellbar. */
export const DEFAULT_CFG = {
  contextual: true,       // Lagebezogene Sätze, wenn der Held in der Nähe ist
  ambient: true,          // Vor-sich-hin-Murmeln
  conversations: true,    // Zweier-Gespräche
  barkCooldown: 12,       // Mindestabstand zwischen zwei Lage-Sätzen einer Figur
  townGap: 2.5,           // Mindestabstand zwischen zwei Sätzen irgendwo in der Stadt
  lineMemory: 24,         // so viele eigene Sätze merkt sich eine Figur, bevor sie einen wiederholt
  townRepeatWindow: 150,  // so lange sagt kein anderer Bewohner denselben Satz
  greetRepeat: 180,       // so lange grüßt eine Figur den Helden nicht erneut
  ambientMin: 9,
  ambientMax: 19,
};

/** Werkstatt → Ablaufkette, deren Arbeitssätze passen */
const BUILDING_CHAIN = {
  arcane_forge: 'forge_cycle', lumber_mill: 'lumber_cycle', mason_guild: 'mason_cycle', druid_sanctuary: 'druid_cycle',
  royal_stables: 'stables_cycle', grand_tavern: 'tavern_cycle', watch_bastion: 'bastion_cycle', ember_farm: 'farm_cycle',
  ember_plantation: 'plantation_cycle',
};
const HEALERS = ['oda', 'senna', 'aleit'];
const BEAST_EXPERTS = ['garrick', 'theron'];
const CHILDREN = ['lys'];
const FORGE = ['aldric', 'darin', 'kaelen'];
const FARM = ['gerwin', 'martha', 'veda'];
const FAMILY_WORDS = /tochter|vater|mutter|sohn|familie|daughter|father|mother|son|family/i;

const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

function readJson(key, fallback) {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) { return fallback; }
}

export class NpcDialogueEngine {
  constructor() {
    /** @type {Map<string, string[]>} npcId -> zuletzt gesagte Vorlagen (neueste zuerst) */
    this._said = new Map();
    /** @type {Map<string, number>} Vorlage -> Zeitpunkt, an dem sie irgendwo in der Stadt fiel */
    this._town = new Map();
    /** @type {Map<string, number>} "npcId|regel" -> Zeitpunkt */
    this._ruleT = new Map();
    /** @type {Map<string, number>} npcId -> letzter Lage-Satz */
    this._cooldowns = new Map();
    /** @type {Map<string, number>} npcId -> letzte Begrüßung des Helden */
    this._greeted = new Map();
    this._lastTownLine = 0;
    this._activeChats = [];
    /** Die letzten Sätze in der Stadt, für die Verwaltung */
    this.log = [];
    this.cfg = { ...DEFAULT_CFG, ...readJson(CFG_KEY, {}) };
    this.custom = readJson(CUSTOM_KEY, {});
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (e) => {
        if (e.key === CFG_KEY || e.key === CUSTOM_KEY) this.reloadSettings();
      });
    }
    G.npcDialogue = this;
  }

  /** Einstellungen und eigene Sätze neu lesen (Verwaltung im selben oder einem anderen Fenster). */
  reloadSettings() {
    this.cfg = { ...DEFAULT_CFG, ...readJson(CFG_KEY, {}) };
    this.custom = readJson(CUSTOM_KEY, {});
  }

  saveSettings(cfg) {
    this.cfg = { ...DEFAULT_CFG, ...cfg };
    try { localStorage.setItem(CFG_KEY, JSON.stringify(this.cfg)); } catch (e) { /* Speicher voll oder gesperrt */ }
  }

  saveCustomLines(custom) {
    this.custom = custom || {};
    try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(this.custom)); } catch (e) { /* Speicher voll oder gesperrt */ }
  }

  // ------------------------------------------------------------------------------------------ Textbestand
  /** Liste aus dem Textbestand der aktiven Sprache, z. B. lines('greet.friend'). */
  lines(path) {
    const v = i18n.t(`npc_lines.${path}`);
    return Array.isArray(v) ? v : [];
  }

  /** Eigene Sätze einer Figur aus der Verwaltung (idle | player). */
  customLines(npcId, kind) {
    const c = this.custom?.[npcId]?.[kind];
    return Array.isArray(c) ? c.filter((s) => typeof s === 'string' && s.trim()) : [];
  }

  npcLines(npcId, kind) {
    return [...this.lines(`npc.${npcId}.${kind}`), ...this.customLines(npcId, kind)];
  }

  /** Platzhalter füllen. {x} nimmt params.x; gibt es params.xKey, wird dieser Schlüssel übersetzt. */
  fill(tpl, params = {}) {
    const p = { player: G.character?.name || (i18n.getLocale() === 'en' ? 'wanderer' : 'Wanderer'), ...params };
    return String(tpl).replace(/\{(\w+)\}/g, (m, k) => {
      const key = p[`${k}Key`];
      if (key) { const tr = i18n.t(key); if (typeof tr === 'string') return tr; }
      return p[k] != null && p[k] !== '' ? String(p[k]) : m;
    });
  }

  nameOf(id) {
    return residentName(id);
  }

  /**
   * Satz aus einer Liste ziehen, der weder von dieser Figur kürzlich gesagt wurde noch irgendwo in der Stadt
   * gerade gefallen ist. Sind alle gesperrt, gewinnt der am längsten nicht gesagte.
   */
  pick(npcId, pool, params = {}, { mark = true } = {}) {
    if (!pool || !pool.length) return null;
    const said = this._said.get(npcId) || [];
    const t = now();
    const win = (this.cfg.townRepeatWindow || 150) * 1000;
    let free = pool.filter((s) => !said.includes(s) && !((t - (this._town.get(s) || -Infinity)) < win));
    if (!free.length) free = pool.filter((s) => !said.includes(s));
    let tpl;
    if (free.length) tpl = pickRandom(free);
    else {
      // alle gesperrt: der älteste Eintrag der Sperrliste
      tpl = pool.reduce((best, s) => (said.indexOf(s) > said.indexOf(best) ? s : best), pool[0]);
    }
    if (mark) this._markSaid(npcId, tpl);
    return this.fill(tpl, { name: this.nameOf(npcId), ...params });
  }

  _markSaid(npcId, tpl) {
    let arr = this._said.get(npcId);
    if (!arr) { arr = []; this._said.set(npcId, arr); }
    const i = arr.indexOf(tpl);
    if (i >= 0) arr.splice(i, 1);
    arr.unshift(tpl);
    const max = Math.max(4, this.cfg.lineMemory || 24);
    if (arr.length > max) arr.length = max;
    this._town.set(tpl, now());
    if (this._town.size > 400) {
      const cut = now() - (this.cfg.townRepeatWindow || 150) * 1000;
      for (const [k, v] of this._town) if (v < cut) this._town.delete(k);
    }
  }

  /** Sperrliste einer Figur (für die Verwaltung). */
  recentLines(npcId) {
    return (this._said.get(npcId) || []).slice();
  }

  /** Satz ins Protokoll der Verwaltung schreiben. */
  note(npc, text, source) {
    this.log.unshift({ t: Date.now(), day: G.clock?.day || 1, npcId: npc?.id, name: npc?.name || npc?.id, text, source });
    if (this.log.length > 80) this.log.length = 80;
  }

  /** Eine Figur sprechen lassen und es protokollieren. */
  speak(npc, text, dur = 4.2, tone = 'normal', source = 'manual') {
    if (!npc || !text) return false;
    npc.say(text, dur, tone);
    this._lastTownLine = now();
    this.note(npc, text, source);
    return true;
  }

  _ruleReady(npcId, rule, cooldownSec) {
    const t = this._ruleT.get(`${npcId}|${rule}`);
    return !t || now() - t > cooldownSec * 1000;
  }

  _ruleUsed(npcId, rule) {
    this._ruleT.set(`${npcId}|${rule}`, now());
  }

  // ------------------------------------------------------------------------------------------ Lage
  _weather() {
    return G.weather?.mode || 'ash';
  }

  _buildContext(npc) {
    const p = G.player;
    const distToPlayer = p ? Math.hypot(p.pos.x - npc.pos.x, p.pos.z - npc.pos.z) : 999;
    const playerHpPct = p && p.maxHp > 0 ? p.hp / p.maxHp : 1;
    const bond = G.npcSocial?.getPlayerBond?.(npc.id) || { affinity: 10, trust: 10, respect: 12 };
    const rank = G.npcSocial?.getRank?.(bond.affinity) || { id: 'stranger' };
    const phase = G.clock?.currentPhase?.id || 'morning';
    const weather = this._weather();
    const mount = G.animals?.activeMount || null;
    const personality = getPersonality(npc.id);
    return { npc, distToPlayer, playerHpPct, bond, rank, phase, weather, mount, personality };
  }

  /** Alle Beziehungen der Figur mit Gewicht, inkl. ob der Partner gerade in der Nähe steht. */
  _ties(npc) {
    const ties = G.npcSocial?.getTopNpcTies?.(npc.id, 6) || [];
    return ties.map((tie) => {
      const other = G.npcs?.get?.(tie.id);
      const near = other ? Math.hypot(other.pos.x - npc.pos.x, other.pos.z - npc.pos.z) < 9 : false;
      return { ...tie, near, present: !!other };
    });
  }

  /** Satz für eine Beziehung (Freund, Rivale, Familie). */
  _tieLine(npc, tie) {
    const other = tie.name || this.nameOf(tie.id);
    if (tie.affinity < 0) return { text: this.pick(npc.id, this.lines(tie.near ? 'tie.near_rival' : 'tie.rival'), { other }), tone: 'concern' };
    if (tie.affinity < 35) return null;
    const pool = tie.near ? 'tie.near_friend' : FAMILY_WORDS.test(tie.label || '') ? 'tie.family' : 'tie.friend';
    return { text: this.pick(npc.id, this.lines(pool), { other }), tone: 'warm' };
  }

  _personalityPools(pers) {
    const out = [];
    if (pers.diligence >= 85) out.push('trait.diligent');
    if (pers.diligence <= 45) out.push('trait.lazy');
    if (pers.sociability >= 80) out.push('trait.social');
    if (pers.sociability <= 50) out.push('trait.shy');
    if (pers.curiosity >= 80) out.push('trait.curious');
    if (pers.courage >= 85) out.push('trait.brave');
    if (pers.courage <= 55) out.push('trait.timid');
    return out;
  }

  _chronoPool(pers, phase) {
    if (pers.chronotype === 'early') return phase === 'morning' ? 'chrono.early_morning' : (phase === 'evening' || phase === 'night') ? 'chrono.early_evening' : null;
    if (pers.chronotype === 'night') return phase === 'morning' ? 'chrono.night_morning' : (phase === 'evening' || phase === 'night') ? 'chrono.night_evening' : null;
    return null;
  }

  _weatherPool(npc, ctx) {
    const w = ctx.weather;
    const brave = ctx.personality.courage >= 70;
    if (w === 'rain' || w === 'storm') {
      if (FORGE.includes(npc.id)) return 'weather.forge_rain';
      if (FARM.includes(npc.id) && w === 'rain') return 'weather.farm_rain';
      return `weather.${w}_${brave ? 'brave' : 'timid'}`;
    }
    return Math.random() < 0.5 ? 'weather.clear' : `weather.ash_${brave ? 'brave' : 'timid'}`;
  }

  /** Erinnerungen, über die die Figur mit dem Helden reden kann (selten erzählte zuerst). */
  _recallable(npcId, maxAgeDays = 5) {
    const day = G.clock?.day || 1;
    return (G.npcMemory?.getAll?.(npcId) || [])
      .filter((m) => !m.hearsay && (day - (m.day || 1)) <= maxAgeDays && this.lines(`mem.${m.type}`).length)
      .sort((a, b) => ((a.told || 0) - (b.told || 0)) || ((b.weight || 0) - (a.weight || 0)));
  }

  /**
   * Lage-Satz für `npc`, wenn der Held in der Nähe ist. Dringendes (Verletzung, Reittier, Begrüßung, Erinnerung)
   * hat Vorrang; sonst wird gewichtet gelost. Gibt `{ text, tone, ruleId }` oder null.
   * tone: 'normal' | 'warm' | 'concern' | 'gossip' | 'weather' | 'wonder'
   */
  pickContextualBark(npc, { force = false } = {}) {
    if (!npc || npc.talking || (npc.bark && !force)) return null;
    if (!force && this.cfg.contextual === false) return null;
    const t = now();
    if (!force && t - (this._cooldowns.get(npc.id) || 0) < (this.cfg.barkCooldown || 12) * 1000) return null;
    if (!force && t - this._lastTownLine < (this.cfg.townGap || 2.5) * 1000) return null;

    const ctx = this._buildContext(npc);
    const id = npc.id;
    const pers = ctx.personality;
    const near = ctx.distToPlayer < 9;
    const cands = [];
    const add = (rule, priority, tone, make, cooldown = 90) => cands.push({ rule, priority, tone, make, cooldown });

    // 1. Der Held kommt verletzt zurück
    if (ctx.distToPlayer < 8.5 && ctx.playerHpPct < 0.48) {
      if (HEALERS.includes(id)) add('wounded_healer', 100, 'concern', () => this.pick(id, this.lines('wounded.healer')), 25);
      else if (ctx.bond.affinity >= 35) add('wounded_friend', 92, 'concern', () => this.pick(id, this.lines('wounded.friend')), 40);
      else if (pers.curiosity >= 60 || pers.sociability >= 70) add('wounded_any', 70, 'concern', () => this.pick(id, this.lines('wounded.any')), 60);
    }
    // 2. Reittier des Helden
    if (near && ctx.mount) {
      const mount = ctx.mount.name || ctx.mount.c?.name || '';
      const pool = BEAST_EXPERTS.includes(id) ? 'mount.expert' : CHILDREN.includes(id) ? 'mount.child' : pers.curiosity >= 75 ? 'mount.curious' : null;
      if (pool) add('mount', 86, 'wonder', () => this.pick(id, this.lines(pool), { mount }), 150);
    }
    // 3. Begrüßung nach Beziehungsrang, wenn der Held herankommt
    const lastGreet = this._greeted.get(id) || -Infinity;
    if (ctx.distToPlayer < 6.5 && t - lastGreet > (this.cfg.greetRepeat || 180) * 1000) {
      const rk = ctx.rank.id || 'stranger';
      const tone = ['confidant', 'friend', 'sworn_ally'].includes(rk) ? 'warm' : rk === 'distrustful' ? 'concern' : 'normal';
      add('greet', 84, tone, () => { this._greeted.set(id, now()); return this.pick(id, this.lines(`greet.${rk}`)); }, 0);
    }
    // 4. Erinnerung an etwas, das mit dem Helden zu tun hat
    if (near) {
      const mem = this._recallable(id)[0];
      if (mem && (mem.told || 0) < 2) {
        add('memory', mem.weight >= 5 ? 80 : 58, mem.sentiment < 0 ? 'concern' : 'warm', () => {
          mem.told = (mem.told || 0) + 1;
          return this.pick(id, this.lines(`mem.${mem.type}`), this._memParams(mem));
        }, 120);
      }
    }
    // 5. Klatsch: Gehörtes weitergeben, sonst eigenes Klatschwürdiges
    if (near && pers.sociability >= 50) {
      const heard = G.npcMemory?.getTop?.(id, { tag: 'hearsay', maxAgeDays: 4 });
      const own = G.npcMemory?.getTop?.(id, { tag: 'gossip', maxAgeDays: 4 });
      if (heard && heard.sourceNpc && (heard.told || 0) < 2) {
        add('gossip_heard', 74, 'gossip', () => {
          heard.told = (heard.told || 0) + 1;
          return this.pick(id, this.lines('gossip.from'), { source: this.nameOf(heard.sourceNpc), text: this.coreText(heard) });
        }, 160);
      } else if (own && !own.hearsay && (own.told || 0) < 2 && own.type !== 'talked_player') {
        add('gossip_own', 50, 'gossip', () => {
          own.told = (own.told || 0) + 1;
          return this.pick(id, this.lines('gossip.intro'), { text: this.coreText(own) });
        }, 200);
      }
    }
    // 6. Unwetter
    if (ctx.weather === 'rain' || ctx.weather === 'storm') {
      add('weather', 66, 'weather', () => this.pick(id, this.lines(this._weatherPool(npc, ctx))), 180);
    } else {
      add('weather_dry', 22, 'weather', () => this.pick(id, this.lines(this._weatherPool(npc, ctx))), 400);
    }
    // 7. Beziehung zu anderen Bewohnern
    const ties = this._ties(npc).filter((x) => Math.abs(x.affinity) >= 20);
    const nearTie = ties.find((x) => x.near);
    if (nearTie) add('tie_near', 62, nearTie.affinity < 0 ? 'concern' : 'warm', () => this._tieLine(npc, nearTie), 140);
    else if (ties.length) add('tie', 34, 'normal', () => this._tieLine(npc, pickRandom(ties)), 220);
    // 8. Eigene Sätze zum Helden, Tagesrhythmus, Tageszeit, Persönlichkeit
    if (ctx.distToPlayer < 7) {
      const own = this.npcLines(id, 'player');
      if (own.length) add('npc_player', 48, ctx.bond.affinity >= 40 ? 'warm' : 'normal', () => this.pick(id, own), 70);
    }
    const chrono = this._chronoPool(pers, ctx.phase);
    if (chrono) add('chrono', 40, 'normal', () => this.pick(id, this.lines(chrono)), 300);
    add('phase', 28, 'normal', () => this.pick(id, this.lines(`phase.${ctx.phase}`)), 240);
    for (const pool of this._personalityPools(pers)) add(`trait_${pool}`, 30, 'normal', () => this.pick(id, this.lines(pool)), 200);
    const idle = this.npcLines(id, 'idle');
    if (idle.length) add('npc_idle', 36, 'normal', () => this.pick(id, idle), 45);

    const ready = cands.filter((c) => force || this._ruleReady(id, c.rule, c.cooldown));
    if (!ready.length) return null;
    ready.sort((a, b) => b.priority - a.priority);
    // Dringendes zuerst; sonst nach Vorrang gewichtet losen
    let order = ready.filter((c) => c.priority >= 74);
    if (!order.length) {
      const rest = ready.slice();
      order = [];
      while (rest.length) {
        const sum = rest.reduce((s, c) => s + c.priority, 0);
        let r = Math.random() * sum;
        const i = rest.findIndex((c) => (r -= c.priority) <= 0);
        order.push(rest.splice(i < 0 ? 0 : i, 1)[0]);
      }
    }
    for (const c of order) {
      const res = c.make();
      const text = typeof res === 'string' ? res : res?.text;
      if (!text) continue;
      this._ruleUsed(id, c.rule);
      this._cooldowns.set(id, now());
      this._lastTownLine = now();
      this.note(npc, text, c.rule);
      return { text, tone: (typeof res === 'object' && res?.tone) || c.tone || 'normal', ruleId: c.rule };
    }
    return null;
  }

  /** Vor-sich-hin-Murmeln (Held nicht unbedingt nah). Gibt Text oder null. */
  pickAmbient(npc) {
    if (!npc || npc.talking || npc.bark || this.cfg.ambient === false) return null;
    if (now() - this._lastTownLine < (this.cfg.townGap || 2.5) * 1000) return null;
    const id = npc.id;
    // Jorin sucht seine Tochter, solange Ilka nicht in der Stadt ist
    if (id === 'tobin' && G.npcs?.list?.length && !G.npcs.get?.('wren')) {
      const text = this.pick(id, this.lines('npc.tobin.missing'));
      if (text) { this.note(npc, text, 'ambient'); this._lastTownLine = now(); }
      return text;
    }
    const pers = getPersonality(id);
    const phase = G.clock?.currentPhase?.id || 'morning';
    const ctx = { weather: this._weather(), personality: pers };
    const pools = [];
    const own = this.npcLines(id, 'idle');
    if (own.length) pools.push([own, 5]);
    const chrono = this._chronoPool(pers, phase);
    if (chrono) pools.push([this.lines(chrono), 1.5]);
    pools.push([this.lines(`phase.${phase}`), 1.2]);
    for (const p of this._personalityPools(pers)) pools.push([this.lines(p), 1]);
    pools.push([this.lines(this._weatherPool(npc, ctx)), ctx.weather === 'ash' ? 0.5 : 2.5]);
    if (!own.length) pools.push([this.lines('ambient'), 2]);
    const sum = pools.reduce((s, [, w]) => s + w, 0);
    let r = Math.random() * sum;
    let chosen = pools[0][0];
    for (const [pool, w] of pools) { if ((r -= w) <= 0) { chosen = pool; break; } }
    const text = this.pick(id, chosen);
    if (text) { this.note(npc, text, 'ambient'); this._lastTownLine = now(); }
    return text;
  }

  /**
   * Satz beim Ankommen an einer Station. kind: work | warmth | social | rest | masterpiece | gather.
   * `barks` sind die fest hinterlegten (deutschen) Sätze der Aufgabe; sie mischen nur im Deutschen mit.
   */
  pickWorkBark(npc, barks = [], kind = 'work') {
    if (!npc) return null;
    const id = npc.id;
    const de = i18n.getLocale() === 'de';
    const phase = G.clock?.currentPhase?.id || 'morning';
    let pool = [];
    if (kind === 'masterpiece') pool = this.lines('masterpiece');
    else if (kind === 'gather') pool = this.lines('gather');
    else if (kind === 'warmth') pool = this.lines(this._weather() === 'storm' || this._weather() === 'rain' ? 'needs.warmth_storm' : 'needs.warmth');
    else if (kind === 'social') pool = this.lines('needs.social');
    else if (kind === 'rest') pool = this.lines(phase === 'night' ? 'needs.sleep' : 'needs.rest');
    else {
      const bId = G.worldsys?.settlement?.getAssignedBuildingForWorker?.(id);
      const chain = (bId && BUILDING_CHAIN[bId]) || getPersonality(id).chainId;
      if (chain) pool = this.lines(`work.${chain}`);
      if (npc.ai && npc.ai.hunger < 40) pool = pool.concat(this.lines('needs.hungry'));
    }
    if (de || !pool.length) pool = pool.concat((barks || []).filter((s) => typeof s === 'string' && s));
    const text = this.pick(id, pool);
    if (text) this.note(npc, text, kind);
    return text;
  }

  // ------------------------------------------------------------------------------------------ Erinnerungen
  _memParams(m) {
    return { ...(m.params || {}), text: this.coreText(m) };
  }

  /** Erinnerung ohne „X erzählte mir“ in der aktiven Sprache (für Klatsch). */
  coreText(m) {
    return G.npcMemory?.describe?.(m, { core: true }) || m?.text || '';
  }

  /** Zusatzangaben für das Dialogfenster. */
  getDialogueGreetingAddon(npcId) {
    const bond = G.npcSocial?.getPlayerBond?.(npcId);
    const rank = G.npcSocial?.getRank?.(bond?.affinity ?? 10);
    const topMem = G.npcMemory?.getTop?.(npcId, { maxAgeDays: 5 });
    const p = getPersonality(npcId);
    return {
      rank,
      bond: bond || { affinity: 10, trust: 10, respect: 12 },
      topMemory: topMem,
      topMemoryText: topMem ? G.npcMemory?.describe?.(topMem) || topMem.text : '',
      habit: p.habit,
      ties: G.npcSocial?.getTopNpcTies?.(npcId, 3) || [],
    };
  }

  /** Antwort auf „Plaudern“ im Dialogfenster: Klatsch, Erinnerung, Beziehung oder Angewohnheit, dann ein Schluss. */
  composeTalk(npcId) {
    const parts = [];
    const heard = G.npcMemory?.getTop?.(npcId, { tag: 'gossip', maxAgeDays: 5 });
    const mem = this._recallable(npcId, 7)[0];
    const ties = (G.npcSocial?.getTopNpcTies?.(npcId, 4) || []).filter((x) => Math.abs(x.affinity) >= 30);
    const options = [];
    if (heard) options.push(() => {
      heard.told = (heard.told || 0) + 1;
      return heard.hearsay && heard.sourceNpc
        ? this.pick(npcId, this.lines('gossip.from'), { source: this.nameOf(heard.sourceNpc), text: this.coreText(heard) })
        : this.pick(npcId, this.lines('talk.gossip'), { text: this.coreText(heard) });
    });
    if (mem) options.push(() => { mem.told = (mem.told || 0) + 1; return this.pick(npcId, this.lines(`mem.${mem.type}`), this._memParams(mem)); });
    if (ties.length) options.push(() => {
      const tie = pickRandom(ties);
      return this.pick(npcId, this.lines(tie.affinity < 0 ? 'talk.rival' : 'talk.tie'), { other: tie.name, label: tie.label });
    });
    const habit = getPersonality(npcId).habit;
    if (habit && i18n.getLocale() === 'de') options.push(() => this.pick(npcId, this.lines('talk.habit'), { habit }));
    const idle = this.npcLines(npcId, 'player');
    if (idle.length) options.push(() => this.pick(npcId, idle));
    // Bis zu zwei verschiedene Gedanken, dann ein freundlicher Schluss
    for (let i = 0; i < 2 && options.length; i++) {
      const fn = options.splice(Math.floor(Math.random() * options.length), 1)[0];
      const s = fn();
      if (s) parts.push(s);
    }
    parts.push(this.pick(npcId, this.lines('talk.closing')));
    const npc = G.npcs?.get?.(npcId);
    const text = parts.filter(Boolean).join(' ');
    if (npc) this.note(npc, text, 'talk');
    return text;
  }

  // ------------------------------------------------------------------------------------------ Gespräche
  /** Gesprächsart nach Beziehung, Lage und Zufall. */
  _chatKind(npcA, npcB, tie, shared) {
    if (tie.affinity < 0) return 'rival';
    if (shared) return 'gossip';
    const phase = G.clock?.currentPhase?.id;
    const w = this._weather();
    const roll = Math.random();
    if ((w === 'rain' || w === 'storm') && roll < 0.4) return 'weather';
    if ((phase === 'evening' || phase === 'night') && roll < 0.45) return 'evening';
    const bondA = G.npcSocial?.getPlayerBond?.(npcA.id)?.affinity || 0;
    const bondB = G.npcSocial?.getPlayerBond?.(npcB.id)?.affinity || 0;
    if (bondA + bondB >= 50 && roll < 0.6) return 'player';
    return tie.affinity >= 45 ? 'close' : 'neutral';
  }

  /** Dreizügiges Gespräch zwischen zwei Bewohnern, mit Klatschweitergabe und Beziehungswandel. */
  startConversation(npcA, npcB) {
    if (!npcA || !npcB || npcA === npcB || this.cfg.conversations === false) return false;
    if (npcA.talking || npcB.talking || npcA.moving || npcB.moving) return false;
    if (this._activeChats.some((c) => c.a === npcA || c.b === npcA || c.a === npcB || c.b === npcB)) return false;

    const tie = G.npcSocial?.getNpcBond?.(npcA.id, npcB.id) || { affinity: 10, label: '' };
    const shared = tie.affinity >= 0 ? G.npcMemory?.shareGossip?.(npcA.id, npcB.id) : null;
    const kind = this._chatKind(npcA, npcB, tie, shared);
    const all = i18n.t(`npc_lines.chat.${kind}`);
    if (!Array.isArray(all) || !all.length) return false;
    // Ganze Gespräche sperren wie einzelne Sätze: Schlüssel = erste Zeile
    const pairKey = `chat|${kind}`;
    const said = this._said.get(pairKey) || [];
    const free = all.map((x, i) => i).filter((i) => !said.includes(all[i][0]));
    const idx = free.length ? pickRandom(free)
      : all.reduce((best, x, i) => (said.indexOf(x[0]) > said.indexOf(all[best][0]) ? i : best), 0);
    this._markSaid(pairKey, all[idx][0]);
    const triple = all[idx];
    const params = { text: shared ? this.coreText(shared) : '' };
    const tone = kind === 'rival' ? 'concern' : kind === 'gossip' ? 'gossip' : kind === 'weather' ? 'weather' : (kind === 'close' || kind === 'evening' || kind === 'player') ? 'warm' : 'normal';
    const turns = [
      { who: npcA, text: this.fill(triple[0], params), tone },
      { who: npcB, text: this.fill(triple[1], params), tone: kind === 'rival' ? 'concern' : tone === 'gossip' ? 'warm' : tone },
      { who: npcA, text: this.fill(triple[2], params), tone: kind === 'rival' ? 'normal' : tone },
    ];
    if (kind === 'rival') G.npcSocial?.adjustNpcBond?.(npcA.id, npcB.id, Math.random() < 0.35 ? 3 : -1);
    else G.npcSocial?.adjustNpcBond?.(npcA.id, npcB.id, kind === 'gossip' ? 3 : 2);

    npcA.face(npcB.pos.x, npcB.pos.z);
    npcB.face(npcA.pos.x, npcA.pos.z);
    this._activeChats.push({ a: npcA, b: npcB, turns, step: 0, timer: 0.1, kind });
    return true;
  }

  /** Laufende Gespräche (für die Verwaltung). */
  activeChats() {
    return this._activeChats.map((c) => ({ a: c.a.id, b: c.b.id, kind: c.kind, step: c.step }));
  }

  /** Einmal je Bild aus NpcSystem.update(dt): Gespräche Zug um Zug weiterführen. */
  update(dt) {
    for (let i = this._activeChats.length - 1; i >= 0; i--) {
      const c = this._activeChats[i];
      if (!c.a || !c.b || c.a.disposed || c.b.disposed || c.a.talking || c.b.talking || c.a.moving || c.b.moving) {
        this._activeChats.splice(i, 1);
        continue;
      }
      c.timer -= dt;
      if (c.timer <= 0) {
        const turn = c.turns[c.step];
        if (!turn) {
          this._activeChats.splice(i, 1);
          continue;
        }
        const other = turn.who === c.a ? c.b : c.a;
        turn.who.face(other.pos.x, other.pos.z);
        turn.who.say(turn.text, 3.3, turn.tone);
        this._lastTownLine = now();
        this.note(turn.who, turn.text, `chat_${c.kind}`);
        if (turn.who.actions?.Talk) turn.who.play('Talk', 0.2);
        c.step++;
        c.timer = 3.5;
      }
    }
  }
}

export const npcDialogue = new NpcDialogueEngine();
