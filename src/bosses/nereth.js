// Nereth, die Flutwächterin: Boss des Versunkenen Archivs (world/areas/catacombs.js, Ebene 3), Kennung im Spielstand weiterhin
// 'motherDrowned'. Morvels Schülerin flutete das Archiv, wie er es ihr auftrug, und blieb unten. Das Wasser hat ihre Gestalt
// angenommen und hält Wache; sie selbst schläft in seiner Brust, die letzte Kerze in den Händen.
// Leib: nerethBody.js · Halle mit Flut, Säulen, Regalen, Leuchtern: nerethLair.js (arena.lair)
//
//   P1 100–66 %  Die Wächterin: Wogen mit Lücken, Wasserfäuste, messerscharfe Seiten, Sog, Armschlag
//   P2  66–33 %  Die Flut: das Wasser steigt, Regale stürzen; dazu Abtauchen, Ketten und die Kalte Tiefe (nur Podeste helfen)
//   P3    < 33 % Das dunkle Wasser: alle Lichter aus, alles schneller und dichter
//   Große Welle  in jeder Phase: sie zieht das Wasser aus der Halle und lässt es als Wand zurückkommen. Schutz nur hinter Säulen
//
// Schwachstelle: Der Held entzündet die Wandleuchter, indem er kurz danebensteht. Gerät sie an einen brennenden, verdampft ihr
// Wasser: die Schlafende liegt frei (+70 % Schaden), bis die Flut sich wieder schließt.
import * as THREE from 'three';
import { G } from '../core/G.js';
import { BossActor } from './core.js';
import { NerethBody, WARM, COLD } from './nerethBody.js';
import { RollWave, FLOOR, SHALLOW, FLOOD, DRY } from './nerethLair.js';
import { waveRing, rnd, TAU } from './moves.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const CLIPS = { Roar: 2.5, Intro: 8.2, Death: 8.5 }, T = (b, t) => b.ts(t), _a = V3(), _b = V3();
/** Ohne die eigene Halle (Aufruf an anderem Ort) läuft der Kampf ohne Flut, Säulen und Leuchter. */
const NO_HALL = { none: true, level: SHALLOW, stands: [], pillars: [], shelves: [], U: { uHer: { value: new THREE.Vector4() } }, setLevel() {}, setDark() {}, restore() {}, victory() {}, fallShelves() {}, ripple() {}, nearLit: () => null, douse() {}, dry: () => true, inPool: () => false, showMark() {}, setWall() {}, ground: () => 0 };

// ------------------------------------------------------------------ fliegende Seiten
class PageStorm {
  constructor(b) { this.b = b; this.list = []; this.n = 160; const g = new THREE.PlaneGeometry(0.42, 0.56, 1, 2); const m = this.mat = new THREE.MeshStandardMaterial({ color: 0xe6d6ae, emissive: 0x6a6a52, roughness: 0.9, side: THREE.DoubleSide }); this.mesh = new THREE.InstancedMesh(g, m, this.n); this.mesh.frustumCulled = false; this.mesh.count = 0; this.o = new THREE.Object3D(); b.body.group.add(this.mesh); }
  /** Schwarm entlang einer Bahn: sammelt sich `wait` Sekunden am Ursprung und schießt dann los. */
  lane(x, z, dx, dz, len, wait, n = 9) { for (let i = 0; i < n && this.list.length < this.n; i++) this.list.push({ x, z, dx, dz, len, w: wait + i * 0.028, t: 0, s: (Math.random() - 0.5) * 0.9, y: 0.7 + Math.random() * 1.1, r: Math.random() * TAU, q: rnd(8, 22) }); }
  update(dt) {
    const L = this.list, o = this.o; let n = 0; for (let i = L.length - 1; i >= 0; i--) { const p = L[i]; p.t += dt; const u = p.t - p.w, d = u < 0 ? 0.8 + Math.sin(p.t * 5 + p.r) * 0.3 : 0.8 + u * 34; if (d > p.len) { L.splice(i, 1); continue; } const k = clamp(p.t / 0.35, 0, 1), sd = p.s * (u < 0 ? 1.3 : 1); o.position.set(p.x + p.dx * d + p.dz * sd, (u < 0 ? p.y + (1 - k) * 2 : p.y) + (this.b.L.level || 0) * 0.6, p.z + p.dz * d - p.dx * sd); if (u < 0) o.rotation.set(p.r + p.t * 2, p.r * 2 + p.t * 3, 0); else o.rotation.set(Math.PI / 2 + Math.sin(p.t * p.q) * 0.5, Math.atan2(p.dx, p.dz), p.t * p.q, 'YXZ'); o.scale.setScalar(k); o.updateMatrix(); this.mesh.setMatrixAt(n++, o.matrix); }
    this.mesh.count = n; if (n) this.mesh.instanceMatrix.needsUpdate = true; this.mesh.visible = n > 0;
  }
  dispose() { this.mesh.geometry.dispose(); this.mat.dispose(); this.mesh.dispose(); this.mesh.parent?.remove(this.mesh); }
}
// ------------------------------------------------------------------ geworfene Ketten
class Chains {
  constructor(b) { this.b = b; this.list = []; this.n = 220; this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.7, emissive: 0x0c2226 }); this.mesh = new THREE.InstancedMesh(b.body.geo.link, this.mat, this.n); this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.mesh.count = 0; this.o = new THREE.Object3D(); b.body.group.add(this.mesh); }
  throw(from, dx, dz, len, wait) { const c = { from: from.clone(), dx, dz, len, wait, t: 0, hold: 0.35 }; this.list.push(c); return c; }
  update(dt) {
    let n = 0; const o = this.o; for (let i = this.list.length - 1; i >= 0; i--) { const c = this.list[i]; c.t += dt; const u = c.t - c.wait, out = clamp(u / 0.14, 0, 1), back = clamp((u - 0.14 - c.hold) / 0.5, 0, 1); if (back >= 1) { this.list.splice(i, 1); continue; } const L = c.len * out * (1 - back); if (L < 0.3) continue; const ex = c.from.x + c.dx * L, ez = c.from.z + c.dz * L, ey = 0.6 + (this.b.L.level || 0), m = Math.min(60, Math.ceil(Math.hypot(L, c.from.y - ey) / 0.3)); for (let k = 0; k < m && n < this.n; k++) { const f = k / m, sag = Math.sin(f * Math.PI) * (0.25 + back * 1.2), wob = Math.sin(f * 14 - c.t * 30) * 0.16 * (1 - back) * f; _a.set(c.from.x + (ex - c.from.x) * f + c.dz * wob, c.from.y + (ey - c.from.y) * f - sag, c.from.z + (ez - c.from.z) * f - c.dx * wob); o.position.copy(_a); o.lookAt(_b.set(ex, ey, ez)); o.rotateX(Math.PI / 2); o.rotateY(k % 2 ? Math.PI / 2 : 0); o.scale.setScalar(1.45); o.updateMatrix(); this.mesh.setMatrixAt(n++, o.matrix); } }
    this.mesh.count = n; this.mesh.visible = n > 0; if (n) this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.mat.dispose(); this.mesh.dispose(); this.mesh.parent?.remove(this.mesh); }
}

