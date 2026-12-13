// Ground loot (Brief #4, #70–#72, #79, #80, #107, #111, #115; DESIGN §1 "loot dopamine", §8; contract pass3 "G.loot"):
// kills roll G.items.rollDrops with the hero's level / difficulty / magic find / gold find / class and the drops pop out
// of the corpse as real 3D equipment meshes — launched in an arc away from the corpse (never over a wall or into a
// pocket the hero cannot reach), tumbling, bouncing twice and settling flat. Elites and bosses fling a fountain.
// Rarity presentation: per-instance rarity rim + ground glow, G.fx rarity beams (budgeted, nearest first), beam hums,
// loot_drop_<rarity> on pop / loot_land on touchdown; a legendary / unique drop is an EVENT (loud stinger, ember
// trail, landing flash, 0.6 s slow-mo at most once per 60 s, screen-edge glint while off-screen). Labels on
// #overlay2d (labels.js); click a label or a drop → walk there and pick it up (into G.inventory, guarded fallback);
// gold piles are auto-collected on walk-over with a small magnet and float up as gold text.
//
//   G.loot.drop(item, x, z, {fromX, fromZ, burst, delay, noEvent}) → ground record
//   G.loot.dropGold(amount, x, z, opts) → ground record      G.loot.spawnDrops(drops, x, z, opts) → records
//   G.loot.pickup(groundId) → bool    G.loot.items / golds    G.loot.showAll    G.loot.filter    G.loot.clear()
// Events: loot:dropped {item, x, z, ground}, loot:legendary {item, x, z, slowMo}, loot:picked {item},
//         gold:picked {amount}, plus the canonical item:pickup {item} / gold:pickup {amount} (audio hooks voice those).
import * as THREE from 'three';
import { G } from '../core/G.js';
import { DropRenderer } from './dropRender.js';
import { LootLabels } from './labels.js';
import { addToInventory, addGold } from './inventoryBridge.js';
import { rules } from '../core/rules.js';
import {
  RARITY_ORDER, RARITY_HEX, RARITY_RIM, RARITY_DISC, GOLD_HEX, itemParts, itemScale, itemThick, goldModel, hexToRgb, isEventRarity,
} from './visuals.js';
import { groundY } from '../world/ground.js';

const TAU = Math.PI * 2;
export const LOOT = {
  reach: 1.35,                 // m hero centre → drop to pick it up (walk-to-pickup stops here)
  goldPick: 0.55,              // m: gold collected
  goldMagnet: 2.0,             // m (+ hero radius): a gold pile starts flying to the hero
  slowMo: { scale: 0.25, dur: 0.6, cooldown: 60 },
  maxItems: 500, maxGold: 300,
  beamCap: { magic: 10, rare: 14, legendary: 8, unique: 8 },
  beamRange: { magic: 24, rare: 40, legendary: 70, unique: 70 },
  beamHeight: { magic: 2.3, rare: 7.5, legendary: 17, unique: 15 },
  beamWidth: { magic: 0.6, rare: 0.6, legendary: 0.72, unique: 0.7 },   // thinner than the FX default: the hero stays visible
  beamDisc: { magic: 0.7, rare: 0.45, legendary: 0.55, unique: 0.55 },  // × the FX beam's ground-disc alpha
  beamLight: { rare: [4.5, 4.5], legendary: [8, 6], unique: [7.5, 6] }, // [intensity, distance] of the beam's pool light
  dist: { normal: [0.9, 2.1], fountain: [1.3, 3.4], boss: [1.8, 5.2] },
  space: 0.55,                 // m: preferred spacing between drops on the ground
  firstHordeItems: 1.75,       // × item chance for the opening horde's ghouls (12 % → 21 %: ~7 items over 36 kills)
};
const ELITE = new Set(['champion', 'rare', 'miniboss', 'boss', 'guardian']);
const BIG = new Set(['miniboss', 'boss', 'guardian']);

