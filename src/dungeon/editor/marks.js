// Die Dinge im Editor: echte Gestalt (Truhe, Hebel, Figur, Gegner im Leerlauf) plus Symbol darüber. Baut nur neu, was sich ändert.
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { key, cellAt, heightAt } from '../doc.js';
import { THINGS, withDefaults } from '../things.js';
import { fitting } from '../fittings.js';
import { needPieces, pieceGroup, getPiece, lampPiece, LAMPS } from '../pieces.js';
import { loadNpcFigure, NPC_RIGS } from '../../npcs/index.js?v=84';
import { MONSTER_TYPES } from '../../entities/monsters/types.js';
import { GUARDIANS } from '../../bosses/guardians.js';
import { badge } from './overlay.js';

const CHEST = { normal: 'chest_normal', ornate: 'chest_ornate', cursed: 'chest_cursed' }, BREAK = { barrel: 'barrel', crate: 'crate', urn: 'urn_a', bonePile: 'bone_pile' };
const NEAR = 34;

async function rigFigure(rig, scale = 1) {
  const g = await G.assets.loadGLB(`assets/models/rigs/${rig}.glb`), src = g.scene.getObjectByName(rig) || g.scene.children[0], root = src.clone(true), m = new THREE.AnimationMixer(root); root.scale.setScalar(scale);
  const c = (g.animations || []).find((a) => a.name === 'Idle'); if (c) { const a = m.clipAction(c); a.play(); a.time = Math.random() * c.duration; } return { root, mixer: m };
}
async function npcFigure(who) {
  const f = await loadNpcFigure(who, NPC_RIGS[who] || 'npcVillagerMan'), root = f.kit ? f.root : f.root.clone(true), m = new THREE.AnimationMixer(root), c = (f.animations || []).find((a) => a.name === 'Idle'); if (c) m.clipAction(c).play(); return { root, mixer: m };
}
const foesOf = (t, T) => {
  const F = T.foes; if (t.who === 'eigen') return (t.mix || []).map((m) => m.type); if (F[t.who]) return F[t.who]; return [F.swarm[0], F.ranged[0], F.big[0]];
};

/** Gestalt eines Dings. → { group, fit, figs: [{root, mixer}], ready } */
export function shape(t0, T, onReady) {
  const t = withDefaults(THINGS[t0.t].fields, { ...t0 }), o = { group: new THREE.Group(), figs: [], dead: false }, add = (g) => { if (!o.dead) { o.group.add(g); onReady?.(); } };
  const piece = async (id, x = 0, z = 0, rot = 0, s = 1) => { if (!getPiece(id)) await needPieces([id]); if (o.dead) return; const g = pieceGroup(id, { theme: T }); for (const m of g.children) { m.matrixAutoUpdate = true; m.castShadow = true; } g.position.set(x, 0, z); g.rotation.y = rot; g.scale.setScalar(s); g.userData.own = true; add(g); };
  const fig = async (fn, x, z) => { try { const f = await fn; if (o.dead) return; f.root.position.set(x, 0, z); f.root.traverse((m) => { if (m.isMesh) m.castShadow = true; }); o.figs.push(f); add(f.root); } catch (e) { console.warn('[editor] Figur', e); } };
  if (t.t === 'chest') piece(CHEST[t.look] || CHEST.normal);
  else if (t.t === 'barrel') { for (let k = 0; k < t.n; k++) { const a = k * 2.4 + t.x, d = k ? t.spread * Math.sqrt(k / t.n) : 0; piece(BREAK[t.kind] || 'barrel', Math.sin(a) * d, Math.cos(a) * d, a * 3); } }
  else if (t.t === 'shrine') piece('shrine_base');
  else if (t.t === 'npc') fig(npcFigure(t.who), 0, 0);
  else if (t.t === 'boss') { const g = t.who.startsWith('g:') && GUARDIANS[t.who.slice(2)]; fig(rigFigure(g ? g.rig : t.who, g ? g.scale || 1 : 1), 0, 0); }
  else if (t.t === 'spawn') { const L = [...new Set(foesOf(t, T))].filter((k) => MONSTER_TYPES[k]).slice(0, 3); L.forEach((k, n) => { const a = (n / L.length) * 6.28, r = L.length > 1 ? 0.9 : 0, M = MONSTER_TYPES[k]; fig(rigFigure(M.rig, M.scale || 1), Math.sin(a) * r, Math.cos(a) * r); }); }
  else if (t.t === 'deco') piece(t.piece, 0, 0, 0, t.s || 1);
  else if (t.t === 'light') { const id = lampPiece(t.look || T.light.look, t.color || T.light.color), L = LAMPS[t.look] || LAMPS[T.light.look]; if (id) piece(id).then(() => { if (L?.wall && o.group.children[0]) o.group.children[0].position.y = L.y; }); }
  else if (!['start', 'zone'].includes(t.t)) {
    const go = () => { if (o.dead) return; const f = fitting(t, T); o.fit = f; add(f.group); if (t.t === 'trap') f.set(t.kind === 'stacheln' ? 0.8 : 0, true); };
    if (t.piece && !getPiece(t.piece)) needPieces([t.piece]).then(go); else go();
  }
  o.dispose = () => { o.dead = true; o.fit?.dispose(); for (const c of o.group.children) if (c.userData.own) c.traverse((m) => m.isMesh && m.geometry.dispose()); for (const f of o.figs) f.mixer.stopAllAction(); o.group.removeFromParent(); };
  return o;
}