export class NerethActor extends BossActor {
  async _load() {
    let body = null; try { body = await NerethBody.load(); } catch (e) { console.error('[nereth] Modell fehlt', e); } if (this.state === 'removed' || !body) { body?.dispose(); return; }
    this.body = body; this.L = this.arena.lair || NO_HALL; this.group.add(body.group); G.scene.add(this.group);
    this.flashMats = [this._fl = { m: { name: 'wasser', emissive: new THREE.Color(0), emissiveIntensity: 1 }, base: new THREE.Color(0), baseI: 1 }]; this.ex = { impact_Roar: 1.1, impact_Intro: 6.1, impact_Death: 2.9 };
    this.script = null; this.tasks = new Set(); this.weakT = 0; this.boilSafe = 0; this.swirl = 0.4; this.prefer = 3.8; this.level3 = 0; this.waveN = 0; this.storm = new PageStorm(this); this.chains = new Chains(this); this.pull = null;
    this._preHit = (t, hit, mod) => { if (this.weakT > 0 && t === this) mod.mul *= 1.7; }; G.combat?.preHitHooks?.push(this._preHit);
    if (G.lights) this.light = G.lights.add({ x: this.pos.x, y: 4.5, z: this.pos.z, color: WARM, intensity: 0, distance: 15, priority: 5, flicker: 0.08 });
    if (G.player) this.rot = this.angleTo(G.player.pos.x, G.player.pos.z); body.level = this.L.level; body.rise = body.riseTo = 0; body.place(this.pos.x, this.pos.z, this.rot); this.state = 'ready';
  }
  has(c) { return c in CLIPS; }
  clipDur(c) { return CLIPS[c] || 0; }
  loopClip() { /* Ruhehaltung stellt sich von selbst ein */ }
  play(name, o = {}) { if (!CLIPS[name]) return 0; const sp = o.speed ?? 1; this.script = { name, t: 0, sp }; return CLIPS[name] / sp; }

  // ------------------------------------------------ je Bild
  update(dt, rdt) {
    super.update(dt, rdt); const B = this.body, L = this.L, p = G.player; if (!B || this.state === 'removed') return; this.group.position.set(0, this.state === 'dead' ? Math.min(0, this.pos.y || 0) : 0, 0); this.group.rotation.y = 0; B.U.uFlash.value.copy(this._fl.m.emissive).multiplyScalar(1.4); if (!(dt > 0) || this.state === 'ready') return;
    B.pos.x = this.pos.x; B.pos.z = this.pos.z; B.yaw = this.rot; B.level = L.level; if (this.script) this._runScript(dt); else if (p) B.look.set(p.pos.x, 1.4, p.pos.z);
    for (const k of this.tasks) this._runTask(k, dt); if (this.weakT > 0) this.weakT -= dt; if (this.boilSafe > 0) this.boilSafe -= dt; B.update(dt); this.storm.update(dt); this.chains.update(dt);
    const up = B.rise; L.U.uHer.value.set(this.pos.x, this.pos.z, 2.5 + (1 - up) * 1.2, this.state === 'dead' ? up : this.hidden ? 0.55 : clamp(up * 1.6, 0, 1) * this.swirlK()); const lit = B.sleeper.visible ? B.U.uHeartK.value : 0;
    L.herLamp = this.herLamp ??= new THREE.Vector4(); this.herLamp.set(B.heart.x, B.heart.y, B.heart.z, lit * 0.9); if (this.state === 'intro' && !lit) L.herLamp = null;
    const lamps = B.U.uLamp.value; let i = 0; for (const s of L.stands) if (s.k > 0.05 && i < 2) lamps[i++].set(s.x, 2.6, s.z, s.k * 1.3); while (i < 2) lamps[i++].w = 0;
    if (this.light) { const s = this.light.src || this.light; s.x = B.heart.x + Math.sin(this.rot) * 2.2; s.z = B.heart.z + Math.cos(this.rot) * 2.2; s.y = Math.max(1.2, B.heart.y - 0.6); s.intensity = lit * (this.state === 'dead' ? 4.5 : this.phase >= 3 ? 26 : 17); }
    if (this.state === 'fight' && p && p.alive && this.heroInArena()) this._wade(p, dt);
  }
  swirlK() { return 0.5 + this.swirl * 0.5; }
  /** In der Flut kommt der Held schlechter voran; auf Podesten, gestürzten Regalen und beim Rollen nicht. */
  _wade(p, dt) { const L = this.L, deep = L.level > 0.25 && !L.dry(p.pos.x, p.pos.z) && L.inPool(p.pos.x, p.pos.z); if (deep && !p.rolling) { p.speedMul = 0.78; p._bossSlow = true; } else this._unslow(); if (deep && Math.random() < dt * 3 && p._moving !== false) L.ripple(p.pos.x, p.pos.z, 0.35); }
  _unslow() { const p = G.player; if (p && p._bossSlow) { p.speedMul = 1; p._bossSlow = false; } }

  splash(x, z, k = 1) { const y = Math.max(0, this.L.level) + 0.2; G.fx?.burst('water', x, y, z, { count: Math.round(16 * k), scale: 1 + 0.5 * k }); this.L.ripple(x, z, Math.min(1.2, 0.6 + 0.3 * k)); }

