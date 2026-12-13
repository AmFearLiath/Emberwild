// G.chests — loot chests (Brief #20): normal, ornate (guaranteed rare) and cursed (an ambush wakes around you with a
// warning; the chest only opens after every wave is dead). env_props chest_* pieces with their hinged lid child
// animated open; sound via 'chest:opened'; loot via G.items.rollChest + G.loot.spawnDrops (items fly out of the front).
// Opened chests stay open when the area is re-entered (character.worldState).
//
//   G.chests.place(type, x, z, {rot, level, id}) → rec      types: normal, ornate, cursed
//   G.chests.open(rec) · list · ambush (active cursed ambush or null)
import * as THREE from 'three';
import { G } from '../core/G.js';
import { AREA_VARIANTS } from '../entities/monsters/types.js';
import { cloneNode, root, addCollider, removeCollider, placeId, isUsed, markUsed, rollCtx, areaLevel, hash01, TAU, clamp, isGlow } from './common.js';
import { groundY } from '../world/ground.js';

const TYPES = {
  normal: { piece: 'chest_normal', label: 'Weathered Chest', color: '#e0d2b0', light: null, r: 0.6 },
  ornate: { piece: 'chest_ornate', label: 'Ornate Chest', color: '#f2c75c', light: 0xffc060, r: 0.7 },
  cursed: { piece: 'chest_cursed', label: 'Cursed Chest', color: '#9fe87a', light: 0x6cff5a, r: 0.72 },
};
const LID_OPEN = -1.95;

const easeOutBack = (t) => { const c1 = 1.7, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };

export class Chests {
  constructor() {
    this.list = [];
    this.queue = [];
    this.ready = false;
    this.ambush = null;
    this.opened = 0;
    this.timers = [];
  }

  setReady() {
    this.ready = true;
    const q = this.queue; this.queue = [];
    for (const [t, x, z, o] of q) this.place(t, x, z, o);
  }

