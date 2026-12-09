// Ground effects with tick damage (burning ground, frost fields, poison pools, flood water, lava spit pools).
// G.combat.groundEffects.add({x, z, r, dur, faction, tick, hit, status, visual: 'fire'|'frost'|'poison'|'water'|'lava',
//   source, follow, onTick(targets, ge), light, sound}) → handle {remove(), x, z, r, t, dur}.
// Visuals via G.fx.groundPatch(kind, x, z, r, dur) when the FX builder provides it; otherwise particles + a decal here.
import { G } from '../core/G.js';
import { queryShape, targetFaction } from './aoe.js';
import { LIGHTS } from './tuning.js';

const KIND = {
  fire: { burst: 'fire', extra: 'ember', decal: 'burn', light: 0xff7a2a, sound: 'world_fire_ground_loop' },
  lava: { burst: 'fire', extra: 'smoke', decal: 'scorch', light: 0xff5a1a, sound: 'world_fire_ground_loop' },
  frost: { burst: 'frost', extra: null, decal: 'frost', light: 0x7fc4ff, sound: 'skill_rimeBurst_field_loop' },
  poison: { burst: 'poison', extra: null, decal: 'poison', light: 0x7adf3a, sound: null },
  water: { burst: 'water', extra: null, decal: 'water', light: null, sound: 'world_flood_loop' },
};

export class GroundEffects {
  constructor(combat) {
    this.combat = combat;
    this.live = [];
  }

  add(o = {}) {
    const kind = KIND[o.visual] ? o.visual : 'fire';
    const k = KIND[kind];
    const ge = {
      kind, x: o.x ?? 0, z: o.z ?? 0, r: o.r ?? 2, dur: o.dur ?? 4, t: 0, tick: Math.max(0.1, o.tick ?? 0.5), tickT: 0.05,
      ticks: 0, faction: o.faction, hit: o.hit || null, status: o.status || null, source: o.source || (o.hit && o.hit.source) || null,
      follow: o.follow || null, onTick: o.onTick || null, handle: null, light: null, loop: null, fxT: 0, done: false,
    };
    ge.remove = () => this._end(ge);
    const fx = G.fx;
    if (fx && typeof fx.groundPatch === 'function') {
      try { ge.handle = fx.groundPatch(kind, ge.x, ge.z, ge.r, ge.dur); } catch (e) { ge.handle = null; }
    }
    if (!ge.handle && fx) fx.decal(k.decal, ge.x, ge.z, { size: ge.r * 2.1, life: ge.dur + 1.5, alpha: kind === 'water' ? 0.7 : 0.85 });
    if (k.light && o.light !== false && G.lights && this.live.filter((g) => g.light).length < LIGHTS.groundEffects) {
      ge.light = G.lights.add({ x: ge.x, y: 0.8, z: ge.z, color: k.light, intensity: kind === 'frost' || kind === 'poison' ? 8 : 16, distance: ge.r * 3 + 3, flicker: kind === 'fire' || kind === 'lava' ? 0.25 : 0.05, priority: 4 });
    }
    const snd = o.sound === false ? null : (o.sound || k.sound);
    if (snd && G.audio?.loop) { try { ge.loop = G.audio.loop(snd, { x: ge.x, z: ge.z, vol: 0.8, fadeIn: 0.3 }); } catch (e) { ge.loop = null; } }
    this.live.push(ge);
    return ge;
  }

  _end(ge) {
    if (ge.done) return;
    ge.done = true;
    ge.handle?.remove?.();
    ge.light?.remove();
    ge.loop?.stop?.(0.4);
  }

  update(dt) {
    if (!(dt > 0)) return;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const ge = this.live[i];
      if (ge.done) { this.live.splice(i, 1); continue; }
      ge.t += dt;
      if (ge.follow && ge.follow.pos) {
        ge.x = ge.follow.pos.x; ge.z = ge.follow.pos.z;
        ge.handle?.setPosition?.(ge.x, ge.z);
        ge.light?.set({ x: ge.x, z: ge.z });
        ge.loop?.setPos?.(ge.x, ge.z);
      }
      // light fades out over the last 0.6 s
      if (ge.light && ge.dur - ge.t < 0.6) ge.light.set({ intensity: Math.max(0, (ge.dur - ge.t) / 0.6) * 14 });
      ge.tickT -= dt;
      if (ge.tickT <= 0) {
        ge.tickT += ge.tick;
        ge.ticks++;
        this._tick(ge);
      }
      if (!ge.handle) this._fallbackFx(ge, dt);
      if (ge.t >= ge.dur) { this._end(ge); this.live.splice(i, 1); }
    }
  }

  _tick(ge) {
    if (!ge.hit && !ge.status && !ge.onTick) return;
    const targets = queryShape('circle', { x: ge.x, z: ge.z, r: ge.r }, targetFaction(ge.faction, ge.source));
    for (const t of targets) {
      if (ge.hit) {
        const base = typeof ge.hit === 'function' ? ge.hit(t) : ge.hit;
        if (base) this.combat.damage(t, { source: ge.source, area: true, isDot: true, noNumber: ge.ticks % 2 === 1, ...base });
      }
      if (ge.status && t.alive) this.combat.status.apply(t, ge.status, ge.source);
    }
    try { ge.onTick?.(targets, ge); } catch (e) { console.error('[combat] ground effect onTick', e); }
  }

  _fallbackFx(ge, dt) {
    const fx = G.fx;
    if (!fx) return;
    ge.fxT -= dt;
    if (ge.fxT > 0) return;
    ge.fxT = 0.12;
    const k = KIND[ge.kind];
    const fade = Math.min(1, (ge.dur - ge.t) / 0.5);
    const n = Math.max(1, Math.round(ge.r * ge.r * 0.5 * fade));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * ge.r;
      const x = ge.x + Math.cos(a) * rr, z = ge.z + Math.sin(a) * rr;
      if (ge.kind === 'water') fx.burst('water', x, 0.05, z, { count: 2, scale: 0.6, speed: 0.4, light: false });
      else fx.burst(k.burst, x, 0.15, z, { count: ge.kind === 'frost' ? 2 : 3, scale: 0.55, speed: 0.5, light: false });
      if (k.extra && Math.random() < 0.4) fx.burst(k.extra, x, 0.2, z, { count: 1, light: false });
    }
  }

  clear() {
    for (const ge of this.live) this._end(ge);
    this.live.length = 0;
  }
}