  _runScript(dt) {
    const s = this.script, B = this.body, L = this.L, p = G.player; s.t += dt * s.sp; const t = s.t, x = this.pos.x, z = this.pos.z, S = Math.sin(this.rot), C = Math.cos(this.rot), once = (k, at, fn) => { if (t >= at && !s[k]) { s[k] = true; fn(); } };
    const arms = (f, sd, y, dx, dy, dz, ux, uy, uz, st = 6) => { for (const a of B.arms) { const q = B.at(f, a.side * sd, y, _a); a.busy = true; a.stiff = st; a.aim(q.x, q.y, q.z, S * dz + C * a.side * dx, dy, C * dz - S * a.side * dx, S * uz + C * a.side * ux, uy, C * uz - S * a.side * ux); } }, free = () => { for (const a of B.arms) if (!a.task) a.busy = false; };
    if (s.name === 'Roar') {
      if (t < 0.95) { B.bowTo = 0.35; B.leanTo = -0.1; B.shiver = 0.03; arms(1.2, 0.5, 4.4, -0.3, 0.6, 0.4, 0, 0.2, 1); if (p) B.look.set(p.pos.x, 1, p.pos.z); }
      else { B.bowTo = -0.22; B.leanTo = -0.25; B.shiver = t < 1.9 ? 0.06 : 0; B.U.uFoam.value = t < 2 ? 1 : 0; arms(0.4, 4.0, 6.4, 0.7, 0.7, 0.2, 0, 0.3, 1, 9); B.look.set(x + S * 8, 8, z + C * 8); once('r', 1.05, () => { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; this.splash(x + Math.sin(a) * 4, z + Math.cos(a) * 4, 1); } }); }
      if (t >= CLIPS.Roar) { this.script = null; B.bowTo = B.leanTo = 0; B.shiver = 0; B.U.uFoam.value = 0; free(); }
    } else if (s.name === 'Intro') {
      // Stille, eine Kerze auf dem Wasser. Dann fließt alles zur Mitte und richtet sich auf.
      B.look.set(x + S * 6, t < 5.6 ? -4 : 4, z + C * 6); if (t > 6.2 && p) B.look.set(p.pos.x, 1, p.pos.z); L.active = true;
      once('a', 0, () => { this.sound('still'); this.swirl = 1; }); once('b', 1.3, () => { this.sound('drain'); L.setLevel(FLOOR + 0.02, 0.2); this.say('intro'); });
      if (t > 1.2 && t < 3.4) { s.n = (s.n ?? 0) - dt; if (s.n <= 0) { s.n = 0.16; const a = Math.random() * TAU, r = rnd(6, 13); G.fx?.trail('water', x + Math.sin(a) * r, 0.15, z + Math.cos(a) * r, x + Math.sin(a + 0.5) * 2.4, 0.3, z + Math.cos(a + 0.5) * 2.4, { spacing: 1.6 }); L.ripple(x, z, 0.5); } }
      once('c', 2.9, () => { B.riseTo = 1; B.riseK = 0.95; this.sound('rise'); this.shake(0.4, 2.2); B.U.uFoam.value = 1; this.splash(x, z, 3); }); if (t > 2.9) { if ('candleOn' in L) { L.candleOn = Math.max(0, L.candleOn - dt * 1.2); } B.bowTo = 0.75 * (1 - smooth((t - 4.4) / 1.4)); B.heartK = smooth((t - 4) / 1.5); B.U.uEye.value = t > 5.7 ? 1 : 0; arms(0.9 + 0.8 * smooth((t - 5) / 1.2), 0.7 + 2.4 * smooth((t - 5) / 1.2), 2.6 + 1.6 * smooth((t - 4.6) / 1.4), 0.3, -0.4 + 0.6 * smooth((t - 5) / 1), 0.6, 0, 0.6, -0.5, 4); }
      once('d', 4.6, () => { B.U.uFoam.value = 0; L.setLevel(SHALLOW, 0.2); }); once('e', 5.7, () => { this.sound('eyes'); G.fx?.lightFlash?.(B.headY.x, B.headY.y, B.headY.z + 1, COLD, 34, 12, 0.6); }); if (t > 6.0) { B.riseK = 3; B.bowTo = -0.15; } once('f', 6.1, () => { for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; this.splash(x + Math.sin(a) * 5, z + Math.cos(a) * 5, 1); } });
      if (t >= CLIPS.Intro) { this.script = null; B.bowTo = 0; this.swirl = 0.4; B.heartK = 1; B.riseTo = 1; free(); }
    } else if (s.name === 'Death') this._death(s, t, dt, arms, once);
  }
  /** Das Wasser fällt in sich zusammen und fließt ab. Nereth sitzt am Boden, stellt die Kerze ab und verlischt. */
  _death(s, t, dt, arms, once) {
    const B = this.body, L = this.L, x = this.pos.x, z = this.pos.z, S = Math.sin(this.rot), C = Math.cos(this.rot), Z = B.sleeper, gy = L.ground(x, z), U = B.smat.userData.U;
    if (t < 1.5) { B.shiver = 0.1; B.bowTo = -0.2; B.U.uFoam.value = 1; B.U.uBoil.value = 0.35 * t / 1.5; arms(0.6, 2.6, 7.2, 0.2, 1, 0.1, 0, 0, 1, 7); B.look.set(x + S * 4, 14, z + C * 4); }
    once('f', 1.5, () => { B.shiver = 0; B.free = true; this.sound('collapse'); B.riseTo = 0; B.riseK = 3.4; L.victory(x + S * 0.55, z + C * 0.55); this.shake(0.8, 0.9); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, r = 2 + (i % 3) * 2; this.splash(x + Math.sin(a) * r, z + Math.cos(a) * r, 1.6); } G.fx?.shockwave?.(x, z, { radius: 10, color: COLD }); s.y = Z.position.y; s.px = Z.position.x; s.pz = Z.position.z; });
    if (t >= 1.5) { const k = smooth((t - 1.5) / 1.9), y = s.y + (gy - s.y) * k; B.U.uFill.value = Math.max(0, 1 - (t - 1.5) * 1.2); U.uLit.value = 1 - 0.78 * k; Z.visible = t < 8.4; Z.position.set(s.px + (x - s.px) * k, y, s.pz + (z - s.pz) * k); Z.rotation.set(0.42 * smooth((t - 3.7) / 0.7) * (1 - smooth((t - 5.4) / 0.8)), this.rot, 0, 'YXZ'); Z.scale.setScalar(0.95 + 0.55 * k);
      const d = smooth((t - 3.9) / 1.3), c = B.candle; c.position.set(0, 0.46 * (1 - d) + 0.0 * d, 0.34 + 0.21 * d); once('g', 3.4, () => { G.fx?.ring(x, z, WARM, 3, 0.9, { thickness: 0.1, intensity: 0.8 }); }); once('h', 5.1, () => this.sound('candle')); once('w', 5.3, () => this.say('end'));
      // ab hier steht die Kerze für sich
      if (t > 5.2) { c.visible = false; if (L.candle) { B.candle.getWorldPosition(_a); L.candle.position.set(_a.x, gy, _a.z); L.candle.rotation.set(0, 0, 0); L.candleOn = 1; } B.flameK = 0; } B.heartK = t > 5.2 ? 0.001 : 1; U.uFade.value = smooth((t - 5.9) / 2.2);
      if (t > 5.9 && t < 8) { s.e = (s.e ?? 0) - dt; if (s.e <= 0) { s.e = 0.09; G.fx?.burst('ember', x + rnd(-0.4, 0.4), gy + 1.5 - (t - 5.9) * 0.5, z + rnd(-0.4, 0.4), { count: 3 }); } } once('q', 6.0, () => this.sound('fade')); }
    if (t >= CLIPS.Death) { Z.visible = false; this.script = null; }
  }

  // ------------------------------------------------ Arme
  task(a, dur, fn, ev = [], end = null) { if (a.task) this.endTask(a.task); a.busy = true; const k = { a, t: 0, dur, fn, end, ev: ev.map(([t, f]) => ({ t, f })) }; a.task = k; this.tasks.add(k); return k; }
  _runTask(k, dt) { k.t += dt; try { for (const e of k.ev) if (!e.done && k.t >= e.t) { e.done = true; e.f(k.a); } if (this.tasks.has(k)) k.fn?.(k.t, dt, k.a); } catch (e) { console.error('[nereth] Arm', e); k.t = 1e9; } if (k.t >= k.dur) this.endTask(k); }
  endTask(k) { if (!this.tasks.delete(k)) return; const a = k.a; a.task = null; a.busy = false; a.shake = 0; a.fatTo = 1; k.end?.(); }
  freeArms() { for (const k of [...this.tasks]) this.endTask(k); }

  // ------------------------------------------------ Schwachstelle: verdampfen
  boil(stand) {
    const B = this.body, L = this.L; if (this.weakT > 0 || this.state !== 'fight' || this.hidden || this.great) return; this.freeArms(); this.cancelAction(); G.combat?.telegraphs?.clear((t) => t.source === this); for (const s of L.stands) if (s === stand) L.douse(s, 26); else if (s.lit && Math.hypot(s.x - this.pos.x, s.z - this.pos.z) < 8) L.douse(s, 14);
    const dur = 6; this.weakT = dur; this.sound('boil'); this.hint('boil'); this.shake(0.5, 0.5); G.fx?.lightFlash?.(this.pos.x, 4, this.pos.z, WARM, 60, 18, 0.6); G.fx?.ring(this.pos.x, this.pos.z, WARM, 6, 0.8, { thickness: 0.14, intensity: 1.5 }); this.after(0.5, () => this.sound('hurt')); B.bowTo = 0.5; B.leanTo = 0.12; B.heartK = 1.7; let n = 0;
    const end = () => { this.weakT = 0; this.boilSafe = 7; B.bowTo = B.leanTo = 0; B.shiver = 0; B.heartK = this.phase >= 3 ? 1.35 : 1; this._boilTo = 0; this.freeArms(); };
    for (const a of B.arms) this.task(a, dur, (t) => { const q = B.at(1.5, a.side * 1.5, 2.0 + Math.sin(t * 2 + a.side) * 0.2, _a), S = Math.sin(this.rot), C = Math.cos(this.rot); a.stiff = 3; a.aim(q.x, q.y, q.z, S * 0.5, -0.8, C * 0.5, S, 0.3, C); });
    this.act(null, { dur: dur * this.speedK, recover: 0.4, onEnd: () => { end(); this.sound('close'); this.splash(this.pos.x, this.pos.z, 2); }, update: (dt, t) => { this._boilTo = t < dur - 0.7 ? 0.82 : 0; B.shiver = t < 0.8 ? 0.07 : 0.012; n -= dt; if (n <= 0 && t < dur - 0.8) { n = 0.13; const a = Math.random() * TAU, r = Math.random() * 1.6; G.fx?.burst('smoke', this.pos.x + Math.sin(a) * r, rnd(1, 6.5), this.pos.z + Math.cos(a) * r, { count: 2, scale: 1.7 }); } } }); this.action.onCancel = end;
  }
  _checkPhase() { if (!this.great && this.weakT <= 0 && !this.hidden) super._checkPhase(); }
  _startTransition() { this.freeArms(); super._startTransition(); }

  // ------------------------------------------------ Bewegung: sie gleitet auf den Helden zu und lässt sich so locken
  _think(dt) { super._think(dt); if (!this.action && !this._evading && this.state === 'fight') this.drift(dt); }
  drift(dt, k = 1) { const p = G.player; if (!p || !p.alive) return; const dx = this.pos.x - p.pos.x, dz = this.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1, w = this.prefer; this.turnTo(this.angleTo(p.pos.x, p.pos.z), dt, 2.2); if (d > w + 0.4) { const q = this.inside(p.pos.x + dx / d * w, p.pos.z + dz / d * w), e = Math.hypot(q.x - this.pos.x, q.z - this.pos.z); this.float(q.x, q.z, Math.min(1, e) * (this.phase >= 3 ? 2.9 : 2.3) * k * (this.status?.moveMul ?? 1), dt); } }
  /** Wasser kennt keine Hindernisse: sie gleitet durch Säulen und Regale hindurch, bleibt aber im Becken. */
  inside(x, z, r = 12.4) { const A = this.arena, dx = x - A.x, dz = z - A.z, l = Math.hypot(dx, dz); return l > r ? { x: A.x + dx / l * r, z: A.z + dz / l * r } : { x, z }; }
  float(x, z, v, dt) { const dx = x - this.pos.x, dz = z - this.pos.z, l = Math.hypot(dx, dz); if (l < 1e-3) return; const st = Math.min(l, v * dt); this.pos.x += dx / l * st; this.pos.z += dz / l * st; }
  _frame(up, share, max) { const dead = this.state === 'dead'; super._frame(dead ? 0.1 : 1.0, dead ? 0.75 : 0.56, dead ? 14 : 11); }
  sink() { this.hidden = true; this.untargetable = true; G.spatial?.remove(this); if (G.ui && G.ui.hover === this) G.ui.hover = null; }
  surface() { this.hidden = false; this.untargetable = false; if (this.alive) G.spatial?.add(this); }

  say(k) { const s = G.t?.(`boss.nereth.${k}`); if (s && s !== `boss.nereth.${k}`) G.ui?.toast?.(s, 4.5); }
  hint(k) { const h = this._hints || (this._hints = new Set()); if (h.has(k)) return; h.add(k); this.say(k); }
  clearFx() { this.freeArms(); this.pull?.stop?.(0.3); this.pull = null; this.storm.list.length = 0; this.chains.list.length = 0; for (const f of this.body?.fists || []) f.growTo = 0; this.swirl = 0.4; this.great = false; this.L.showMark(0, 0, 0); this.L.setWall(-20, 0); }
  recover() { const B = this.body; this.clearFx(); this.script = null; this.weakT = 0; this._boilTo = 0; this._unslow(); if (B) { B.riseTo = 1; B.riseK = 3; B.bowTo = B.leanTo = B.twistTo = 0; B.shiver = 0; B.U.uFoam.value = 0; B.U.uEye.value = 1; for (const a of B.arms) a.busy = false; } if (this.hidden) this.surface(); this.L.restore(this.phase); }
  onKilled() { if (this.state === 'dead') return; const B = this.body; this.clearFx(); this.weakT = 0; this._unslow(); this.hidden = false; if (B) { B.riseTo = 1; B.bowTo = B.leanTo = B.twistTo = 0; this._boilTo = 0; } this.L.setDark(0); super.onKilled(); this.say('death'); this.light ??= G.lights?.add({ x: this.pos.x, y: 3, z: this.pos.z, color: WARM, intensity: 0, distance: 13, priority: 5, flicker: 0.08 }) || null; }
  dispose() { if (this.state === 'removed') return; const H = G.combat?.preHitHooks, i = H ? H.indexOf(this._preHit) : -1; if (i >= 0) H.splice(i, 1); this._unslow(); if (this.body) this.clearFx(); this.storm?.dispose(); this.chains?.dispose(); const b = this.body, U = this.L?.U?.uHer?.value; if (U) U.w = 0; if (this.L) this.L.herLamp = null; this.body = null; if (b) { b.group.parent?.remove(b.group); b.dispose(); } super.dispose(); }
}