  place(type, x, z, opts = {}) {
    const T = TYPES[type] ? type : 'normal';
    if (!this.ready) { this.queue.push([T, x, z, opts]); return { queued: true, type: T, x, z }; }
    const D = TYPES[T];
    const obj = cloneNode(D.piece);
    if (!obj) return null;
    const id = opts.id || placeId('chest_' + T, x, z);
    const rot = opts.rot ?? hash01(id) * TAU;
    obj.position.set(x, groundY(x, z), z);
    obj.rotation.y = rot;
    obj.name = 'chest_' + T;
    let lid = null;
    obj.traverse((o) => { if (!lid && o !== obj && /_lid$/.test(o.name)) lid = o; });
    // the glow seams of cursed / ornate chests get their own material so they can pulse / die out
    const glows = [];
    obj.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const out = mats.map((m) => { if (isGlow(m)) { const c = m.clone(); glows.push(c); return c; } return m; });
      o.material = Array.isArray(o.material) ? out : out[0];
    });
    root().add(obj);
    const rec = {
      guard: opts.guard, onOpen: opts.onOpen, loot: opts.loot,   // Dungeons: Schloss, Signal, fester Inhalt
      id, type: T, x, z, rot, obj, lid, glows, level: opts.level || null, opened: false, opening: -1, state: 'closed',
      collider: addCollider(x, z, D.r * 0.85), handle: null, light: null, pos: { x, z },
    };
    if (D.light && G.lights) rec.light = G.lights.add({ x: x, y: 1.3, z: z, color: D.light, intensity: T === 'cursed' ? 7 : 5, distance: 4.5, flicker: T === 'cursed' ? 0.15 : 0.05, priority: 0.3 });
    if (isUsed(id)) {
      rec.opened = true; rec.state = 'open';
      if (lid) lid.rotation.x = LID_OPEN;
      for (const m of glows) m.emissiveIntensity *= 0.15;
      if (rec.light) { rec.light.remove?.(); rec.light = null; }
    } else if (G.interact) {
      rec.handle = G.interact.add({
        id: 'c:' + id, x, z, r: D.r, y: 1.0, label: opts.label || D.label, color: D.color, object: obj,
        sub: opts.sub ? opts.sub : T === 'cursed' ? 'Something inside is breathing' : '',
        enabled: () => rec.state === 'closed',
        onUse: () => this.open(rec),
      });
    }
    this.list.push(rec);
    if (opts.propKey) {
      G.fieldProps?.add({
        key: opts.propKey, name: 'Truhe', x, z, rot, radius: D.r, col: D.r, obj, removable: () => rec.opened,
        locked: () => (rec.state === 'ambush' ? 'Erst den Hinterhalt überstehen' : null),
        move: (e, off) => {
          Object.assign(rec, { x: e.x, z: e.z, rot: e.rot }); rec.pos.x = e.x; rec.pos.z = e.z;
          obj.visible = !off; obj.position.set(e.x, 0, e.z); obj.rotation.y = e.rot;
          Object.assign(rec.collider, { x: e.x, z: e.z, solid: !off });
          if (rec.handle) { rec.handle.x = e.x; rec.handle.z = e.z; }
          rec.light?.set({ x: e.x, z: e.z });
        },
      });
    }
    return rec;
  }

  /** area:enter — chests opened in an earlier visit of this area instance stay open. */
  refreshUsed() {
    for (const rec of this.list) {
      if (rec.state !== 'closed' || !isUsed(rec.id)) continue;
      rec.state = 'open'; rec.opened = true;
      if (rec.lid) rec.lid.rotation.x = LID_OPEN;
      for (const m of rec.glows) m.emissiveIntensity *= 0.15;
      try { rec.light?.remove?.(); } catch (e) { /* pool cleared */ }
      rec.light = null;
      rec.handle?.remove(); rec.handle = null;
    }
  }

  open(rec) {
    if (!rec || rec.state !== 'closed' || (rec.guard && !rec.guard())) return false;
    const p = G.player;
    if (p) { p.rot = Math.atan2(rec.x - p.pos.x, rec.z - p.pos.z); p.lockMovement?.(0.35); p.model?.play?.('Cast', { once: true, fade: 0.06 }); }
    if (rec.type === 'cursed') return this._startAmbush(rec);
    this._openLid(rec);
    return true;
  }

  _openLid(rec) {
    rec.state = 'opening';
    rec.opening = 0;
    rec.handle?.remove(); rec.handle = null;
    this.opened++;
    markUsed(rec.id);
    G.events.emit('chest:opened', { chest: rec, kind: rec.type });
    rec.onOpen?.(rec);
    const front = { x: rec.x + Math.sin(rec.rot) * 0.6, z: rec.z + Math.cos(rec.rot) * 0.6 };
    const col = rec.type === 'ornate' ? 0xffc870 : rec.type === 'cursed' ? 0x8cff6a : 0xffd9a0;
    G.fx?.lightFlash?.(rec.x, 1.2, rec.z, col, rec.type === 'normal' ? 10 : 18, 6, 0.45);
    G.fx?.burst?.('gold', front.x, 0.7, front.z, { count: rec.type === 'normal' ? 10 : 22, light: false });
    if (rec.type !== 'normal') G.fx?.ring?.(rec.x, rec.z, col, 2.6, 0.5, { startRadius: 0.4, thickness: 0.25, intensity: 1.4 });
    G.cam?.shake?.(0.06, 0.1);
    // loot pops out of the front when the lid is up
    const roll = () => {
      if (!G.items || !G.items.rollChest || !G.loot) return;
      try {
        const drops = G.items.rollChest(rollCtx({ kind: rec.type, level: Math.max(rec.level || 0, rollCtx().level) }));
        G.loot.spawnDrops(drops, front.x, front.z, { consumables: true, fromX: rec.x - Math.sin(rec.rot), fromZ: rec.z - Math.cos(rec.rot), rank: rec.type === 'normal' ? 'champion' : 'rare', fountain: true });
      } catch (e) { console.error('[chests] loot', e); }
    };
    this.timers.push({ t: 0.32, fn: () => (rec.loot ? rec.loot(rec, front, roll) : roll()) });
  }

  // ------------------------------------------------------------------ cursed chest ambush
  _startAmbush(rec) {
    if (this.ambush) return false;
    const spec = (G.items && G.items.CHESTS && G.items.CHESTS.cursed && G.items.CHESTS.cursed.ambush) || { waves: 2, perWave: [10, 16], champions: 1, delay: 1.2, text: 'The chest was a lure. Something wakes.' };
    rec.state = 'ambush';
    rec.handle && (rec.handle.label = 'Cursed Chest', rec.handle.sub = 'Slay the ambush');
    G.audio?.play?.('world_chest_cursed', { x: rec.x, z: rec.z });   // the cursed snarl ('chest:opened' fires when it really opens)
    G.events.emit('ambush:start', { chest: rec });
    G.ui?.notify?.({ kind: 'danger', title: G.t('herald.ambush'), text: G.t('herald.ambush_text'), urgent: true });
    G.audio?.play?.('elite_spawn', { x: rec.x, z: rec.z });
    G.audio?.music?.setIntensity?.(1);
    // warning: the lid snaps, a green shock ring, telegraph circles where they will claw out of the ground
    rec.opening = 0; rec.snap = 0;
    G.fx?.ring?.(rec.x, rec.z, 0x5ad040, 6, 0.8, { startRadius: 0.5, thickness: 0.3, intensity: 1.1 });
    G.fx?.burst?.('poison', rec.x, 0.8, rec.z, { count: 24 });
    G.fx?.lightFlash?.(rec.x, 1.5, rec.z, 0x6cff5a, 9, 6, 0.5);
    G.cam?.shake?.(0.25, 0.35);
    const a = this.ambush = { chest: rec, wave: 0, waves: spec.waves || 2, spec, members: [], t: 0, spawnT: spec.delay ?? 1.2, done: false };
    this._telegraphWave(a);
    return true;
  }

  _telegraphWave(a) {
    const p = G.player;
    const cx = p ? p.pos.x : a.chest.x, cz = p ? p.pos.z : a.chest.z;
    a.spots = [];
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * TAU + Math.random() * 0.6;
      const d = 6.5 + Math.random() * 2.5;
      let x = cx + Math.sin(ang) * d, z = cz + Math.cos(ang) * d;
      const s = G.nav ? G.nav.nearestWalkable(x, z, 0.5, 4) : { x, z };
      if (!s) continue;
      a.spots.push(s);
      G.fx?.telegraph?.('circle', { x: s.x, z: s.z, r: 1.4, delay: a.spawnT });
    }
    if (!a.spots.length) a.spots.push({ x: cx + 5, z: cz });
  }

  _spawnWave(a) {
    const area = (G.world && G.world.id) || 'greyfields';
    const V = AREA_VARIANTS[area] || AREA_VARIANTS.greyfields;
    const [lo, hi] = a.spec.perWave || [10, 16];
    const n = Math.round(lo + Math.random() * (hi - lo));
    const level = areaLevel();
    const M = G.monsters;
    if (!M) { a.members = []; return; }
    const per = Math.ceil(n / a.spots.length);
    let left = n;
    for (const s of a.spots) {
      const k = Math.min(per, left);
      if (k <= 0) break;
      left -= k;
      const mix = [{ type: V.ghouls || 'ghoul', n: Math.max(1, k - 1) }];
      if (k > 1) mix.push({ type: Math.random() < 0.5 ? 'archer' : (V.knights || 'knight'), n: 1 });
      try {
        const out = M.spawnPack('mixed', s.x, s.z, k, { mix, level, aggro: true, emerge: true, packTag: 'ambush' }) || [];
        a.members.push(...out);
      } catch (e) { console.error('[chests] ambush spawn', e); }
      G.fx?.burst?.('dust', s.x, 0.3, s.z, { count: 18 });
      G.fx?.burst?.('poison', s.x, 0.4, s.z, { count: 10 });
    }
    // the last wave brings the champion(s)
    if (a.wave === a.waves - 1 && (a.spec.champions || 0) > 0 && M.spawnElitePack) {
      const s = a.spots[0];
      for (let i = 0; i < a.spec.champions; i++) {
        try { const out = M.spawnElitePack(s.x, s.z, { rank: 'champion', level }); if (Array.isArray(out)) a.members.push(...out); } catch (e) { console.error('[chests] ambush elite', e); }
      }
    }
    for (const m of a.members) { if (m && m.alive) { try { M._aggro?.(m, G.player, true); } catch (e) { /* optional */ } } }
    G.audio?.play?.('elite_spawn', { x: a.spots[0].x, z: a.spots[0].z });
  }

  _updateAmbush(dt) {
    const a = this.ambush;
    if (!a) return;
    a.t += dt;
    if (a.spawnT > 0) {
      a.spawnT -= dt;
      if (a.spawnT <= 0) this._spawnWave(a);
      return;
    }
    let alive = 0;
    for (const m of a.members) if (m && m.alive) alive++;
    if (alive > 0) return;
    a.wave++;
    a.members = [];
    if (a.wave < a.waves) {
      G.ui?.toast?.('More of them claw out of the earth!', 2.5);
      a.spawnT = 1.4;
      this._telegraphWave(a);
      return;
    }
    // cleared: the curse breaks, the chest opens
    this.ambush = null;
    const rec = a.chest;
    G.events.emit('ambush:cleared', { chest: rec });
    G.ui?.toast?.('The curse is broken. The chest yields.', 3);
    G.fx?.burst?.('holy', rec.x, 0.8, rec.z, { count: 24 });
    rec.state = 'closed';
    this._openLid(rec);
  }

  update(dt) {
    if (this.timers.length) {
      for (let i = this.timers.length - 1; i >= 0; i--) {
        const t = this.timers[i];
        t.t -= dt;
        if (t.t <= 0) { this.timers.splice(i, 1); try { t.fn(); } catch (e) { console.error('[chests] timer', e); } }
      }
    }
    this._updateAmbush(dt);
    const now = G.time ? G.time.now : performance.now() / 1000;
    for (const rec of this.list) {
      if (rec.state === 'opening' && rec.lid) {
        rec.opening += dt / 0.55;
        const u = clamp(rec.opening, 0, 1);
        rec.lid.rotation.x = LID_OPEN * easeOutBack(u);
        if (u >= 1) { rec.state = 'open'; rec.lid.rotation.x = LID_OPEN; for (const m of rec.glows) m.emissiveIntensity *= 0.2; if (rec.light) { rec.light.remove?.(); rec.light = null; } }
      } else if (rec.state === 'ambush' && rec.lid) {
        // the lid chatters (teeth) while the ambush lives
        rec.snap = (rec.snap || 0) + dt;
        rec.lid.rotation.x = -Math.abs(Math.sin(rec.snap * 9)) * 0.22;
        for (const m of rec.glows) m.emissiveIntensity = 3 + Math.sin(rec.snap * 7) * 1.5;
      } else if (rec.state === 'closed' && rec.type === 'cursed') {
        // breathing seams
        for (const m of rec.glows) m.emissiveIntensity = 2.2 + Math.sin(now * 2.4) * 0.9;
      }
      // an unopened chest catches the eye now and then (a glint on the lock)
      if (rec.state === 'closed' && G.player && dt > 0) {
        rec.glintT = (rec.glintT ?? Math.random() * 3) - dt;
        if (rec.glintT <= 0) {
          rec.glintT = 2.2 + Math.random() * 2.5;
          const dx = G.player.pos.x - rec.x, dz = G.player.pos.z - rec.z;
          if (dx * dx + dz * dz < 900) G.fx?.burst?.('glint', rec.x + Math.sin(rec.rot) * 0.4, 0.55, rec.z + Math.cos(rec.rot) * 0.4, { count: 1, light: false });
        }
      }
    }
  }

  clear() {
    for (const rec of this.list) {
      removeCollider(rec.collider);
      rec.handle?.remove();
      try { rec.light?.remove?.(); } catch (e) { /* pool cleared */ }
      root().remove(rec.obj);
      for (const m of rec.glows) m.dispose();
    }
    this.list = [];
    this.queue = [];
    this.ambush = null;
    this.timers = [];
  }

  info() { return { placed: this.list.length, opened: this.opened, ambush: this.ambush ? { wave: this.ambush.wave, alive: this.ambush.members.filter((m) => m && m.alive).length } : null }; }
}
