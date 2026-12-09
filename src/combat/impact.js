// Impact effects per element + target material (Brief #25, #27; DESIGN §1: "every hit: hit flash + impact particles").
// Sounds for hits come from the audio hooks on 'actor:damaged' (element / material / crit); this module draws.
import { G } from '../core/G.js';
import { LIGHTS } from './tuning.js';

const ARMORED = /knight|shieldbearer|warden|golem|hollowsworn/i;
const BONY = /archer|skeleton|bone|lich/i;
const MAGIC = /imp|wraith|spirit|shade|guardian|abbot/i;
const STONE = /statue|dummy|construct/i;

/** 'flesh' | 'bone' | 'armor' | 'magic' | 'wood' — actor.material wins, else guessed from the type id. */
export function materialOf(a) {
  if (!a) return 'flesh';
  if (a.material) return a.material;
  if (a === G.player || a.kind === 'player') return a.cls === 'ironclad' ? 'armor' : 'flesh';
  const t = String(a.type || '');
  if (ARMORED.test(t)) return 'armor';
  if (BONY.test(t)) return 'bone';
  if (MAGIC.test(t)) return 'magic';
  if (STONE.test(t)) return 'wood';
  return 'flesh';
}

let _lightWin = 0, _lightN = 0;
let _frame = -1, _nFrame = 0;
/** Rate limit for impact lights (bursts can each spawn a LightPool flash). */
export function allowImpactLight() {
  const now = G.time ? G.time.realNow : 0;
  if (now - _lightWin > 0.1) { _lightWin = now; _lightN = 0; }
  if (_lightN >= LIGHTS.impactsPer100ms) return false;
  _lightN++;
  return true;
}

/**
 * Burst particles for one landed hit. dir = {x, z} push direction (away from the attacker), k = hit weight 0.5..2.
 */
export function impactFx(target, el, opts = {}) {
  const fx = G.fx;
  if (!fx || !target || !target.pos) return;
  const x = target.pos.x, z = target.pos.z;
  const y = (target.height || 1.6) * 0.55;
  const k = Math.max(0.5, Math.min(2.2, opts.k ?? 1));
  const crit = !!opts.crit;
  const d = opts.dir || { x: 0, z: 0 };
  const bias = { x: d.x * 1.4, y: 0.35, z: d.z * 1.4 };
  const light = opts.light ?? allowImpactLight();
  // crowd scaling: an AoE landing on 30 bodies in one frame bursts each a little less (the pile stays readable)
  const frame = G.time ? G.time.frame : 0;
  if (_frame !== frame) { _frame = frame; _nFrame = 0; }
  const crowd = Math.max(0.3, Math.min(1, 1.8 / Math.sqrt(++_nFrame)));
  const n = (a) => Math.max(1, Math.round(a * k * (crit ? 1.35 : 1) * crowd));
  switch (el) {
    case 'fire':
      fx.burst('fire', x, y, z, { count: n(9), scale: 0.6 + 0.2 * k, dir: bias, light });
      fx.burst('ember', x, y, z, { count: n(6), dir: bias, light: false });
      break;
    case 'frost':
      fx.burst(target.frozen ? 'ice_shatter' : 'frost', x, y, z, { count: n(10), scale: 0.7 + 0.2 * k, dir: bias, light });
      break;
    case 'lightning':
      fx.burst('lightning', x, y + 0.1, z, { count: n(9), scale: 0.8 + 0.2 * k, light });
      fx.burst('sparks', x, y, z, { count: n(5), dir: bias, light: false });
      break;
    case 'shadow':
      fx.burst('shadow', x, y, z, { count: n(10), scale: 0.6 + 0.2 * k, dir: bias, light: false });
      break;
    default: {
      const mat = materialOf(target);
      if (target.frozen) { fx.burst('ice_shatter', x, y, z, { count: n(10), dir: bias, light }); break; }
      if (mat === 'armor') {
        fx.burst('sparks', x, y + 0.15, z, { count: n(11), dir: bias, light });
        fx.burst('dust', x, y * 0.5, z, { count: n(2), scale: 0.5, light: false });
      } else if (mat === 'bone') {
        fx.burst('bone', x, y, z, { count: n(8), dir: bias, light: false });
        fx.burst('dust', x, y * 0.6, z, { count: n(3), scale: 0.5, light: false });
      } else if (mat === 'magic') {
        fx.burst('shadow', x, y, z, { count: n(8), scale: 0.6, dir: bias, light: false });
        fx.burst('sparks', x, y, z, { count: n(5), dir: bias, light: false });
      } else if (mat === 'wood') {
        fx.burst('dust', x, y, z, { count: n(5), scale: 0.6, dir: bias, light: false });
        fx.burst('sparks', x, y, z, { count: n(4), dir: bias, light: false });
      } else {
        fx.burst('blood', x, y, z, { count: n(10), dir: bias, light: false });
        if (Math.random() < 0.3 * k) fx.decal('blood', x + d.x * 0.6, z + d.z * 0.6, { size: 0.9 + Math.random() * 0.7 * k, life: 14 });
      }
      if (crit) fx.burst('sparks', x, y + 0.2, z, { count: 8, dir: bias, light: false });
    }
  }
}