// ================================================================================================================ Angriffe
const heroDir = (b) => { const p = G.player, a = b.angleTo(p.pos.x, p.pos.z); return { a, x: Math.sin(a), z: Math.cos(a) }; };

/** Woge: ein Ring aus Wasser mit Lücken rollt durch die Halle. */
function roll(b, o = {}) { const p = G.player, g = [], n = o.gaps ?? 3, a0 = Math.atan2(p.pos.x - b.pos.x, p.pos.z - b.pos.z) + (o.shift ?? rnd(0.5, 0.9) * (Math.random() < 0.5 ? -1 : 1)); for (let i = 0; i < n; i++) g.push({ a: a0 + i * TAU / n, half: o.half ?? 0.3 }); const r = waveRing(b, b.pos.x, b.pos.z, { speed: o.speed ?? 7.2, max: 27, width: 1.1, start: 2.4, color: COLD, gaps: g, mult: o.mult ?? 0.75, element: 'frost', knockback: 3 }); if (b.L.rollGeo) b.addEffect(new RollWave(b.L, r, o.h ?? 1.5)); b.sound('wave'); b.shake(0.35, 0.3); return r; }
function waves(b) {
  const n = [2, 3, 4][b.phase - 1], per = b.phase >= 3 ? 1.05 : 1.25, w = 1.0, B = b.body, ev = [[0, () => b.sound('gather')]]; let sh = rnd(0.5, 0.9) * (Math.random() < 0.5 ? -1 : 1);
  for (let k = 0; k < n; k++) ev.push([w + k * per, () => { roll(b, { shift: sh, gaps: b.phase >= 3 ? 2 : 3, half: b.phase >= 3 ? 0.26 : 0.3 }); sh = -sh * rnd(0.7, 1.2); b.hint('wave'); }]);
  const dur = w + (n - 1) * per + 0.5; for (const a of B.arms) b.task(a, T(b, dur), (t) => { const u = t * b.speedK, k = u < w ? smooth(u / w) : 1 - smooth(((u - w) % per) / 0.3) + smooth((((u - w) % per) - 0.4) / (per - 0.4)), q = B.at(1.2 + (1 - k) * 1.8, a.side * (2.6 + 0.6 * k), 1.8 + 4.4 * k, _a), S = Math.sin(b.rot), C = Math.cos(b.rot); a.stiff = 11; a.turn = 10; a.aim(q.x, q.y, q.z, S, k - 0.4, C, S * k * -0.4, 1, C * k * -0.4); });
  b.act(null, { dur, recover: 0.6, events: ev, update: (dt, t) => { B.leanTo = t * b.speedK < w ? -0.12 : 0.1; b.turnTo(heroDir(b).a, dt, 1.4); }, onEnd: () => { B.leanTo = 0; } }); b.action.onCancel = () => { B.leanTo = 0; };
}

