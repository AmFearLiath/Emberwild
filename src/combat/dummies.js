// Test dummies (dev / tools/test/combat): straw effigies on a stake registered in G.spatial, so combat can be tested
// without the monster manager. They flash, tint by status, get knocked back, fall over when killed and can optionally
// attack the hero with a telegraphed slam. G.debug.spawnDummy(x, z, opts) / G.combat.dummies.spawn(...).
import * as THREE from 'three';
import { G } from '../core/G.js';

let _geo = null;
function geos() {
  if (_geo) return _geo;
  _geo = {
    stake: new THREE.CylinderGeometry(0.07, 0.09, 2.1, 6).translate(0, 1.05, 0),
    bar: new THREE.CylinderGeometry(0.05, 0.05, 1.3, 5).rotateZ(Math.PI / 2).translate(0, 1.45, 0),
    body: new THREE.SphereGeometry(0.38, 10, 8).scale(1, 1.35, 0.8).translate(0, 1.15, 0),
    head: new THREE.SphereGeometry(0.22, 9, 7).translate(0, 1.82, 0),
    rope: new THREE.TorusGeometry(0.3, 0.035, 5, 12).rotateX(Math.PI / 2).translate(0, 1.3, 0),
    mark: new THREE.CircleGeometry(0.16, 12).translate(0, 1.2, 0.31),
  };
  return _geo;
}
const TINT = { frost: new THREE.Color(0.25, 0.55, 1.0), fire: new THREE.Color(1.0, 0.35, 0.05), shock: new THREE.Color(0.7, 0.75, 1.0), weaken: new THREE.Color(0.5, 0.15, 0.7) };

export class Dummies {
  constructor(combat) {
    this.combat = combat;
    this.list = [];
    this.n = 0;
  }

  /** opts: {hp, level, armor, resist, rank, faction, mass, material, type, xp, attack: {every, r, delay, dmg}} */
  spawn(x, z, opts = {}) {
    const g = geos();
    const lvl = opts.level ?? (G.player ? G.player.level : 1);
    const wood = new THREE.MeshStandardMaterial({ color: 0x5a4028, roughness: 0.9 });
    const straw = new THREE.MeshStandardMaterial({ color: opts.rank === 'rare' ? 0xc8a84a : opts.rank === 'champion' ? 0x7a8ac8 : 0xa88a5a, roughness: 1 });
    const mark = new THREE.MeshBasicMaterial({ color: 0x7a1a12 });
    const group = new THREE.Group();
    group.name = 'dummy';
    const parts = [new THREE.Mesh(g.stake, wood), new THREE.Mesh(g.bar, wood), new THREE.Mesh(g.body, straw), new THREE.Mesh(g.head, straw), new THREE.Mesh(g.rope, wood), new THREE.Mesh(g.mark, mark)];
    for (const m of parts) { m.castShadow = true; group.add(m); }
    group.position.set(x, 0, z);
    G.scene.add(group);
    const a = {
      id: 'dummy' + (++this.n), kind: 'monster', faction: opts.faction || 'enemy', type: opts.type || 'dummy', material: opts.material || 'flesh',
      pos: new THREE.Vector3(x, 0, z), vel: new THREE.Vector3(), rot: opts.rot ?? 0, radius: 0.5, height: 1.9, mass: opts.mass ?? 1,
      level: lvl, maxHp: opts.hp ?? 100, hp: opts.hp ?? 100, alive: true, armor: opts.armor ?? 0,
      resist: { physical: 0, fire: 0, frost: 0, lightning: 0, shadow: 0, ...(opts.resist || {}) },
      status: null, rank: opts.rank || 'normal', elite: null, xp: opts.xp, frontBlock: opts.frontBlock || 0,
      untargetable: false, invulnerable: false, hitFlash: 0, attack: opts.attack || null, attackT: opts.attack ? opts.attack.every ?? 2.5 : 0,
      group, mats: [wood, straw], flashT: 0, flashCol: new THREE.Color(1, 1, 1), deadT: -1, hits: 0,
    };
    a.model = { flash: (color, dur) => { a.flashT = dur; a.flashCol.set(color); } };
    a.applyKnockback = (dx, dz, m) => this.combat._pushKnock(a, dx, dz, m);
    a.onKilled = (info) => { a.alive = false; a.deadT = 0; a.killInfo = info; G.spatial.remove(a); };
    G.spatial.add(a);
    this.list.push(a);
    return a;
  }

  remove(a) {
    a.alive = false;
    this.combat.status.clear(a);
    G.spatial.remove(a);
    G.scene.remove(a.group);
    for (const m of a.mats) m.dispose();
    a.group.children.forEach((c) => c.material !== a.mats[0] && c.material !== a.mats[1] && c.material.dispose());
    const i = this.list.indexOf(a);
    if (i >= 0) this.list.splice(i, 1);
  }

  clear() { for (const a of this.list.slice()) this.remove(a); }

  update(dt) {
    for (const a of this.list.slice()) {
      const g = a.group;
      g.position.set(a.pos.x, 0, a.pos.z);
      g.rotation.y = a.rot;
      // flash + status tint (emissive)
      a.flashT = Math.max(0, a.flashT - dt);
      const tint = a.statusTint ? TINT[a.statusTint] : null;
      for (const m of a.mats) {
        if (a.flashT > 0) m.emissive.copy(a.flashCol).multiplyScalar(0.9 * (a.flashT / 0.12));
        else if (tint) m.emissive.copy(tint).multiplyScalar(a.frozen ? 0.55 : 0.28);
        else m.emissive.setRGB(0, 0, 0);
      }
      if (a.deadT >= 0) {
        a.deadT += dt;
        g.rotation.x = -Math.min(1, a.deadT / 0.45) * 1.45;
        if (a.deadT > 2.2) g.position.y = -(a.deadT - 2.2) * 1.2;
        if (a.deadT > 3.2) this.remove(a);
        continue;
      }
      // small sway when idle, shake when stunned
      const s = a.status;
      g.rotation.z = s && s.stunned ? Math.sin(G.time.now * 30) * 0.05 : Math.sin(G.time.now * 1.3 + a.pos.x) * 0.02;
      // optional attack: telegraphed slam on the hero when close
      if (a.attack && dt > 0 && G.player && G.player.alive && (!s || s.canAct)) {
        a.attackT -= dt * (s ? s.atkMul : 1);
        const p = G.player;
        if (a.attackT <= 0 && Math.hypot(p.pos.x - a.pos.x, p.pos.z - a.pos.z) < (a.attack.range ?? 9)) {
          a.attackT = a.attack.every ?? 2.5;
          const dmg = a.attack.dmg ?? this.combat.scaling.monsterDmg(a.level, 1);
          this.combat.telegraph({
            shape: a.attack.shape || 'circle', x: p.pos.x, z: p.pos.z, r: a.attack.r ?? 2.2, delay: a.attack.delay ?? 1, source: a, faction: 'hero',
            hit: { amount: dmg, element: a.attack.element || 'physical', knockback: 1.2 },
            onResolve: (hits, t) => { G.fx?.burst('dust', t.x, 0.2, t.z, { count: 14 }); G.audio?.play('hit_heavy', { x: t.x, z: t.z }); },
          });
        }
      }
    }
  }
}