const _m = new THREE.Matrix4(), _F = new THREE.Matrix4();
const _q = new THREE.Quaternion(), _qy = new THREE.Quaternion(), _qt = new THREE.Quaternion(), _I = new THREE.Quaternion();
const _v = new THREE.Vector3(), _c = new THREE.Vector3(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const _Y = new THREE.Vector3(0, 1, 0);
const _e = new THREE.Euler();
const _box = new THREE.Box3(), _pb = new THREE.Box3();
const _glow = [0, 0, 0, 0];
const rnd = Math.random;
const smooth = (t) => t * t * (3 - 2 * t);

export class LootSystem {
  constructor() {
    this.items = [];             // ground item records (contract: [{id, item, x, z, settled, ...}])
    this.golds = [];             // gold pile records {id, amount, x, z, settled, ...}
    this.ghosts = [];            // picked-up drops flying into the hero (cosmetic, 0.22 s)
    this.renderer = new DropRenderer();
    this.labels = new LootLabels(this);
    this.showAllToggle = false;
    this.handlesPotions = false; // G.potionDrops keeps potions (contract)
    this.handlesOrbs = false;    // combat orbs keep health orbs (contract)
    this.lastSlowMo = -1e9;      // G.time.realNow of the last legendary slow-mo
    this.counters = { dropped: 0, gold: 0, picked: 0, goldPicked: 0, goldAmount: 0, events: 0, slowMo: 0, full: 0, kills: 0, fountains: 0, landed: 0 };
    this._id = 1;
    this._pending = null;        // walk-to-pickup order {id, dest}
    this._dirty = true;
    this._beamT = 0;
    this._beamDirty = false;
    this._hideCommon = false;
    this._fullT = -9;
    this._horde = null;          // last kill position of the opening horde
    this.forceNext = [];         // debug / tests: items the next hero-side kill drops too (G.debug.forceNextDrop)
    this.rollsPerKill = 1;       // debug / balance bot: drop-table rolls per kill (G.debug.lootRolls)
  }

  // ------------------------------------------------------------------ properties (contract)
  /** Alt held (G.input.alt incl. the 'showItems' binding) or toggled on → every label visible. */
  get showAll() { return this.showAllToggle || !!(G.input && G.input.alt); }
  set showAll(v) { this.showAllToggle = !!v; }

  /** 'all' | 'hideCommon' — persisted as settings.lootFilter (bool). */
  get filter() { return G.settings && G.settings.get('lootFilter') ? 'hideCommon' : 'all'; }
  set filter(v) { G.settings?.set('lootFilter', v === 'hideCommon' || v === true); this._dirty = true; this._beamDirty = true; }

  /** Is a ground record currently shown (loot filter)? */
  isShown(rec) { return rec.kind === 'gold' || !(this._hideCommon && rec.rarity === 'common'); }
  markDirty() { this._dirty = true; }

  async init() {
    G.loot = this;
    this.labels.init();
    G.events.on('monster:killed', (e) => { try { this._onKill(e); } catch (err) { console.error('[loot] kill drop', err); } });
    G.events.on('horde:cleared', () => this._onHordeCleared());
    G.events.on('area:exit', () => this.clear());
    G.events.on('state:changed', ({ to } = {}) => { if (to === 'menu') this.clear(); });
    G.events.on('settings:changed', ({ key } = {}) => { if (key === 'lootFilter') { this._dirty = true; this._beamDirty = true; } });
    G.player?.addClickHandler((e) => this._onClick(e), 50);   // above ground movement (0), below enemy attack mode (100)
    await this.renderer.init();
    G.events.on('game:ready', () => { this.renderer.warmup(); });
    if (window.EMBERWILD?.ready) this.renderer.warmup();
  }

  // ------------------------------------------------------------------ kills → drops
  _rollCtx() {
    const p = G.player, s = (p && p.stats) || {};
    return { difficulty: G.character?.difficulty || 'normal', magicFind: s.magicFind || 0, goldFind: (100 + (s.goldFind || 0)) * rules.gold - 100, cls: p?.cls };
  }

  _onKill(e) {
    if (!e || e.noLoot || !G.items) return;
    const k = e.killer;
    if (k && k.faction && k.faction !== 'hero') return;       // only kills by the hero side drop loot
    const m = e.monster;
    const pos = e.pos || (m && m.pos);
    if (!pos || !Number.isFinite(pos.x)) return;
    const rank = e.rank || (m && m.kind === 'boss' ? 'boss' : m && m.rank) || 'normal';
    const level = e.level || (m && m.level) || G.world?.current?.level || G.player?.level || 1;
    if (e.firstHorde) this._horde = { x: pos.x, z: pos.z, level };
    this.counters.kills++;
    // the first-minute horde showers loot (DESIGN §14 "loot pops"): × LOOT.firstHordeItems item chance per ghoul
    const ctx = { rank, level, ...this._rollCtx(), itemChanceMult: (e.firstHorde ? LOOT.firstHordeItems : 1) * rules.beute };
    const drops = G.items.rollDrops(ctx);
    for (let i = 1; i < this.rollsPerKill; i++) drops.push(...G.items.rollDrops(ctx));
    if (this.forceNext.length) { for (const item of this.forceNext) drops.push({ kind: 'item', item }); this.forceNext.length = 0; }
    const from = k && k.pos ? { fromX: k.pos.x, fromZ: k.pos.z } : {};
    this.spawnDrops(drops, pos.x, pos.z, { rank, ...from });
  }

  /** The opening horde's guaranteed reward (DESIGN §14): a magic class weapon + a rare armour piece + a fat gold pile. */
  _onHordeCleared() {
    const h = this._horde || (G.player ? { x: G.player.pos.x + 1.5, z: G.player.pos.z + 1.5, level: G.player.level } : null);
    if (!h || !G.items?.rollFirstHorde) return;
    const ctx = this._rollCtx();
    const drops = G.items.rollFirstHorde({ level: h.level || 2, cls: ctx.cls, difficulty: ctx.difficulty, goldFind: ctx.goldFind });
    this.spawnDrops(drops, h.x, h.z, { rank: 'rare', fountain: true, consumables: true, delay: 0.35 });
    this._horde = null;
  }

  /**
   * Spawn the drops of a roll (G.items.rollDrops / rollChest / rollFirstHorde) at (x, z). Potions and orbs are skipped
   * (G.potionDrops / combat orbs roll their own on kills) unless opts.consumables (chests, quest rewards, first horde).
   * opts: {rank, fountain, fromX, fromZ, delay, consumables}. Elite / boss ranks (or ≥ 4 drops) fling a fountain.
   */
  spawnDrops(drops, x, z, opts = {}) {
    if (!Array.isArray(drops) || !drops.length) return [];
    const list = [];
    for (const d of drops) {
      if (!d) continue;
      if (d.kind === 'item' || d.kind === 'gold' || d.kind === 'scroll') list.push(d);
      else if (opts.consumables && (d.kind === 'potion' || d.kind === 'orb')) {
        const pop = () => { if (d.kind === 'potion') G.potionDrops?.spawn(x, z, 1); else G.combat?.orbs?.spawn?.(x, z, { count: 1 }); };
        if (opts.delay > 0 && G.combat?.after) G.combat.after(opts.delay + 0.2, pop); else pop();
      }
    }
    if (!list.length) return [];
    const rank = opts.rank || 'normal';
    const fountain = opts.fountain ?? (ELITE.has(rank) || list.length >= 4);
    // the best items fly last (anticipation): commons and gold first, the legendary at the top of the fountain
    list.sort((a, b) => {
      const getOrder = (x) => (x.kind === 'gold' ? -1 : x.kind === 'scroll' ? 1.5 : (RARITY_ORDER[x.item?.rarity] ?? 0));
      return getOrder(a) - getOrder(b);
    });
    const n = list.length;
    const a0 = rnd() * TAU;
    const out = [];
    const base = opts.delay || 0;
    list.forEach((d, i) => {
      // a fountain spreads its launches over ≤ ~1 s (big rolls launch faster per item)
      const step = fountain ? Math.min(BIG.has(rank) ? 0.07 : 0.06, (BIG.has(rank) ? 1.1 : 0.8) / n) : 0.04;
      const o = { fromX: opts.fromX, fromZ: opts.fromZ, burst: { i, n, a0, fountain, rank }, delay: base + i * step + (fountain ? rnd() * 0.03 : 0), noEvent: opts.noEvent };
      if (d.kind === 'scroll') {
        out.push(this.dropScroll(x, z, o));
      } else if (d.kind === 'gold') {
        out.push(this.dropGold(d.amount, x, z, o));
      } else {
        out.push(this.drop(d.item, x, z, o));
      }
    });
    if (fountain && n >= 2) this._fountainFx(x, z, rank, base);
    return out;
  }

  _fountainFx(x, z, rank, delay = 0) {
    this.counters.fountains++;
    const big = BIG.has(rank);
    const go = () => {
      G.fx?.burst('gold', x, 1.0, z, { count: big ? 26 : 16, light: false });
      G.fx?.lightFlash?.(x, 1.8, z, 0xffc870, big ? 16 : 11, big ? 9 : 6, 0.35);
      G.fx?.ring(x, z, 0xffd27a, big ? 3.4 : 2.3, 0.5, { startRadius: 0.3, thickness: 0.25, intensity: big ? 1.4 : 1.2 });
    };
    if (delay > 0 && G.combat?.after) G.combat.after(delay, go); else go();
  }

  // ------------------------------------------------------------------ spawning
  _newRec(kind, x, z, opts) {
    return {
      id: this._id++, kind, item: null, amount: 0, rarity: 'common', model: null,
      x, z, y: 0, tx: x, tz: z, phase: 'wait', t: 0, delay: Math.max(0, opts.delay || 0), settled: false, restT: 0,
      fly: null, hops: [], hopI: 0, hop: null, yaw: rnd() * TAU, axis: new THREE.Vector3(), ang: 0, w: 0,
      qLand: new THREE.Quaternion(), settleK: 0, landed: false, trailT: 0,
      vparts: [], cx: 0, cy: 0.1, cz: 0, topY: 0.2, radius: 0.3, pickR: 1, tint: [1, 1, 1], rim: [0, 0, 0, 0],
      beam: null, hum: null, light: null, beamGrow: 1, event: false, noEvent: !!(opts.noEvent || opts.fromPlayer), removed: false, born: G.time ? G.time.now : 0,
    };
  }

  /** Spawn one item on the ground: pops out of (x, z) in an arc (away from fromX/fromZ), bounces, settles flat. */
  drop(item, x, z, opts = {}) {
    if (!item || !Number.isFinite(x) || !Number.isFinite(z)) return null;
    const rec = this._newRec('item', x, z, opts);
    rec.item = item;
    rec.rarity = RARITY_ORDER[item.rarity] !== undefined ? item.rarity : 'common';
    rec.tint = hexToRgb(item.visual && item.visual.tint) || [1, 1, 1];
    rec.rim = RARITY_RIM[rec.rarity] || RARITY_RIM.common;
    this._setupVisual(rec, itemParts(item), itemScale(item), itemThick(item));
    this._plan(rec, x, z, opts);
    this.items.push(rec);
    if (this.items.length > LOOT.maxItems) this._evict(this.items);
    if (rec.delay <= 0) this._launch(rec);
    this._dirty = true;
    return rec;
  }

  /** Gold pile (gold_pile_s / m / l by amount), auto-picked up on walk-over. */
  dropGold(amount, x, z, opts = {}) {
    amount = Math.max(1, Math.round(amount || 0));
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    const rec = this._newRec('gold', x, z, opts);
    rec.amount = amount;
    rec.model = goldModel(amount, G.world?.current?.level || G.player?.level || 1);
    rec.rim = [1, 0.74, 0.22, 0.32];
    rec.tint = [1.0, 0.78, 0.34];
    this._setupVisual(rec, [{ node: rec.model, off: [0, 0] }], itemScale(rec.model));
    this._plan(rec, x, z, { ...opts, space: 0.4 });
    this.golds.push(rec);
    if (this.golds.length > LOOT.maxGold) this._evict(this.golds);
    if (rec.delay <= 0) this._launch(rec);
    this._dirty = true;
    return rec;
  }

  /** Town Portal Scroll ground drop (auto-pickup on walkover or click). */
  dropScroll(x, z, opts = {}) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    const rec = this._newRec('scroll', x, z, opts);
    rec.item = { name: 'Teleportrolle', rarity: 'magic', type: 'scroll', visual: { model: 'drop_scroll' } };
    rec.rarity = 'magic';
    rec.rim = [0.4, 0.7, 1.0, 0.8];
    rec.tint = [0.55, 0.85, 1.0];
    this._setupVisual(rec, [{ node: 'drop_scroll', off: [0, 0] }], 1.45);
    this._plan(rec, x, z, { ...opts, space: 0.45 });
    this.items.push(rec);
    if (this.items.length > LOOT.maxItems) this._evict(this.items);
    if (rec.delay <= 0) this._launch(rec);
    this._dirty = true;
    return rec;
  }

  _setupVisual(rec, parts, scale, thick = null) {
    const r = this.renderer;
    rec.vparts.length = 0;
    // a drop spawned before equipment.glb finished loading gets its meshes once the renderer is ready
    if (!r.ready) { rec.needsVisual = { parts, scale, thick }; this._needVis = true; return; }
    rec.needsVisual = null;
    _box.makeEmpty();
    for (const p of parts) {
      const part = r.part(p.node);
      if (!part) continue;
      const dr = part.dropRot;
      _q.setFromEuler(_e.set(dr[0] || 0, dr[1] || 0, dr[2] || 0, 'XYZ'));
      // drop_y lifts the posed mesh onto the ground; thickening grows the cross-section, so lift by the grown half too
      const L = new THREE.Matrix4().compose(_p.set(p.off[0], part.dropY * scale, p.off[1]), _q, _s.set(scale, scale, scale));
      if (thick) L.multiply(_m.makeScale(thick[0], thick[1], thick[2]));
      rec.vparts.push({ part, L });
      _pb.copy(part.box).applyMatrix4(L);
      _box.union(_pb);
    }
    if (_box.isEmpty()) _box.set(_p.set(-0.2, 0, -0.2), _v.set(0.2, 0.2, 0.2));
    else if (_box.min.y < -0.002) {
      // never below the ground (thickening / scaling can push part of the posed mesh under y = 0)
      const dy = -_box.min.y;
      for (const vp of rec.vparts) vp.L.elements[13] += dy;
      _box.min.y += dy; _box.max.y += dy;
    }
    _box.getCenter(_c);
    rec.cx = _c.x; rec.cy = Math.max(0.03, _c.y); rec.cz = _c.z;
    rec.topY = Math.max(0.1, _box.max.y);
    const bw = _box.max.x - _box.min.x, bd = _box.max.z - _box.min.z;
    rec.radius = Math.max(0.16, Math.max(bw, bd) * 0.5);
    rec.shR = Math.max(0.14, Math.min(0.55, Math.sqrt(Math.max(0.01, bw * bd)) * 0.55));
    rec.pickR = Math.max(0.8, Math.min(1.8, rec.radius / 0.35));
  }

  /** Landing spot + flight + bounce plan. */
  _plan(rec, x0, z0, o) {
    const b = o.burst;
    const rank = b ? b.rank : 'normal';
    const fountain = !!(b && b.fountain);
    const big = BIG.has(rank);
    let land;
    if (o.rain) {
      land = this._landing(x0, z0, { dist: [0, 0.7], space: o.space ?? LOOT.space, noLine: true });
    } else {
      const dist = big ? LOOT.dist.boss : fountain ? LOOT.dist.fountain : LOOT.dist.normal;
      land = this._landing(x0, z0, { ...o, dist, space: o.space ?? LOOT.space });
    }
    rec.tx = land.x; rec.tz = land.z;
    const dx = land.x - x0, dz = land.z - z0, dl = Math.hypot(dx, dz);
    const T = o.rain ? 0.55 + rnd() * 0.25 : big ? 0.95 + rnd() * 0.4 : fountain ? 0.75 + rnd() * 0.35 : 0.52 + rnd() * 0.16;
    const H = o.rain ? 0 : big ? 2.6 + rnd() * 1.6 : fountain ? 1.7 + rnd() * 1.3 : 0.85 + rnd() * 0.5;
    rec.fly = { x0, z0, y0: o.rain ? 6 + rnd() * 3 : 0.95 + rnd() * 0.25, x1: land.x, z1: land.z, T, H };
    rec.x = x0; rec.z = z0; rec.y = rec.fly.y0;
    // tumble: items flip end over end about a horizontal axis, gold piles spin flat with a wobble
    if (rec.kind === 'gold') rec.axis.set((rnd() - 0.5) * 0.5, 1, (rnd() - 0.5) * 0.5).normalize();
    else rec.axis.set(-(dz || rnd() - 0.5), (rnd() - 0.5) * 0.4, dx || rnd() - 0.5).normalize();
    rec.w = (rec.kind === 'gold' ? 7 : 9) + rnd() * 7;
    // two decaying hops along the flight direction, each only onto walkable ground
    const ux = dl > 1e-3 ? dx / dl : Math.cos(rec.yaw), uz = dl > 1e-3 ? dz / dl : Math.sin(rec.yaw);
    const nav = G.nav;
    let hx = land.x, hz = land.z;
    rec.hops.length = 0;
    const hopDefs = rec.kind === 'gold' ? [[0.18, 0.16, 0.18]] : [[0.32, 0.3, 0.24], [0.1, 0.09, 0.14]];
    for (const [d, h, t] of hopDefs) {
      let nx = hx + ux * d * (0.7 + rnd() * 0.6), nz = hz + uz * d * (0.7 + rnd() * 0.6);
      if (nav && !(nav.isWalkable(nx, nz, 0.3) && nav.lineClear(hx, hz, nx, nz, 0))) { nx = hx; nz = hz; }
      rec.hops.push({ x0: hx, z0: hz, x1: nx, z1: nz, h: h * (0.8 + rnd() * 0.4) * (o.rain ? 1.4 : 1), T: t });
      hx = nx; hz = nz;
    }
    rec.tx = hx; rec.tz = hz;
  }

  /** A free, reachable landing spot near (x0, z0): same nav region as the corpse, a clear line from it, spaced out. */
  _landing(x0, z0, o) {
    const nav = G.nav;
    let region = 0;
    if (nav && nav.regionAt) {
      region = nav.regionAt(x0, z0);
      if (!region && G.player) region = nav.regionAt(G.player.pos.x, G.player.pos.z);
    }
    const ok = (x, z) => !nav || (nav.isWalkable(x, z, 0.3) && (!region || nav.regionAt(x, z) === region));
    let base;
    const b = o.burst;
    if (b && b.n > 1) base = b.a0 + (b.i / b.n) * TAU * 1.618 + (rnd() - 0.5) * 0.7;
    else if (Number.isFinite(o.fromX) && Number.isFinite(o.fromZ) && Math.hypot(x0 - o.fromX, z0 - o.fromZ) > 0.2) base = Math.atan2(z0 - o.fromZ, x0 - o.fromX) + (rnd() - 0.5) * 1.8;
    else base = rnd() * TAU;
    const d0 = o.dist[0], d1 = o.dist[1];
    for (let k = 0; k < 14; k++) {
      const a = base + (k === 0 ? 0 : (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.62);
      const d = (d0 + rnd() * (d1 - d0)) * (1 - Math.min(0.55, k * 0.04));
      const x = x0 + Math.cos(a) * d, z = z0 + Math.sin(a) * d;
      if (!ok(x, z)) continue;
      if (nav && !o.noLine && !nav.lineClear(x0, z0, x, z, 0)) continue;
      if (k < 10 && this._crowded(x, z, o.space)) continue;
      return { x, z };
    }
    let s = null;
    if (nav) s = (region && nav.nearestInRegion ? nav.nearestInRegion(x0, z0, region, 0.3, 6) : null) || nav.nearestWalkable(x0, z0, 0.3, 6);
    return s || { x: x0, z: z0 };
  }

  _crowded(x, z, r) {
    const r2 = r * r;
    for (const L of [this.items, this.golds]) {
      for (let i = 0; i < L.length; i++) {
        const q = L[i];
        const dx = q.tx - x, dz = q.tz - z;
        if (dx * dx + dz * dz < r2) return true;
      }
    }
    return false;
  }

  _evict(list) {
    // oldest first, commons / small gold before anything better
    let best = -1, bestScore = Infinity;
    for (let i = 0; i < list.length; i++) {
      const q = list[i];
      const s = (q.kind === 'gold' ? 0 : RARITY_ORDER[q.rarity] * 1e6) + q.id;
      if (s < bestScore) { bestScore = s; best = i; }
    }
    if (best >= 0) this._remove(list[best]);
  }

  /** The drop pops out now: sound, pop sparkle, legendary event. */
  _launch(rec) {
    rec.phase = 'fly'; rec.t = 0;
    const f = rec.fly;
    if (rec.kind === 'gold') { this.counters.gold++; this._dirty = true; return; }
    this.counters.dropped++;
    const ord = RARITY_ORDER[rec.rarity];
    const col = RARITY_HEX[rec.rarity];
    if (isEventRarity(rec.rarity) && !rec.noEvent) this._event(rec);
    else G.audio?.play('loot_drop_' + rec.rarity, { x: f.x0, z: f.z0 });
    if (ord >= 2) G.fx?.burst('beam_sparkle', f.x0, 0.9, f.z0, { count: ord >= 3 ? 8 : 4, color: col, light: false });
    else if (ord === 1) G.fx?.burst('glint', f.x0, 1.0, f.z0, { count: 1, color: col, light: false, scale: 0.7 });
    G.events.emit('loot:dropped', { item: rec.item, x: rec.tx, z: rec.tz, ground: rec });
  }

  /** LEGENDARY / UNIQUE drop = event: loud stinger (non-positional), slow-mo (≤ 1 per 60 s), edge flash, shake. */
  _event(rec) {
    rec.event = true;
    this.counters.events++;
    const f = rec.fly;
    G.audio?.play('loot_drop_' + rec.rarity, { force: true });
    const now = G.time ? G.time.realNow : performance.now() / 1000;
    let slow = false;
    if (now - this.lastSlowMo >= LOOT.slowMo.cooldown && G.state === 'playing' && G.time) {
      this.lastSlowMo = now;
      G.time.slowMo(LOOT.slowMo.scale, LOOT.slowMo.dur);
      this.counters.slowMo++;
      slow = true;
    }
    G.fx?.screenFlash?.(rec.rarity === 'unique' ? '#ffe2a0' : '#ff9a3a', 0.16, 0.5, { edge: true });
    G.cam?.shake?.(0.2, 0.3);
    G.fx?.lightFlash?.(f.x0, 1.8, f.z0, RARITY_HEX[rec.rarity], 16, 8, 0.6);
    G.fx?.burst('beam_ember', f.x0, 1.0, f.z0, { count: 14, light: false });
    // a pillar of light shoots up where it popped: "something big just dropped" reads from across the screen
    G.fx?.column?.(f.x0, f.z0, { color: RARITY_HEX[rec.rarity], height: 14, dur: 0.9, width: 1.1, intensity: 1.1 });
    G.events.emit('loot:legendary', { item: rec.item, x: rec.tx, z: rec.tz, slowMo: slow });
  }

  // ------------------------------------------------------------------ pickup
  _find(id) {
    for (const L of [this.items, this.golds]) for (let i = 0; i < L.length; i++) if (L[i].id === id) return L[i];
    return null;
  }

  /** Pick a ground item up into the inventory. 'Inventory full' (toast + ui_error) when it does not fit. */
  pickup(groundId) {
    const rec = typeof groundId === 'object' && groundId ? groundId : this._find(groundId);
    if (!rec || rec.removed || rec.phase === 'wait' || rec.phase === 'pick') return false;
    if (rec.kind === 'gold') { this._collectGold(rec); return true; }
    if (rec.kind === 'scroll') {
      const added = G.economy?.addScrolls ? G.economy.addScrolls(1) : (G.character ? (G.character.scrolls = (G.character.scrolls || 0) + 1, 1) : 1);
      this.counters.picked++;
      const ghost = { ...rec, phase: 'pick', t: 0, beam: null, hum: null, light: null, gx: rec.x, gz: rec.z, gy: rec.y };
      this._remove(rec);
      this.ghosts.push(ghost);
      G.fx?.burst?.('beam_sparkle', rec.x, 0.4, rec.z, { count: 8, color: '#6f8dff', light: false, scale: 0.8 });
      G.audio?.play?.('paper_turn') || G.audio?.play?.('loot_magic');
      G.ui?.toast?.('+1 Teleportrolle erhalten', 2.0);
      return true;
    }
    if (!addToInventory(rec.item)) { this._full(rec); return false; }
    this.counters.picked++;
    const item = rec.item;
    // the drop flies into the hero (cosmetic ghost) and sparkles in its rarity colour
    const ghost = { ...rec, phase: 'pick', t: 0, beam: null, hum: null, light: null, gx: rec.x, gz: rec.z, gy: rec.y };
    this._remove(rec);
    this.ghosts.push(ghost);
    const col = RARITY_HEX[rec.rarity];
    G.fx?.burst(RARITY_ORDER[rec.rarity] >= 2 ? 'beam_sparkle' : 'glint', rec.x, 0.4, rec.z, { count: RARITY_ORDER[rec.rarity] >= 2 ? 6 : 1, color: col, light: false, scale: 0.7 });
    G.events.emit('item:pickup', { item, ground: rec });
    G.events.emit('loot:picked', { item });
    if (RARITY_ORDER[rec.rarity] >= 2) G.save?.autosave?.('loot');
    return true;
  }

  _full(rec) {
    this.counters.full++;
    const now = G.time ? G.time.realNow : 0;
    if (now - this._fullT > 1.2) {
      this._fullT = now;
      G.ui?.toast?.('Inventory full');
      G.audio?.play('ui_error');
      this.labels.message('Inventory full');
    }
    // the item hops in place: it is still there, it just does not fit
    if (rec && (rec.phase === 'rest')) {
      rec.phase = 'hop'; rec.hopI = 0; rec.t = 0; rec.qLand.identity(); rec.settled = false;
      rec.hops = [{ x0: rec.x, z0: rec.z, x1: rec.x, z1: rec.z, h: 0.22, T: 0.22 }];
      this._dirty = true;
    }
  }

  _collectGold(rec) {
    const n = addGold(rec.amount);
    this.counters.goldPicked++; this.counters.goldAmount += rec.amount;
    const p = G.player;
    this.labels.goldFloat(rec.amount);
    if (p) G.fx?.burst('gold', p.pos.x, 1.0, p.pos.z, { count: 5, scale: 0.6, light: false });
    this._remove(rec);
    G.events.emit('gold:pickup', { amount: rec.amount });
    G.events.emit('gold:picked', { amount: rec.amount, added: n });
  }

  _remove(rec) {
    if (rec.removed) return;
    rec.removed = true;
    this._beamOff(rec);
    const L = rec.kind === 'gold' ? this.golds : this.items;
    const i = L.indexOf(rec);
    if (i >= 0) L.splice(i, 1);
    this.labels.forget(rec);
    if (this._pending && this._pending.id === rec.id) this._pending = null;
    this._dirty = true;
  }

  /** Remove everything on the ground (area change / quit). */
  clear() {
    for (const rec of this.items) { this._beamOff(rec); rec.removed = true; }
    for (const rec of this.golds) { rec.removed = true; }
    this.items.length = 0; this.golds.length = 0; this.ghosts.length = 0;
    this._pending = null; this._horde = null;
    this.labels.clear();
    this._dirty = true;
    if (this.renderer.ready) { this.renderer.begin(); this.renderer.end(); }
  }

  // ------------------------------------------------------------------ input
  _onClick(e) {
    if (e.button !== 0 || G.state !== 'playing' || !G.player || !G.player.alive) return false;
    let rec = this.labels.hovered;
    if (rec && (rec.removed || rec.kind === 'gold' || rec.phase === 'wait' || rec.phase === 'pick' || !this.isShown(rec))) rec = null;
    if (!rec && G.input) {
      rec = this.labels.pickAt(G.input.mouse.x, G.input.mouse.y);
      if (rec && (rec.kind === 'gold' || rec.phase === 'wait' || rec.phase === 'pick')) rec = null;
    }
    if (!rec) rec = this._itemNear(e.x, e.z, 0.75);
    if (!rec) return false;
    this.walkToPickup(rec);
    return true;
  }

  _itemNear(x, z, r) {
    let best = null, bd = r * r;
    for (const q of this.items) {
      if (q.phase === 'wait' || q.phase === 'pick' || !this.isShown(q)) continue;
      const dx = q.x - x, dz = q.z - z, d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = q; }
    }
    return best;
  }

  /** Walk to a ground item and pick it up on arrival (picked at once when already in reach). */
  walkToPickup(rec) {
    const p = G.player;
    if (!p || !rec) return false;
    const d = Math.hypot(p.pos.x - rec.x, p.pos.z - rec.z);
    G.fx?.ring(rec.x, rec.z, RARITY_HEX[rec.rarity] || 0xffffff, 0.75, 0.3, { startRadius: 0.2, thickness: 0.3, intensity: 1.6 });
    if (d <= LOOT.reach) { this._pending = null; return this.pickup(rec.id); }
    p.moveTo(rec.x, rec.z);
    // a held button must not turn into hold-to-walk toward the cursor (the label floats above the item)
    if ('_heldT' in p) p._heldT = -1e9;
    this._pending = { id: rec.id };
    return true;
  }

  // ------------------------------------------------------------------ beams + hums (budgeted)
  _beamOn(rec) {
    const ord = RARITY_ORDER[rec.rarity];
    if (!G.fx || rec.beam) return;
    const H = LOOT.beamHeight[rec.rarity];
    const grow = rec.restT < 0.35;
    // the FX beam's own pool light sits right above the drop and blows the mesh out to white: a softer, higher light
    rec.beam = G.fx.beam(rec.x, rec.z, null, { rarity: rec.rarity, light: false, height: grow ? 0.05 : H, width: LOOT.beamWidth[rec.rarity] });
    // its ground disc (bright centre) also washed the item out under bloom: keep the ring, dim the hotspot
    const disc = rec.beam && rec.beam.e && rec.beam.e.disc;
    if (disc && disc.material && disc.material.uniforms && disc.material.uniforms.uAlpha) disc.material.uniforms.uAlpha.value *= LOOT.beamDisc[rec.rarity] ?? 1;
    rec.beamGrow = grow ? 0 : 1;
    const L = LOOT.beamLight[rec.rarity];
    if (L && G.lights) rec.light = G.lights.add({ x: rec.x, y: 2.6, z: rec.z, color: RARITY_HEX[rec.rarity], intensity: L[0], distance: L[1], decay: 1.5, priority: 2 });
    if (ord >= 2 && G.audio && G.audio.loop) {
      rec.hum = G.audio.loop(ord >= 3 ? 'loot_beam_hum_legendary_loop' : 'loot_beam_hum_loop', { x: rec.x, z: rec.z, vol: ord >= 3 ? 1 : 0.75, fadeIn: 1.2 });
    }
  }

  _beamOff(rec) {
    if (rec.beam) { rec.beam.remove(); rec.beam = null; }
    if (rec.light) { rec.light.remove(); rec.light = null; }
    if (rec.hum) { rec.hum.stop(0.5); rec.hum = null; }
  }

  _updateBeams() {
    const p = G.player;
    if (!p) return;
    const cand = this._bc || (this._bc = []);
    cand.length = 0;
    for (const rec of this.items) {
      const ord = RARITY_ORDER[rec.rarity];
      if (ord < 1) continue;
      if (rec.phase !== 'rest' || !this.isShown(rec)) { this._beamOff(rec); continue; }
      const d = Math.hypot(rec.x - p.pos.x, rec.z - p.pos.z);
      if (d > LOOT.beamRange[rec.rarity]) { this._beamOff(rec); continue; }
      rec._bd = d;
      cand.push(rec);
    }
    cand.sort((a, b) => RARITY_ORDER[b.rarity] - RARITY_ORDER[a.rarity] || a._bd - b._bd);
    const used = { magic: 0, rare: 0, legendary: 0, unique: 0 };
    for (const rec of cand) {
      if (used[rec.rarity] < LOOT.beamCap[rec.rarity]) { used[rec.rarity]++; if (!rec.beam) this._beamOn(rec); }
      else this._beamOff(rec);
    }
  }

  // ------------------------------------------------------------------ frame
  update(dt, rdt) {
    this._hideCommon = this.filter === 'hideCommon';
    const st = G.state;
    if (st === 'playing' && G.input?.pressed('lootFilter')) this.toggleFilter();
    if (!this.renderer.ready) return;
    if (this._needVis) {
      this._needVis = false;
      for (const L of [this.items, this.golds]) for (const rec of L) if (rec.needsVisual) this._setupVisual(rec, rec.needsVisual.parts, rec.needsVisual.scale, rec.needsVisual.thick);
    }
    let moving = 0;
    const p = G.player;
    const canPick = !!(p && p.alive && st === 'playing');
    // items + gold physics
    for (const L of [this.items, this.golds]) {
      for (let i = L.length - 1; i >= 0; i--) {
        const rec = L[i];
        if (rec.phase === 'rest') {
          rec.restT += dt;
          if (rec.kind === 'scroll' && canPick && Math.hypot(rec.x - p.pos.x, rec.z - p.pos.z) < 1.1 + (p.radius || 0.4)) {
            this.pickup(rec);
            continue;
          }
          if (rec.kind !== 'gold') continue;
        }
        else if (this._step(rec, dt)) moving++;
        if (rec.kind === 'gold' && canPick) this._goldMagnet(rec, dt, p) && moving++;
        if (rec.kind === 'scroll' && canPick && rec.phase === 'hop' && Math.hypot(rec.x - p.pos.x, rec.z - p.pos.z) < 1.1 + (p.radius || 0.4)) {
          this.pickup(rec);
        }
      }
    }
    // pickup ghosts
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const g = this.ghosts[i];
      g.t += Math.max(dt, rdt * 0.5);
      if (g.t >= 0.22) { this.ghosts.splice(i, 1); this._dirty = true; continue; }
      moving++;
    }
    // walk-to-pickup order
    if (this._pending) this._updatePending(p);
    // resting gold piles (and commons / magic items) catch the light now and then: a tiny star glint
    if (dt > 0 && p && G.fx) this._glints(dt, p);
    // beams: budget every 0.25 s (or right after something landed / the filter changed)
    this._beamT -= rdt;
    if (this._beamT <= 0 || this._beamDirty) { this._beamT = 0.25; this._beamDirty = false; this._updateBeams(); }
    for (const rec of this.items) {
      if (rec.beam && rec.beamGrow < 1) {
        rec.beamGrow = Math.min(1, rec.beamGrow + rdt / 0.5);
        const k = rec.beamGrow, e = 1 - Math.pow(1 - k, 3);
        rec.beam.set({ height: Math.max(0.05, LOOT.beamHeight[rec.rarity] * e * (1 + 0.12 * Math.sin(k * Math.PI))) });
      }
    }
    if (moving || this._dirty) { this._dirty = false; this._render(); }
  }

  _glints(dt, p) {
    this._glintT = (this._glintT || 0) - dt;
    if (this._glintT > 0) return;
    this._glintT = 0.16;                       // ≤ ~6 glints per second over the whole field
    const n = this.golds.length + this.items.length;
    if (!n) return;
    for (let tries = 0; tries < 3; tries++) {
      const k = Math.floor(rnd() * n);
      const rec = k < this.golds.length ? this.golds[k] : this.items[k - this.golds.length];
      if (!rec || rec.phase !== 'rest' || !this.isShown(rec) || rec.beam) continue;
      if (Math.abs(rec.x - p.pos.x) > 16 || Math.abs(rec.z - p.pos.z) > 16) continue;
      const gold = rec.kind === 'gold';
      G.fx.burst('glint', rec.x + (rnd() - 0.5) * rec.radius, rec.topY * 0.8, rec.z + (rnd() - 0.5) * rec.radius,
        { count: 1, color: gold ? 0xffe6a0 : rec.rarity === 'magic' ? 0xb0c4ff : 0xfff4e0, light: false, scale: gold ? 0.55 : 0.4 });
      return;
    }
  }

  /** Advance one drop's flight / hops. Returns true while it moves. */
  _step(rec, dt) {
    if (rec.phase === 'wait') {
      rec.delay -= dt;
      if (rec.delay <= 0) this._launch(rec);
      return rec.phase !== 'wait';
    }
    if (rec.phase === 'magnet') return true;
    rec.t += dt;
    if (rec.phase === 'fly') {
      const f = rec.fly;
      const u = Math.min(1, rec.t / f.T);
      rec.x = f.x0 + (f.x1 - f.x0) * u;
      rec.z = f.z0 + (f.z1 - f.z0) * u;
      rec.y = (1 - u) * f.y0 + 4 * f.H * u * (1 - u);
      if (f.H === 0) rec.y = f.y0 * (1 - u * u);   // rain: falls and accelerates
      rec.ang += rec.w * dt;
      // trail: magic glints, rare sparkles, legendary embers
      const ord = rec.kind === 'gold' ? 0 : RARITY_ORDER[rec.rarity];
      if (ord >= 1 && G.fx) {
        rec.trailT -= dt;
        if (rec.trailT <= 0) {
          rec.trailT = ord >= 3 ? 0.025 : 0.05;
          const preset = ord >= 3 ? 'beam_ember' : ord === 2 ? 'beam_sparkle' : 'glint';
          G.fx.burst(preset, rec.x, rec.y + rec.cy, rec.z, { count: ord >= 3 ? 2 : 1, color: RARITY_HEX[rec.rarity], light: false, scale: ord >= 3 ? 1 : 0.45 });
        }
      }
      if (u >= 1) this._touchdown(rec);
      return true;
    }
    if (rec.phase === 'hop') {
      const h = rec.hops[rec.hopI];
      const u = Math.min(1, rec.t / h.T);
      rec.x = h.x0 + (h.x1 - h.x0) * u;
      rec.z = h.z0 + (h.z1 - h.z0) * u;
      rec.y = 4 * h.h * u * (1 - u);
      const total = rec.hops.length;
      rec.settleK = smooth(Math.min(1, (rec.hopI + u) / total));
      if (u >= 1) {
        rec.hopI++;
        rec.t = 0;
        if (rec.hopI >= rec.hops.length) this._rest(rec);
        else if (rec.kind !== 'gold' && rec.hops[rec.hopI].h > 0.05) G.audio?.play('loot_land', { x: rec.x, z: rec.z, vol: 0.45 });
      }
      return true;
    }
    if (rec.phase === 'pick') return true;
    return false;
  }

  _touchdown(rec) {
    rec.y = 0;
    rec.x = rec.fly.x1; rec.z = rec.fly.z1;
    _qt.setFromAxisAngle(rec.axis, rec.ang);
    rec.qLand.copy(_qt);
    rec.settleK = 0;
    if (!rec.landed) {
      rec.landed = true;
      this.counters.landed++;
      if (rec.kind === 'gold') G.audio?.play('loot_gold_drop', { x: rec.x, z: rec.z });
      else G.audio?.play('loot_land', { x: rec.x, z: rec.z });
      G.fx?.burst('dust', rec.x, 0.05, rec.z, { count: 3, scale: 0.45, speed: 0.5, light: false });
      const ord = rec.kind === 'gold' ? 0 : RARITY_ORDER[rec.rarity];
      if (ord >= 3) {
        const col = RARITY_HEX[rec.rarity];
        G.fx?.ring(rec.x, rec.z, col, 2.8, 0.7, { startRadius: 0.2, thickness: 0.28, intensity: 2.4 });
        G.fx?.burst('gold', rec.x, 0.3, rec.z, { count: 26, color: col, light: false });
        G.fx?.burst('beam_sparkle', rec.x, 0.2, rec.z, { count: 10, color: rec.rarity === 'unique' ? 0xfff0b0 : 0xffb050, light: false });
        G.fx?.lightFlash?.(rec.x, 1.4, rec.z, col, 14, 6, 0.5);
      } else if (ord === 2) {
        G.fx?.ring(rec.x, rec.z, RARITY_HEX.rare, 1.5, 0.45, { startRadius: 0.15, thickness: 0.22, intensity: 1.6 });
      }
    }
    if (rec.hops.length) { rec.phase = 'hop'; rec.hopI = 0; rec.t = 0; } else this._rest(rec);
  }

  _rest(rec) {
    const h = rec.hops[rec.hops.length - 1];
    if (h) { rec.x = h.x1; rec.z = h.z1; }
    rec.y = 0; rec.phase = 'rest'; rec.settled = true; rec.restT = 0; rec.settleK = 1;
    rec.qLand.identity();
    rec.tx = rec.x; rec.tz = rec.z;
    if (rec.kind !== 'gold' && RARITY_ORDER[rec.rarity] >= 1) this._beamDirty = true;
    this._dirty = true;
  }

  _goldMagnet(rec, dt, p) {
    if (rec.phase === 'wait' || rec.phase === 'fly') return false;
    const dx = p.pos.x - rec.x, dz = p.pos.z - rec.z;
    const d = Math.hypot(dx, dz);
    if (rec.phase !== 'magnet') {
      if (rec.phase === 'hop' && rec.hopI === 0 && rec.t < 0.05) return false;
      if (d > LOOT.goldMagnet + (p.radius || 0.45)) return false;
      rec.phase = 'magnet'; rec.mv = 2.5; rec.my = rec.y; rec.md = Math.max(0.3, d); rec.qLand.identity(); rec.settleK = 1;
    }
    rec.mv += 26 * dt;
    if (d <= LOOT.goldPick || rec.mv * dt >= d) { this._collectGold(rec); return true; }
    const step = Math.min(d, rec.mv * dt);
    rec.x += dx / d * step; rec.z += dz / d * step;
    const k = 1 - Math.min(1, (d - step) / rec.md);
    rec.y = Math.sin(k * Math.PI) * 0.55 + k * 0.6;
    rec.ang += 14 * dt;
    return true;
  }

  _updatePending(p) {
    const pend = this._pending;
    const rec = this._find(pend.id);
    if (!rec || rec.removed || !p || !p.alive || G.state !== 'playing') { this._pending = null; return; }
    const d = Math.hypot(p.pos.x - rec.x, p.pos.z - rec.z);
    if (d <= LOOT.reach) {
      this._pending = null;
      p.stop();
      this.pickup(rec.id);
      return;
    }
    // re-ordered elsewhere (a click on the ground, an attack) or stopped short → drop the order
    const dest = p.dest;
    if (!dest || Math.hypot(dest.x - rec.x, dest.z - rec.z) > 2.5) this._pending = null;
  }

  toggleFilter() {
    const on = this.filter !== 'hideCommon';
    this.filter = on ? 'hideCommon' : 'all';
    this._hideCommon = on;
    G.ui?.toast?.(on ? 'Loot filter: common items hidden' : 'Loot filter: showing all items');
    G.audio?.play('ui_toggle');
    return this.filter;
  }

  // ------------------------------------------------------------------ rendering
  _render() {
    const r = this.renderer;
    r.begin();
    const hov = this.labels.hovered;
    for (const L of [this.items, this.golds]) {
      for (let i = 0; i < L.length; i++) {
        const rec = L[i];
        if (rec.phase === 'wait' || !this.isShown(rec)) continue;
        this._drawRec(rec, rec === hov, 1);
      }
    }
    for (const g of this.ghosts) {
      const k = Math.min(1, g.t / 0.22);
      const p = G.player;
      const e = k * k;
      if (p) { g.x = g.gx + (p.pos.x - g.gx) * e; g.z = g.gz + (p.pos.z - g.gz) * e; }
      g.y = g.gy + Math.sin(k * Math.PI * 0.5) * 1.0;
      g.phase = 'pick';
      this._drawRec(g, false, 1 - 0.85 * e);
    }
    r.end();
  }

  _drawRec(rec, hovered, scale) {
    const r = this.renderer;
    _qy.setFromAxisAngle(_Y, rec.yaw);
    if (rec.phase === 'fly' || rec.phase === 'magnet') _qt.setFromAxisAngle(rec.axis, rec.ang);
    else if (rec.phase === 'hop') _qt.copy(rec.qLand).slerp(_I, rec.settleK);
    else _qt.identity();
    _q.copy(_qy).multiply(_qt);
    _c.set(rec.cx, rec.cy, rec.cz);
    _v.copy(_c).applyQuaternion(_q).multiplyScalar(scale);
    // (rec.x, rec.z) is the drop's visual centre on the ground; it rotates about its own centre
    _p.set(rec.x - _v.x, groundY(rec.x, rec.z) + rec.y + _c.y - _v.y, rec.z - _v.z);
    _F.compose(_p, _q, _s.set(scale, scale, scale));
    const rim = rec.rim;
    const hk = hovered ? 1.9 : 1;
    _glow[0] = hovered ? Math.min(1, rim[0] * 0.6 + 0.45) : rim[0];
    _glow[1] = hovered ? Math.min(1, rim[1] * 0.6 + 0.42) : rim[1];
    _glow[2] = hovered ? Math.min(1, rim[2] * 0.6 + 0.38) : rim[2];
    _glow[3] = Math.max(hovered ? 0.55 : 0, rim[3] * hk);
    for (let i = 0; i < rec.vparts.length; i++) {
      const vp = rec.vparts[i];
      _m.multiplyMatrices(_F, vp.L);
      const prims = vp.part.prims;
      for (let j = 0; j < prims.length; j++) r.push(prims[j], _m, rec.tint, _glow);
    }
    if (rec.phase === 'pick') return;
    // contact shadow (shrinks + fades with height) and the rarity glow on the ground
    const y = Math.max(0, rec.y);
    const sh = (rec.shR || rec.radius) * 1.3 * (1 - Math.min(0.55, y * 0.22));
    const sa = 0.55 * (1 - Math.min(0.75, y * 0.3));
    let rgb = null, gr = 0, gi = 0;
    if (rec.kind === 'gold') { if (y < 0.3) { rgb = _goldRgb; gr = rec.radius * 1.6 + 0.2; gi = 0.28; } }
    else {
      const dd = RARITY_DISC[rec.rarity];
      if (dd && dd[1] > 0 && (rec.phase === 'rest' || rec.phase === 'hop')) {
        rgb = _rarityRgb[rec.rarity]; gr = (rec.radius * 1.2 + 0.35) * dd[0]; gi = dd[1] * (rec.beam ? 0.18 : 1) * (hovered ? 1.5 : 1);
      } else if (hovered) { rgb = _rarityRgb.common; gr = rec.radius * 1.3 + 0.3; gi = 0.35; }
    }
    r.disc(rec.x, rec.z, sh, sa, rgb, gr, gi);
  }

  // ------------------------------------------------------------------ info (debug)
  info() {
    return {
      items: this.items.length, golds: this.golds.length, ghosts: this.ghosts.length,
      beams: this.items.reduce((n, r) => n + (r.beam ? 1 : 0), 0), hums: this.items.reduce((n, r) => n + (r.hum ? 1 : 0), 0),
      labels: this.labels.visibleCount, edgeGlints: this.labels.edgeGlints, hovered: this.labels.hovered ? this.labels.hovered.id : null,
      filter: this.filter, showAll: this.showAll, pending: this._pending ? this._pending.id : null,
      settled: this.items.filter((r) => r.settled).length,
      batches: this.renderer.stats.batches, instances: this.renderer.stats.instances, drawCalls: this.renderer.drawCalls(),
      counters: { ...this.counters }, lastSlowMo: this.lastSlowMo,
    };
  }
}

const _goldRgb = hexToRgb(GOLD_HEX);
const _rarityRgb = Object.fromEntries(Object.entries(RARITY_HEX).map(([k, v]) => [k, hexToRgb(v)]));