/** Wasserfäuste: Arme schießen neben dem Helden aus dem Becken und schlagen auf ihn nieder. */
function fistAt(b, x, z, lock, o = {}) {
  const r = o.r ?? 2.2, s = o.s ?? 1, c = b.inside(x, z, 17.5), a = o.a ?? Math.random() * TAU, dx = Math.sin(a), dz = Math.cos(a), f = b.body.fist().start(c.x - dx * 3.0 * s, c.z - dz * 3.0 * s, a, s); b.splash(c.x - dx * 3 * s, c.z - dz * 3 * s, 1.2); b.sound('erupt', { x: c.x, z: c.z });
  b.tele({ shape: 'circle', x: c.x, z: c.z, r, delay: lock, sound: o.sound, hit: b.hit(o.mult ?? 0.95, 'physical', { knockback: 3, heavy: true }), onResolve: () => { b.sound('slam', { x: c.x, z: c.z }); b.shake(0.4, 0.25); b.splash(c.x, c.z, 1.6); G.fx?.shockwave?.(c.x, c.z, { radius: r * 1.3, color: COLD }); } });
  b.after(lock - 0.16, () => { f.k = 22; f.bendTo = 1.32; }); b.after(lock + 0.4, () => { f.k = 4; f.growTo = 0; });
}
function fists(b) {
  const p = G.player, n = [3, 5, 7][b.phase - 1], per = b.phase >= 3 ? 0.42 : 0.6, lock = 1.05, ev = []; b.sound('gather'); for (let k = 0; k < n; k++) ev.push([0.4 + k * per, () => { const m = b.phase >= 2 && k % 3 === 2 ? 2 : 1; for (let i = 0; i < m; i++) { const a = Math.random() * TAU, d = i ? rnd(3, 5) : rnd(0, 0.6); fistAt(b, p.pos.x + Math.sin(a) * d, p.pos.z + Math.cos(a) * d, T(b, lock), { sound: i ? false : undefined }); } }]);
  const B = b.body, dur = 0.4 + (n - 1) * per + 0.7; for (const a of B.arms) b.task(a, T(b, dur), (t) => { const q = B.at(2.2, a.side * 1.6, 2.9 + Math.sin(t * 7 + a.side * 1.5) * 0.7, _a), S = Math.sin(b.rot), C = Math.cos(b.rot); a.stiff = 9; a.aim(q.x, q.y, q.z, S, 0.4, C, 0, 1, 0.01); }); b.act(null, { dur, recover: 0.7, events: ev, update: (dt) => b.drift(dt, 0.7) });
}