export class Marks {
  constructor(ed) { this.ed = ed; this.map = new Map(); this.group = new THREE.Group(); this.group.name = 'editor-dinge'; this.badges = true; }
  sync() {
    const { floor, stage } = this.ed, seen = new Set();
    for (const t of floor.things) {
      const D = THINGS[t.t], plain = D.stage && !(t.t === 'light' && t.look === 'unsichtbar'); seen.add(t.id); let m = this.map.get(t.id); const sig = JSON.stringify({ ...t, x: 0, y: 0, z: 0, rot: 0, ...(t.t === 'barrel' ? { x: t.x } : {}) }) + floor.theme;
      if (!m || m.sig !== sig) { if (m) this._drop(m); m = { sig, g: new THREE.Group(), b: plain ? null : badge(t.t), s: plain || t.t === 'light' ? null : shape(t, stage.t) }; if (m.s) m.g.add(m.s.group); if (m.b) { m.g.add(m.b); m.b.position.y = Math.max(0.7, D.h + 0.55); } this.group.add(m.g); this.map.set(t.id, m); }
      m.t = t; m.g.position.set(t.x, heightAt(floor, t.x, t.z) + (t.y || 0), t.z); if (m.s) m.s.group.rotation.y = t.rot || 0;
    }
    for (const [id, m] of this.map) if (!seen.has(id)) { this._drop(m); this.map.delete(id); }
  }
  _drop(m) { m.s?.dispose(); m.b?.material.dispose(); this.group.remove(m.g); }
  update(dt, eye, hot) {
    for (const m of this.map.values()) {
      const d = Math.hypot(m.t.x - eye.x, m.t.z - eye.z), on = d < NEAR * 1.5; if (m.s) { m.s.group.visible = on; if (d < NEAR) for (const f of m.s.figs) f.mixer.update(dt); m.s.fit?.update(dt); }
      if (m.b) { m.b.visible = this.badges && d < 60; const h = hot === m.t.id; m.b.scale.setScalar((h ? 0.62 : 0.46) * Math.max(1, d / 14)); m.b.material.opacity = h ? 1 : Math.min(1, Math.max(0.25, 1.5 - d / 45)); }
    }
  }
  clear() { for (const m of this.map.values()) this._drop(m); this.map.clear(); }
}
export const cellKeyOf = (t) => key(cellAt(t.x), cellAt(t.z));