/** Seiten: Schwärme messerscharfer Blätter, in Fächern durch die Halle. */
function pages(b) {
  const p = G.player, V = [1, 2, 3][b.phase - 1] + 1, per = 0.95, d = 0.95, k = [5, 7, 9][b.phase - 1], ev = [[0, () => { b.sound('pages'); b.hint('pages'); }]], B = b.body; let o = 0;
  for (let w = 0; w < V; w++) ev.push([0.5 + w * per, () => { const a0 = heroDir(b).a, gap = 0.36; for (let i = 0; i < k; i++) { const a = a0 + (i - (k - 1) / 2 + o) * gap, x = Math.sin(a), z = Math.cos(a), X = b.pos.x + x * 2.2, Z = b.pos.z + z * 2.2, len = 25; b.storm.lane(X, Z, x, z, len, T(b, d), 8); b.tele({ shape: 'line', x: X, z: Z, dir: { x, z }, length: len, width: 1.15, delay: T(b, d), sound: i ? false : undefined, hit: b.hit(0.6, 'physical', {}), onResolve: i ? undefined : () => { b.sound('cut'); } }); } o = o ? 0 : 0.5; }]);
  const dur = 0.5 + (V - 1) * per + d + 0.2; for (const a of B.arms) b.task(a, T(b, dur), (t) => { const q = B.at(1.8, a.side * 2.1, 4.6 + Math.sin(t * 4 + a.side) * 0.4, _a), S = Math.sin(b.rot), C = Math.cos(b.rot); a.stiff = 8; a.aim(q.x, q.y, q.z, S + C * a.side * 0.4, 0.3, C - S * a.side * 0.4, -S, 0.5, -C); }); b.act(null, { dur, recover: 0.5, events: ev, update: (dt) => { if (b.phase < 3) b.drift(dt, 0.35); } });
}

/** Sog: alles Wasser strömt zu ihr, dann schlägt sie mit beiden Händen nieder. */
function vortex(b) {
  const B = b.body, w = 0.6, dur = 3.5, p = G.player, r = 5.4; let n = 0; b.hint('vortex'); const stop = () => { b.swirl = 0.4; b.pull?.stop?.(0.3); b.pull = null; B.bowTo = 0; };
  b.tele({ shape: 'circle', x: b.pos.x, z: b.pos.z, r, delay: T(b, w + dur), hit: b.hit(1.5, 'physical', { knockback: 7, heavy: true }) }); for (const a of B.arms) b.task(a, T(b, w + dur + 0.5), (t) => { const u = t * b.speedK, hit = u > w + dur - 0.14, q = hit ? B.at(2.4, a.side * 0.9, 0.5, _a) : B.at(0.5, a.side * (3.2 - 2.4 * smooth((u - 2) / 1.6)), 4.2 + 3.2 * smooth((u - 1.6) / 2), _a), S = Math.sin(b.rot), C = Math.cos(b.rot); a.stiff = hit ? 30 : 7; a.fatTo = u > 2 ? 1.5 : 1; a.aim(q.x, q.y, q.z, hit ? S : 0, hit ? -0.6 : 1, hit ? C : 0.1, S, hit ? 1 : 0.2, C); });
  b.act(null, { dur: w + dur + 0.5, recover: 0.8, events: [[w * 0.5, () => { b.pull = b.sound('vortex'); }], [w + dur, () => { b.pull?.stop?.(0.2); b.sound('slam'); b.shake(0.9, 0.5); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; b.splash(b.pos.x + Math.sin(a) * 3.4, b.pos.z + Math.cos(a) * 3.4, 1.5); } if (b.phase >= 2) roll(b, { h: 1.7 }); }]], onEnd: stop, update: (dt, t) => { const u = t * b.speedK; if (u < w || u > w + dur) return; b.swirl = 2.2; b.pullPlayer(b.pos.x, b.pos.z, 2.5 + 0.35 * b.phase + (u - w) * 0.28, dt); n -= dt; if (n <= 0) { n = 0.1; const a = Math.random() * TAU, q = rnd(5, 13); G.fx?.trail('water', b.pos.x + Math.sin(a) * q, Math.max(0.15, b.L.level + 0.1), b.pos.z + Math.cos(a) * q, b.pos.x + Math.sin(a + 0.55) * q * 0.6, Math.max(0.2, b.L.level + 0.2), b.pos.z + Math.cos(a + 0.55) * q * 0.6, { spacing: 1.5 }); } if (p.rolling) return; } }); b.action.onCancel = stop;
}

/** Armschlag: der gestreckte Arm fegt flach über das Wasser. */
function sweep(b) {
  const B = b.body, yaw = heroDir(b).a, s0 = Math.random() < 0.5 ? 1 : -1, n = b.phase >= 2 ? 2 : 1, w = 0.95, go = 0.4, gap = 0.85, A = 1.25, R = 9, ev = [];
  for (let k = 0; k < n; k++) { const s = k ? -s0 : s0; ev.push([k * gap, () => { const a = B.arms[s > 0 ? 0 : 1], W = T(b, w), g = T(b, go); b.task(a, W + g + 0.3, (t) => { const u = clamp((t - W) / g, 0, 1), an = yaw + s * A * (1.25 - 2.4 * smooth(u)), X = Math.sin(an), Z = Math.cos(an), l = u > 0 ? 6.6 : 3.4; a.stiff = u > 0 ? 34 : 8; a.turn = 24; a.fatTo = 1.6; a.aim(b.pos.x + X * l, (u > 0 ? 1.1 : 3.2) + Math.max(0, b.L.level), b.pos.z + Z * l, X, -0.1, Z, s * -Z, 0.2, s * X); if (u > 0 && u < 1) { G.fx?.burst('water', b.pos.x + X * 7.5, 0.3, b.pos.z + Z * 7.5, { count: 5, scale: 1.2 }); } }); b.tele({ shape: 'cone', x: b.pos.x, z: b.pos.z, r: R, dir: yaw, angle: A * 2, delay: W + g * 0.45, hit: b.hit(1.05, 'physical', { knockback: 5, heavy: true }) }); b.after(W, () => { b.sound('sweep'); b.shake(0.35, 0.3); G.fx?.slash?.(b.pos.x, b.pos.z, yaw, { heavy: true, radius: 8.4, color: COLD }); }); }]); }
  b.act(null, { dur: w + go + (n - 1) * gap + 0.3, recover: 0.5, events: ev, update: (dt, t) => { if (t < T(b, 0.3)) b.turnTo(yaw, dt, 5); B.twistTo = 0.25 * s0 * (t < T(b, w) ? 1 : -1); }, onEnd: () => { B.twistTo = 0; } }); b.action.onCancel = () => { B.twistTo = 0; };
}

/** Abtauchen: sie fällt ins Wasser zurück, jagt als Schatten unter dem Helden her und bricht unter ihm hervor. */
function dive(b) {
  const B = b.body, p = G.player, n = b.phase >= 3 ? 3 : 2, down = 0.7, chase = 1.55, lock = 0.8, up = 0.65, per = chase + lock + up, ev = [[0, () => { b.sound('submerge'); b.splash(b.pos.x, b.pos.z, 2.5); B.riseTo = 0; B.riseK = 5; b.hint('dive'); }], [down * 0.6, () => b.sink()]]; let mode = 0, f = 0; const back = () => { B.riseTo = 1; B.riseK = 4; b.surface(); };
  for (let k = 0; k < n; k++) { const t0 = down + k * per; ev.push([t0, () => { mode = 1; if (k) { B.riseTo = 0; B.riseK = 6; b.splash(b.pos.x, b.pos.z, 1.5); b.sink(); } }], [t0 + chase, () => { mode = 0; b.tele({ shape: 'circle', x: b.pos.x, z: b.pos.z, r: 3.7, delay: T(b, lock), hit: b.hit(1.35, 'physical', { knockback: 6, heavy: true }) }); }], [t0 + chase + lock - 0.12, () => { B.riseTo = 1.06; B.riseK = 11; b.rot = heroDir(b).a; B.yaw = b.rot; }], [t0 + chase + lock, () => { b.surface(); b.sound('emerge'); b.shake(0.7, 0.45); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.splash(b.pos.x + Math.sin(a) * 2.6, b.pos.z + Math.cos(a) * 2.6, 1.6); } if (k === n - 1 || b.phase >= 3) roll(b, { h: 1.2, speed: 8 }); }]); }
  b.act(null, { dur: down + n * per, recover: 0.5, events: ev, onEnd: back, update: (dt) => { if (!mode) return; const q = b.inside(p.pos.x, p.pos.z, 13.6), d = Math.hypot(q.x - b.pos.x, q.z - b.pos.z); b.float(q.x, q.z, Math.min(d * 5, 9.5), dt); f -= dt; if (f <= 0) { f = 0.16; b.L.ripple(b.pos.x, b.pos.z, 0.8); G.fx?.burst('water', b.pos.x + rnd(-1, 1), Math.max(0.1, b.L.level), b.pos.z + rnd(-1, 1), { count: 4 }); } } }); b.action.onCancel = back;
}

/** Ketten: aus ihrem Leib schießen Ketten; wen sie treffen, den reißen sie heran. */
function chains(b) {
  const p = G.player, B = b.body, n = b.phase >= 3 ? 3 : 2, per = 0.8, d = 0.75, ev = [[0, () => { b.sound('rattle'); b.hint('chains'); }]]; let hook = 0;
  for (let k = 0; k < n; k++) ev.push([0.35 + k * per, () => { const h = heroDir(b), m = b.phase >= 3 && k === n - 1 ? [-0.45, 0, 0.45] : [0]; for (const s of m) { const a = h.a + s, x = Math.sin(a), z = Math.cos(a), from = B.at(0.9, 0, 4.2, V3()); b.chains.throw(from, x, z, 19, T(b, d) - 0.1); b.tele({ shape: 'line', x: b.pos.x + x * 1.5, z: b.pos.z + z * 1.5, dir: { x, z }, length: 17.5, width: 1.3, delay: T(b, d), sound: s ? false : undefined, hit: b.hit(0.7, 'physical', {}), onResolve: (hits) => { if (!s) b.sound('chain'); if (hits?.includes?.(p)) { hook = 0.75; b.shake(0.4, 0.3); p.lockMovement?.(0.6); p.stop?.(); } } }); } }]);
  const dur = 0.35 + (n - 1) * per + d + 0.75; for (const a of B.arms) b.task(a, T(b, dur), () => { const q = B.at(1.0, a.side * 2.8, 4.4, _a), S = Math.sin(b.rot), C = Math.cos(b.rot); a.stiff = 7; a.aim(q.x, q.y, q.z, C * a.side * 0.7 - S * 0.3, 0.4, -S * a.side * 0.7 - C * 0.3, S, 0.5, C); });
  b.act(null, { dur, recover: 0.25, events: ev, update: (dt) => { b.turnTo(heroDir(b).a, dt, 2.5); if (hook > 0) { hook -= dt; b.pullPlayer(b.pos.x, b.pos.z, 15, dt); } } });
}

/** Kalte Tiefe: die ganze Flut gefriert zu Nadeln. Nur was über das Wasser ragt, ist sicher. */
function deep(b) {
  const L = b.L, B = b.body, p = G.player, w = 3.0; b.hint('deep'); b.sound('deep'); const off = () => { L.showMark(1, 0, 0); B.bowTo = 0; B.U.uFoam.value = 0; };
  for (const a of B.arms) b.task(a, T(b, w + 0.8), (t) => { const u = t * b.speedK, hit = u > w - 0.1, q = hit ? B.at(1.6, a.side * 2.6, 0.6 + Math.max(0, L.level), _a) : B.at(0.6, a.side * 2.4, 3 + 4.4 * smooth(u / 2.4), _a); a.stiff = hit ? 26 : 5; a.fatTo = 1.4; a.aim(q.x, q.y, q.z, 0, hit ? -1 : 1, 0.05, Math.sin(b.rot), 0.1, Math.cos(b.rot)); });
  b.act(null, { dur: w + 0.8, recover: 0.6, onEnd: off, update: (dt, t) => { const k = t / T(b, w); if (k < 1) { L.showMark(1, k, Math.min(1, t * 3)); B.U.uFoam.value = k; } else L.showMark(1, 1, Math.max(0, 1 - (k - 1) * 5)); b.drift(dt, 0.2); }, events: [[w, () => { b.sound('freeze'); b.shake(0.8, 0.6); G.fx?.screenFlash?.('#a8f4ff', 0.18, 0.3); for (let i = 0; i < 26; i++) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * 17, x = b.arena.x + Math.sin(a) * r, z = b.arena.z + Math.cos(a) * r; if (!L.dry(x, z)) { G.fx?.burst(i % 2 ? 'ice_shatter' : 'water', x, L.level + 0.3, z, { count: 7, scale: 1.4 }); L.ripple(x, z, 0.7); } } if (p.alive && L.inPool(p.pos.x, p.pos.z) && !L.dry(p.pos.x, p.pos.z)) { const h = G.combat?.damage(p, { source: b, ...b.hit(1.6, 'frost', { heavy: true }) }); if (h && !h.immune) b.stunPlayer(0.8); } }]] }); b.action.onCancel = off;
}

/** Die große Welle: sie zieht das Wasser aus der Halle und schickt es als Wand zurück. Schutz nur im Rücken einer Säule. */
function great(b) {
  const L = b.L, B = b.body, p = G.player, A = b.arena, D = [[0, 1], [1, 0], [0.7071, 0.7071]].slice(0, 2), [dx, dz] = D[b.waveN++ % 2], go = 1.5, w = 5.2, sp = 13, back = b.phase >= 2 ? FLOOD : SHALLOW; b.great = true; let hit = false, dist = -17, broke = null; L.aimWave(dx, dz); b.say('great'); b.sound('drain');
  const off = () => { b.great = false; b.swirl = 0.4; L.setWall(-20, 0); L.showMark(0, 0, 0); L.setLevel(back, 0.5); L.roughTo = b.phase >= 2 ? 0.07 : 0.02; B.leanTo = B.bowTo = 0; B.riseTo = 1; if (b.hidden) b.surface(); };
  for (const a of B.arms) b.task(a, T(b, w + 1.2), (t) => { const u = t * b.speedK, k = smooth((u - 0.6) / 3), push = u > w - 0.25, q = push ? B.at(3.4, a.side * 1.6, 3.6, _a) : B.at(-0.6, a.side * (2.2 + 1.8 * k), 2 + 5.4 * k, _a), S = Math.sin(b.rot), C = Math.cos(b.rot); a.stiff = push ? 18 : 5; a.fatTo = 1.3; a.aim(q.x, q.y, q.z, push ? S : -S * 0.3, push ? 0.1 : 1, push ? C : -C * 0.3, push ? 0 : S, push ? 1 : 0.2, push ? 0.01 : C); });
  b.act(null, {
    dur: w + 34 / sp + 0.3, recover: 0.9, onEnd: off, events: [[0.35, () => { L.setLevel(DRY, 0.55); b.swirl = 1.6; }], [1.6, () => b.sound('swell')], [w, () => { b.sound('surge'); b.shake(0.9, 1.4); B.leanTo = 0.3; for (const s of L.stands) L.douse(s, 7); }]],
    update: (dt, t) => {
      const u = t * b.speedK; if (u < go) b.float(A.x - dx * 12.6, A.z - dz * 12.6, 13, dt); b.turnTo(Math.atan2(dx, dz), dt, 4); if (u < w) { const k = clamp((u - 1.2) / (w - 1.2), 0, 1); B.leanTo = -0.2 * k; L.setWall(-16.5 - 1.5 * k, 6.2 * smooth(k)); L.showMark(0, k, Math.min(1, Math.max(0, u - 0.8) * 2)); return; }
      dist = -18 + (u - w) * sp; L.setWall(dist, 6.2 * (1 - smooth((dist - 14) / 5))); L.showMark(0, 1, Math.max(0, 1 - (u - w) * 2.2)); if (u - w < 1.6) G.cam?.shake(0.22, 0.12); if (Math.random() < dt * 30) { const s = rnd(-14, 14); G.fx?.burst('water', A.x + dx * dist + dz * s, 1 + Math.random() * 4, A.z + dz * dist - dx * s, { count: 6, scale: 1.8 }); }
      if (!broke) { const c = L.shelter(p.pos.x, p.pos.z) || L.pillars.filter((q) => q.alive).sort((m, n) => L.along(m.x, m.z) - L.along(n.x, n.z))[0]; if (c && dist > L.along(c.x, c.z) - 0.5) { broke = c; const safe = L.shelter(p.pos.x, p.pos.z) === c; b.after(safe ? 0.95 : 0.05, () => L.breakPillar(c, dx, dz)); } else if (!c) broke = {}; }
      if (!hit && p.alive) { const al = L.along(p.pos.x, p.pos.z); if (dist + 0.8 > al && dist - 1.6 < al && L.inPool(p.pos.x, p.pos.z) || dist > al + 1.6 && !hit) { if (dist > al + 1.6) { hit = true; return; } if (L.shelter(p.pos.x, p.pos.z)) { hit = true; b.hint('shelter'); return; } if (p.rolling) return; hit = true; G.combat?.damage(p, { source: b, ...b.hit(2.2, 'physical', { heavy: true }), origin: { x: p.pos.x - dx, z: p.pos.z - dz } }); G.combat?.knockback?.(p, dx, dz, 8); b.sound('slam', { x: p.pos.x, z: p.pos.z }); G.fx?.screenFlash?.('#7fdfe8', 0.3, 0.4); } }
    },
  }); b.action.onCancel = off;
}

// ================================================================================================================
export const NERETH = {
  id: 'motherDrowned', rig: 'nereth', Actor: NerethActor, sound: 'nereth', hpMul: 1.75, dmgMul: 3.8, armorMul: 0.45, resist: { frost: 0.35, shadow: 0.15, fire: -0.2, lightning: -0.1 },
  phases: [0.66, 0.33], mobile: false, zoom: 38, radius: 2.1, height: 8, introSide: 4, introLift: 1.5, introLook: 0.45, introFov: 40, lootDelay: 8.4, deathView: 8,
  attacks: () => [
    { id: 'waves', w: 3, cd: 8, fn: waves }, { id: 'fists', w: 3.2, cd: 6, fn: fists }, { id: 'pages', w: 2.8, cd: 9, fn: pages }, { id: 'sweep', w: 4, max: 8, cd: 6, fn: sweep }, { id: 'vortex', w: 2, cd: 17, when: (b) => b.fightT > 8, fn: vortex },
    { id: 'chains', w: 2.4, min: 5, cd: 12, phases: [2, 3], fn: chains }, { id: 'dive', w: 2.2, cd: 17, phases: [2, 3], fn: dive }, { id: 'deep', w: 3, cd: 24, phases: [2, 3], when: (b) => b.L.flooded && b.L.level > 0.4, fn: deep },
    { id: 'great', w: 18, cd: 42, when: (b) => !b.L.none && b.fightT > 22 && !b.L.shelves.some((s) => s.falling) && b.L.pillars.some((p) => p.alive), fn: great },
  ],
  onStart(b) { b.cds.set('great', 24); b.L.active = true; if ('candleOn' in b.L) b.L.candleOn = 0; b.L.onLit = () => { b.hint('lit'); }; },
  onUpdate(b, dt) { const B = b.body, U = B.U.uBoil; U.value += ((b._boilTo || 0) - U.value) * Math.min(1, dt * 4); if (b.fightT > 5) b.hint('stands'); if (b.hidden || b.weakT > 0 || b.great || b.boilSafe > 0 || b.pendingPhase) return; const n = b.L.nearLit(b.pos.x, b.pos.z); if (n && n.d < 6.4) b.boil(n.s); },
  onPhase(b, n) {
    const L = b.L; if (n === 2) { b.say('p2'); b.sound('flood'); L.fallShelves(b); L.setLevel(FLOOD, 0.22); L.roughTo = 0.07; b.cds.set('deep', b.fightT + 9); b.cds.set('dive', b.fightT + 4); b.cds.set('great', Math.max(b.cds.get('great') || 0, b.fightT + 20)); } else if (n === 3) { b.say('p3'); b.sound('dark'); for (const s of L.stands) L.douse(s, 3); L.setDark(0.88); b.body.heartK = 1.35; b.speedK = 1.14; b.cds.set('great', Math.max(b.cds.get('great') || 0, b.fightT + 14)); }
  },
  onReset(b) { b.recover(); },
};
