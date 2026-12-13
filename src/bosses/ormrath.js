// Ormrath, der Stromfresser: ein Lindwurm, der seit dem Bruch an einem Glutstrom unter den Wendelauen frisst. Arena:
// Stromschlund (data/sites.js, world/areas/siteMaw.js, Start über das Stromherz: bosses/ormrathLair.js).
// Er hat keine Animationsclips: sein Leib (ormrathBody.js) folgt Kurven, jeder Angriff setzt nur Haltung oder Bahn.
//
//   P1 100–66 %  Schlundstoß (Kopf bleibt stecken = er ist offen, +60 % Schaden), Sichelschlag, Glutatem (schwenkt),
//                Durchbruch (taucht ab, bricht unter dem Helden hervor, springt im Bogen), Dornenkranz (Nahbereich)
//   P2  66–33 %  dazu Umschlingung (der Leib schließt einen Ring und zieht sich zu: durch die Lücke oder hindurchrollen)
//                und Kristallsaat (Splitter verbinden sich zu einem Blitzstern); Wurmbrut gräbt sich aus
//   P3    < 33 % der Strom überlädt: Glut statt Kristall, schneller, Stoßfolgen, Glutspeier aus dem Boden und der
//                Sog (zieht den Helden ins offene Maul)
import * as THREE from 'three';
import { G } from '../core/G.js';
import { BossActor } from './core.js';
import { OrmrathBody, RINGS, RING_SIZE, BODY_LENGTH } from './ormrathBody.js';
import { FX_UNIFORMS, NOISE_GLSL } from '../render/fx/common.js';
import { rain, waveRing, rnd, TAU } from './moves.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const CRYS = 0x3fe8ee, HOT = 0xff6a24;
const CLIPS = { Roar: 2.4, Intro: 6.2, Death: 4.2 };
const tt = (k, fb) => { const v = G.t?.(k); return v && v !== k ? v : fb; };

// ================================================================================================================
// Schlundstrahl: zwei ineinander laufende Feuerkegel vom Maul zum Boden
// ================================================================================================================
const BEAM_GEO = (() => {
  const g = new THREE.CylinderGeometry(1, 0.28, 1, 20, 10, true);
  return g.translate(0, 0.5, 0).rotateX(Math.PI / 2);            // Länge 0..1 entlang +Z, vorn weit
})();
class BreathBeam {
  constructor() {
    this.u = { uTime: FX_UNIFORMS.uTime, uK: { value: 0 } };
    const mat = (inner) => new THREE.ShaderMaterial({
      uniforms: { ...this.u, uInner: { value: inner } },
      vertexShader: `varying vec2 vUv; varying float vF; uniform float uTime, uInner;
        void main() { vUv = uv; vec3 p = position; float w = 1.0 + 0.12 * sin(uv.y * 22.0 - uTime * 26.0 + uInner * 2.0); p.xy *= w;
          vec4 mv = modelViewMatrix * vec4(p, 1.0); vec3 n = normalize(normalMatrix * normal); vF = abs(dot(n, normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec2 vUv; varying float vF; uniform float uTime, uK, uInner; ${NOISE_GLSL}
        void main() { float s = vUv.y; vec2 q = vec2(vUv.x * 6.0, s * 5.0 - uTime * (9.0 + uInner * 4.0));
          float n = fxFbm(q) * 0.65 + fxFbm(q * 2.3 + 4.0) * 0.45;
          float a = smoothstep(0.28 + 0.22 * s, 0.85, n + 0.18 * uInner) * smoothstep(0.02, 0.6, vF) * smoothstep(0.0, 0.06, s) * (1.0 - smoothstep(0.82, 1.0, s) * 0.6);
          vec3 c = mix(vec3(1.0, 0.22, 0.03), vec3(1.0, 0.75, 0.32), clamp(n * 1.3 - 0.45 + uInner * 0.35 - s * 0.25, 0.0, 1.0));
          gl_FragColor = vec4(c * (1.1 + uInner * 0.9), 1.0) * a * uK * 0.85; }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    this.group = new THREE.Group(); this.group.name = 'ormrathBreath';
    this.meshes = [0, 1].map((i) => { const m = new THREE.Mesh(BEAM_GEO, mat(i)); m.frustumCulled = false; m.renderOrder = 6; this.group.add(m); return m; });
    this.on = false; this.k = 0; this.done = false;
    G.scene.add(this.group);
  }
  set(from, to) {
    const L = from.distanceTo(to);
    this.group.position.copy(from); this.group.lookAt(to);
    this.meshes[0].scale.set(1.5, 1.5, L); this.meshes[1].scale.set(0.8, 0.8, L * 0.98);
  }
  update(dt) {
    this.k = clamp(this.k + (this.on ? dt * 6 : -dt * 5), 0, 1);
    this.u.uK.value = this.k;
    if (!this.on && this.k <= 0) this.dispose();
  }
  dispose() { if (this.done) return; this.done = true; G.scene.remove(this.group); for (const m of this.meshes) m.material.dispose(); }
}

// ================================================================================================================
// Der Kampf
// ================================================================================================================
export class OrmrathActor extends BossActor {
  // ------------------------------------------------ Modell
  async _load() {
    let body = null;
    try { body = await OrmrathBody.load(); } catch (e) { console.error('[ormrath] Modell fehlt', e); }
    if (this.state === 'removed' || !body) { body?.dispose(); return; }
    this.body = body;
    this.group.add(body.group);
    G.scene.add(this.group);
    this.flashMats = body.mats.map((m) => ({ m, base: new THREE.Color(0), baseI: 1 }));
    this.ex = { impact_Roar: 0.95, impact_Intro: 3.9, impact_Death: 1.7 };
    this.script = null; this.busy = false; this.weakT = 0; this.over = 0; this.overTo = 0;
    this.shards = [];
    this._a = V3(); this._b = V3(); this._fxT = 0; this._contactT = 0;
    body.onGround = (x, z, r, v, fresh) => this._groundFx(x, z, r, v, fresh);
    body.hole.x = this.pos.x; body.hole.z = this.pos.z;
    // Treffer, solange der Kopf im Boden steckt, sitzen tiefer
    this._preHit = (target, hit, mod) => { if (target === this && this.weakT > 0) mod.mul *= 1.6; };
    G.combat?.preHitHooks?.push(this._preHit);
    if (G.lights) this.light = G.lights.add({ x: this.pos.x, y: 5, z: this.pos.z, color: CRYS, intensity: 0, distance: 22, priority: 2 });
    this.state = 'ready';
  }

  // Clips gibt es nicht: die Basisklasse fragt nur nach Brüllen, Auftritt und Tod
  has(c) { return c in CLIPS; }
  clipDur(c) { return CLIPS[c] || 0; }
  loopClip() { /* Ruhehaltung stellt sich von selbst ein */ }
  play(name, o = {}) {
    const sp = o.speed ?? 1;
    if (!CLIPS[name]) return 0;
    this.script = { name, t: 0, sp };
    if (name === 'Intro') { this.body.nest(this.pos.x, this.pos.z, this.rot); this.body.riseTo = 0; }
    return CLIPS[name] / sp;
  }

  // ------------------------------------------------ je Bild
  update(dt, rdt) {
    super.update(dt, rdt);
    const b = this.body;
    if (!b || this.state === 'removed') return;
    this.group.position.set(0, this.state === 'dead' ? this.pos.y || 0 : 0, 0); this.group.rotation.y = 0;
    if (!(dt > 0) || this.state === 'ready') return;
    if (b.mode === 'stand' && this.weakT <= 0) b.yaw = this.rot;
    if (this.script) this._runScript(dt);
    else if (!this.action && b.mode === 'stand') this._idlePose();
    if (this.weakT > 0) {
      this.weakT -= dt;
      if (this.weakT <= 0) this._endWeak();
    }
    b.update(dt);
    if (this.shards.length) this._updateShards(dt);
    this.over += clamp(this.overTo - this.over, -dt * 0.5, dt * 0.5);
    b.U.uOver.value = this.over;
    if (this.state !== 'dead') this._contact(dt);
    if (this.light) {
      const s = this.light.src || this.light, h = b.head.pos;
      s.x = h.x; s.y = Math.max(1, h.y - 1); s.z = h.z;
      s.color?.set?.(this.over > 0.5 ? HOT : CRYS);
      s.intensity = h.y > -1 && this.state !== 'dead' ? 16 + b.cur.jaw * 14 : 0;
    }
  }

  _idlePose() {
    const b = this.body, w = b.want, p = G.player;
    const d = p ? this.playerDist() : 10;
    w.f = 3.2 + clamp(d - 8, -2, 3) * 0.3; w.s = 0; w.h = this.phase >= 3 ? 7.2 : 8.2; w.jaw = this.phase >= 3 ? 0.3 : 0.06; w.lookK = 1;
    b.stiff = 4; b.sway = 1; b.shiver = 0;
    if (p) b.look.set(p.pos.x, 1.4, p.pos.z);
  }

  _runScript(dt) {
    const s = this.script, b = this.body, w = b.want, p = G.player;
    s.t += dt * s.sp;
    const t = s.t, f = { x: Math.sin(this.rot), z: Math.cos(this.rot) };
    if (p && s.name !== 'Death') b.look.set(p.pos.x, 2.5, p.pos.z);
    if (s.name === 'Roar' || s.name === 'Intro') {
      const t0 = s.name === 'Intro' ? 2.9 : 0;
      if (s.name === 'Intro') {
        // Beben, dann bricht er vor dem Helden aus der Erde
        if (t < 1.7) { b.riseTo = 0; if (!s.q) { s.q = true; this.sound('rumble'); this.shake(0.35, 1.5); } this._tremor(dt, this.pos.x, this.pos.z, 5); }
        else if (!s.up) { s.up = true; b.up(0.85); this.sound('erupt'); this.shake(0.9, 0.9); this._eruptFx(this.pos.x, this.pos.z, 1.5); }
      }
      const k = t - t0;
      if (k < 0) { w.f = 1.8; w.h = 9; w.jaw = 0.1; } else if (k < 0.8) { w.f = 0.2; w.s = 0; w.h = 10; w.jaw = 0.25; b.stiff = 5; b.sway = 0.3; } else if (k < 2.2) {
        w.f = 3.4; w.h = 9; w.jaw = 1.15; b.stiff = 9; b.shiver = 0.16; b.look.set(this.pos.x + f.x * 14, 7, this.pos.z + f.z * 14);
        this._fxT -= dt;
        if (this._fxT <= 0) { this._fxT = 0.16; const m = b.mouth(this._a, 3.5); G.fx?.burst(this.over > 0.4 ? 'fire' : 'ember', m.x, m.y, m.z, { count: 6 }); }
      } else { b.shiver = 0; w.jaw = 0.1; }
    } else if (s.name === 'Death') {
      // aufbäumen, niederstürzen, zu Stein werden
      const U = b.U;
      if (t < 1.1) { w.f = 0.5; w.s = 0; w.h = 10.5; w.jaw = 1.1; b.stiff = 5; b.shiver = 0.3; b.look.set(this.pos.x + f.x * 6, 16, this.pos.z + f.z * 6); } else {
        b.shiver = 0; b.sway = 0; b.stiff = 5.5; w.f = 8.2; w.s = this._fall || (this._fall = Math.random() < 0.5 ? 3.2 : -3.2); w.h = 1.15; w.jaw = 0.55;
        b.local(13, w.s * 1.6, 0.6, b.look); b.arch.to = 0.62;
        b.tail.free = true; b.tail.stiff = 2; b.tail.tip.set(b.tail.x + f.x * 9, 0.4, b.tail.z + f.z * 9);
      }
      if (t > 1.75 && !s.hit) { s.hit = true; const h = b.head.pos; this.shake(1.1, 0.8); G.fx?.shockwave?.(h.x, h.z, { radius: 11, color: 0xffc890 }); G.fx?.burst('dust', h.x, 0.4, h.z, { count: 40 }); G.fx?.debris('stone', h.x, 0.6, h.z, { count: 16, strength: 7 }); }
      b.railSpeed *= Math.exp(-dt * 2.2);
      U.uGlowK.value = Math.max(0, 0.85 * (1 - t / 3.4) * (0.6 + 0.4 * Math.random()));
      U.uStone.value = clamp((t - 1.6) / 3.2, 0, 1);
    }
    if (t >= CLIPS[s.name] && s.name !== 'Death') { this.script = null; b.shiver = 0; }
  }

  // ------------------------------------------------ Boden, Staub, Berührung
  _groundFx(x, z, r, v, fresh) {
    if (fresh) { G.fx?.debris('stone', x, 0.4, z, { count: 7, strength: 6 }); G.fx?.burst('dust', x, 0.3, z, { count: 14 }); return; }
    this._gT = (this._gT || 0) - 1;
    if (this._gT <= 0) { this._gT = 9; G.fx?.burst('dust', x + rnd(-r, r), 0.2, z + rnd(-r, r), { count: 4 }); }
  }
  _tremor(dt, x, z, r) {
    this._trT = (this._trT || 0) - dt;
    if (this._trT > 0) return;
    this._trT = 0.09;
    const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * r;
    G.fx?.burst('dust', x + Math.cos(a) * d, 0.1, z + Math.sin(a) * d, { count: 4 });
    if (Math.random() < 0.4) G.fx?.debris('stone', x + Math.cos(a) * d, 0.2, z + Math.sin(a) * d, { count: 2, strength: 3.5 });
  }
  _eruptFx(x, z, k = 1) {
    G.fx?.shockwave?.(x, z, { radius: 7 * k, color: 0xffd0a0 });
    G.fx?.burst('dust', x, 0.4, z, { count: Math.round(34 * k) });
    G.fx?.debris('stone', x, 0.5, z, { count: Math.round(16 * k), strength: 9 });
    G.fx?.decal('slam', x, z, { size: 8 * k, life: 16 });
    G.fx?.lightFlash?.(x, 2, z, this.over > 0.5 ? HOT : CRYS, 34, 14, 0.4);
  }

  /** Der Leib ist fest: Wer dagegenläuft, wird weggedrückt; ein rasender Leib verletzt. Eine Rolle gleitet hindurch. */
  _contact(dt) {
    const p = G.player, b = this.body;
    this._contactT -= dt;
    if (!p || !p.alive || p.rolling || b.mode === 'under') return;
    const i0 = b.mode === 'rail' ? 0 : 1;
    for (let i = i0; i < RINGS; i++) {
      const P = b.P[i];
      if (P.y > 2.3 || P.y < -0.7) continue;
      const dx = p.pos.x - P.x, dz = p.pos.z - P.z, l = Math.hypot(dx, dz) || 0.01, R = RING_SIZE[i] * 1.2 + (p.radius || 0.45);
      if (l >= R) continue;
      const push = Math.min(R - l, 6 * dt + 0.05), o = this._cs || (this._cs = { x: 0, z: 0, blocked: false });
      if (G.nav?.slide) { G.nav.slide(p.pos.x, p.pos.z, dx / l * push, dz / l * push, p.radius || 0.45, o); p.pos.x = o.x; p.pos.z = o.z; } else { p.pos.x += dx / l * push; p.pos.z += dz / l * push; }
      p._syncVisual?.();
      if (b.mode === 'rail' && b.railSpeed > 8 && this._contactT <= 0 && this.state === 'fight') {
        this._contactT = 0.9;
        G.combat?.damage(p, { source: this, ...this.hit(0.4, 'physical'), origin: { x: P.x, z: P.z } });
        G.combat?.knockback(p, dx, dz, 2.5);
      }
      break;
    }
  }

  // ------------------------------------------------ Schwachstelle
  openWeak(dur, x, z) {
    this.weakT = dur;
    this.pos.x = x; this.pos.z = z;                       // Trefferfläche liegt jetzt am Kopf
    G.fx?.ring(x, z, 0xffd27a, 4.4, 0.7, { thickness: 0.16, intensity: 1.3 });
    if (!this._hinted) { this._hinted = true; G.ui?.toast?.(tt('boss.ormrath.stuck', 'Sein Schädel steckt fest. Schlag jetzt zu!'), 3); }
  }
  _endWeak() {
    this.weakT = 0;
    const h = this.body.hole;
    this.pos.x = h.x; this.pos.z = h.z;
  }

  _checkPhase() { if (!this.busy && this.weakT <= 0) super._checkPhase(); }

  // ------------------------------------------------ Verschwinden und Auftauchen
  vanish() {
    this.hidden = true; this.untargetable = true; this.busy = true;
    G.spatial?.remove(this);
    if (G.ui && G.ui.hover === this) G.ui.hover = null;
  }
  /** Der Leib auf der Bahn ist angreifbar: getroffen wird der Ring, der dem Helden am nächsten liegt. */
  expose() { this.hidden = false; this.untargetable = false; G.spatial?.add(this); }
  trackBody() {
    const p = G.player, B = this.body;
    let bd = 1e9, bi = -1;
    for (let i = 0; i < RINGS; i += 2) { const P = B.P[i]; if (P.y < -1 || P.y > 7) continue; const d = (P.x - p.pos.x) ** 2 + (P.z - p.pos.z) ** 2; if (d < bd) { bd = d; bi = i; } }
    if (bi >= 0) { this.pos.x = B.P[bi].x; this.pos.z = B.P[bi].z; }
  }
  appear(x, z) {
    const b = this.body, p = G.player;
    this.pos.x = x; this.pos.z = z;
    if (p) this.rot = this.angleTo(p.pos.x, p.pos.z);
    b.nest(x, z, this.rot); b.up(1.5 * Math.min(1.25, this.speedK));
    this._idlePose(); b.stiff = 6;
    this.sound('erupt'); this.shake(0.7, 0.6); this._eruptFx(x, z, 1.1);
    this.after(0.35, () => { if (this.state === 'dead' || this.state === 'removed') return; this.hidden = false; this.untargetable = false; this.busy = false; G.spatial?.add(this); });
  }
  /** Platz zum Auftauchen: in der Arena, 8–12 m vom Helden. */
  nestSpot() {
    const A = this.arena, p = G.player;
    let best = { x: A.x, z: A.z }, bs = -1e9;
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * Math.max(4, A.r - 9), q = this.clampArena(A.x + Math.sin(a) * r, A.z + Math.cos(a) * r, 7);
      const d = p ? Math.hypot(q.x - p.pos.x, q.z - p.pos.z) : 10;
      // Norden bevorzugen: dort verdeckt er den Helden nicht und steht groß im Bild
      const s = -Math.abs(d - 9.5) * 1.5 - (q.z - (p ? p.pos.z : A.z)) * 0.35 + Math.random() * 1.5;
      if (s > bs) { bs = s; best = q; }
    }
    return best;
  }

  /** Nach Tod des Helden oder Abbruch: zurück ins Nest. */
  recover() {
    this._clearShards();
    this.script = null; this.weakT = 0; this.busy = false;
    const h = this.home;
    this.pos.x = h.x; this.pos.z = h.z;
    if (this.body) { this.body.shiver = 0; this.body.nest(h.x, h.z, this.rot); this.body.up(1.2); }
  }

  // ------------------------------------------------ Kristalle der Saat
  addShard(x, z, s = 1) {
    const b = this.body, m = new THREE.Mesh(b.geo.shard, b.matHead);
    m.position.set(x, -0.2, z); m.rotation.set(rnd(-0.15, 0.15), Math.random() * TAU, rnd(-0.15, 0.15)); m.scale.setScalar(0.01);
    m.castShadow = true; this.group.add(m);
    const o = { m, x, z, s, t: 0, dead: false };
    this.shards.push(o);
    return o;
  }
  _updateShards(dt) {
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const o = this.shards[i];
      o.t += dt;
      const k = Math.min(1, o.t * 6);
      o.m.scale.setScalar(o.s * k * (1 + 0.12 * Math.sin(k * 3.14)));
      if (o.dead) { this.group.remove(o.m); this.shards.splice(i, 1); }
    }
  }
  _clearShards() { for (const o of this.shards) this.group.remove(o.m); this.shards.length = 0; }

  stunPlayer(d) { super.stunPlayer(d); }

  onKilled() {
    if (this.state === 'dead') return;
    const b = this.body;
    this._clearShards();
    this.weakT = 0;
    if (b && b.mode !== 'stand') {                        // mitten im Sprung gefällt: ein letztes Mal bricht er hervor
      const q = this.nestSpot();
      this.pos.x = q.x; this.pos.z = q.z;
      if (G.player) this.rot = this.angleTo(G.player.pos.x, G.player.pos.z);
      b.nest(q.x, q.z, this.rot); b.up(2.4); this._eruptFx(q.x, q.z, 1.5); this.sound('erupt');
    } else if (b) { this.pos.x = b.hole.x; this.pos.z = b.hole.z; }
    this.hidden = false;
    super.onKilled();
  }

  dispose() {
    if (this.state === 'removed') return;
    const H = G.combat?.preHitHooks, i = H ? H.indexOf(this._preHit) : -1;
    if (i >= 0) H.splice(i, 1);
    this._clearShards();
    const body = this.body; this.body = null;
    if (body) { body.group.parent?.remove(body.group); body.dispose(); }
    super.dispose();
  }
}

// ================================================================================================================
// Angriffe (Zeiten in Sekunden bei Tempo 1; act() teilt durch speedK)
// ================================================================================================================
const T = (b, t) => b.ts(t);

/** Schlundstoß: aufbäumen, mit dem Schädel in den Boden rammen. Beim letzten Stoß steckt der Kopf fest. */
function bite(b, left = 0) {
  const p = G.player, B = b.body, h = B.hole, w = B.want;
  if (!p) return;
  const d0 = Math.hypot(p.pos.x - h.x, p.pos.z - h.z) || 1, D = clamp(d0, 4.8, 11.5);
  const ux = (p.pos.x - h.x) / d0, uz = (p.pos.z - h.z) / d0, tx = h.x + ux * D, tz = h.z + uz * D, yaw = Math.atan2(ux, uz);
  const hitT = left > 0 && b._chain2 ? 0.78 : 1.05, stuck = left > 0 ? 0.35 : b.phase >= 3 ? 1.7 : 2.2;
  b.act(null, {
    dur: hitT + stuck + 0.55, recover: left > 0 ? 0 : 0.5,
    update: (dt, t) => {
      if (t < T(b, hitT - 0.24)) {
        b.turnTo(yaw, dt, 5);
        w.f = 0.3; w.s = 0; w.h = 9.6; w.jaw = 1; B.stiff = 7; B.sway = 0.2; B.look.set(tx, 1, tz);
      } else if (t < T(b, hitT + stuck)) {
        w.f = D - 3.1; w.h = 2.9; w.jaw = t < T(b, hitT) ? 1 : 0.12; B.stiff = 17; B.sway = 0; B.look.set(tx + ux * 0.6, -2.4, tz + uz * 0.6);
        B.shiver = t > T(b, hitT + 0.3) ? 0.14 : 0;
      } else { B.shiver = 0; B.stiff = 6; w.f = 2.6; w.h = 8; w.jaw = 0.1; }
    },
    events: [
      [0.05, () => b.sound('growl')],
      [hitT, () => {
        b.sound('bite'); b.shake(0.8, 0.45);
        B.holes.touch(tx, tz, 1.35, T(b, stuck + 0.3));
        b._eruptFx(tx, tz, 0.75);
        if (b.phase >= 2) waveRing(b, tx, tz, { speed: 8, max: 9, width: 0.9, color: b.over > 0.5 ? HOT : CRYS, mult: 0.45, element: b.over > 0.5 ? 'fire' : 'lightning', start: 2.6 });
        if (left <= 0) b.openWeak(T(b, stuck), tx, tz);
      }],
      [hitT + stuck, () => { G.fx?.debris('stone', tx, 0.4, tz, { count: 8, strength: 6 }); }],
    ],
    onEnd: () => { B.shiver = 0; if (left > 0 && b.state === 'fight' && !b.pendingPhase) { b._chain2 = true; bite(b, left - 1); } else b._chain2 = false; },
  });
  b.tele({ shape: 'circle', x: tx, z: tz, r: 3, delay: T(b, hitT), hit: b.hit(1.55, 'physical', { knockback: 4, heavy: true }) });
}

/** Sichelschlag: der Schweif gräbt sich seitlich neben dem Helden aus, steht hoch auf und fällt der Länge nach. */
function tailSlam(b, n = 1) {
  const p = G.player, B = b.body, tail = B.tail;
  if (!p) return;
  const per = 1.75, first = 0.55;
  let line = null;
  const aim = (k) => {
    const dx = p.pos.x - tail.x, dz = p.pos.z - tail.z, l = Math.hypot(dx, dz) || 1;
    line = { x: dx / l, z: dz / l };
    b.tele({ shape: 'line', x: tail.x, z: tail.z, dir: line, length: 13.5, width: 3, delay: T(b, per - 0.45), hit: b.hit(1.35, 'physical', { knockback: 3.5, heavy: true }), sound: k ? false : undefined });
  };
  const ev = [[0, () => { tail.to = 0; tail.speed = 4.5; }], [0.32, () => {
    const a = b.angleTo(p.pos.x, p.pos.z) + (Math.random() < 0.5 ? 1 : -1) * rnd(1.5, 2.1);
    const q = b.clampArena(p.pos.x + Math.sin(a) * 8.5, p.pos.z + Math.cos(a) * 8.5, 2);
    tail.x = q.x; tail.z = q.z; tail.k = 0; tail.to = 1; tail.speed = 3.4; tail.free = true; tail.stiff = 7;
    tail.cur.set(q.x, 4, q.z); tail.tip.set(q.x, 11, q.z);
    b.sound('erupt'); b._eruptFx(q.x, q.z, 0.6);
  }]];
  for (let k = 0; k < n; k++) {
    const t0 = first + k * per;
    ev.push([t0, () => aim(k)]);
    ev.push([t0 + 0.12, () => { tail.stiff = 5; tail.tip.set(tail.x - line.x * 3.2, 11, tail.z - line.z * 3.2); }]);
    ev.push([t0 + per - 0.7, () => { b.sound('tail'); tail.stiff = 15; tail.tip.set(tail.x + line.x * 11.5, 0.55, tail.z + line.z * 11.5); }]);
    ev.push([t0 + per - 0.45, () => {
      b.sound('slam'); b.shake(0.75, 0.4);
      const x = tail.x, z = tail.z;
      for (let i = 1; i <= 5; i++) {
        const d = i * 2.4;
        G.fx?.debris('stone', x + line.x * d, 0.3, z + line.z * d, { count: 4, strength: 5 });
        G.fx?.decal('crack', x + line.x * d, z + line.z * d, { size: 3.2, life: 12 });
      }
      G.fx?.trail('dust', x, 0.3, z, x + line.x * 12, 0.3, z + line.z * 12, { spacing: 0.9, count: 4 });
      const ex = x + line.x * 12, ez = z + line.z * 12;
      G.fx?.shockwave?.(ex, ez, { radius: 5, color: b.over > 0.5 ? HOT : CRYS });
      G.fx?.lightFlash?.(ex, 1.2, ez, b.over > 0.5 ? HOT : CRYS, 30, 10, 0.35);
    }]);
  }
  b.act(null, { dur: first + n * per + 0.1, recover: 0.5, events: ev, update: (dt) => { b.turnTo(b.angleTo(p.pos.x, p.pos.z), dt, 1.6); b._idlePose(); }, onEnd: () => { tail.free = false; tail.stiff = 4; tail.speed = 1.6; } });
}

/** Glutatem: langer Atemzug, dann schwenkt ein Feuerstrahl über den Boden und lässt ihn brennen. */
function breath(b) {
  const p = G.player, B = b.body, w = B.want, h = B.hole;
  if (!p) return;
  const yaw0 = b.angleTo(p.pos.x, p.pos.z), D = clamp(b.playerDist(), 7, 13), side = Math.random() < 0.5 ? 1 : -1;
  const A = b.phase >= 3 ? 1.25 : 1.0, wind = 1.35, dur = b.phase >= 3 ? 2.1 : 2.5, from = V3(), to = V3();
  let beam = null, loop = null, tick = 0, patch = -9, fx = 0;
  const stop = () => { if (beam) beam.on = false; loop?.stop?.(0.3); loop = null; };
  b.act(null, {
    dur: wind + dur + 0.5, recover: 0.6,
    update: (dt, t) => {
      const t0 = T(b, wind), t1 = T(b, wind + dur), k = clamp((t - t0) / (t1 - t0), 0, 1), yaw = yaw0 + side * A * (k * 2 - 1);
      B.stiff = 6; B.sway = 0.15;
      if (t < t0) {
        b.turnTo(yaw0 - side * A * 0.75, dt, 2.4); w.f = 0.8; w.h = 8.6; w.jaw = 0.25 + 0.5 * t / t0; B.look.set(h.x + Math.sin(yaw) * D, 1, h.z + Math.cos(yaw) * D);
        fx -= dt;
        if (fx <= 0) { fx = 0.07; B.mouth(from, 2.8); const a = Math.random() * TAU, r = rnd(2, 4); G.fx?.trail('ember', from.x + Math.cos(a) * r, from.y + rnd(-1.5, 1.5), from.z + Math.sin(a) * r, from.x, from.y, from.z, { spacing: 0.7 }); }
      } else if (t < t1) {
        b.rot = yaw; w.f = 3.6; w.h = 5.6; w.jaw = 1.05; B.stiff = 10; B.shiver = 0.06;
        to.set(h.x + Math.sin(yaw) * D, 0.15, h.z + Math.cos(yaw) * D);
        B.look.set(h.x + Math.sin(yaw) * (D + 1), 0.4, h.z + Math.cos(yaw) * (D + 1));
        B.mouth(from, 2.3);
        if (beam) beam.set(from, to);
        fx -= dt;
        if (fx <= 0) { fx = 0.06; G.fx?.burst('fire', to.x + rnd(-0.8, 0.8), 0.3, to.z + rnd(-0.8, 0.8), { count: 5 }); G.fx?.lightFlash?.(to.x, 1.4, to.z, 0xff7a2a, 22, 10, 0.16); }
        // der Boden fängt Feuer
        if (Math.abs(yaw - patch) * D > 3) { patch = yaw; b.ground({ x: to.x, z: to.z, r: 1.7, dur: b.phase >= 3 ? 6.5 : 4.5, visual: 'fire', tick: 0.5, hit: b.hit(0.13, 'fire'), sound: false }); G.fx?.decal('burn', to.x, to.z, { size: 4, life: 9 }); }
        tick -= dt;
        if (tick <= 0 && p.alive && !p.rolling) {
          const sx = h.x + (to.x - h.x) * 0.6, sz = h.z + (to.z - h.z) * 0.6, ex = h.x + (to.x - h.x) * 1.15, ez = h.z + (to.z - h.z) * 1.15;
          const lx = ex - sx, lz = ez - sz, q = clamp(((p.pos.x - sx) * lx + (p.pos.z - sz) * lz) / (lx * lx + lz * lz), 0, 1);
          if (Math.hypot(p.pos.x - sx - lx * q, p.pos.z - sz - lz * q) < 1.75) { tick = 0.3; G.combat?.damage(p, { source: b, ...b.hit(0.55, 'fire'), origin: { x: h.x, z: h.z } }); }
        }
      } else { B.shiver = 0; w.jaw = 0.2; stop(); }
    },
    events: [
      [0, () => b.sound('inhale')],
      [wind, () => { beam = new BreathBeam(); beam.on = true; B.mouth(from, 2.3); to.set(h.x + Math.sin(b.rot) * D, 0.15, h.z + Math.cos(b.rot) * D); beam.set(from, to); b.addEffect(beam); b.sound('breath_start'); loop = b.sound('breath_loop'); b.shake(0.3, dur); }],
      [wind + dur, stop],
    ],
    onEnd: () => { B.shiver = 0; stop(); },
  });
  b.action.onCancel = () => { B.shiver = 0; stop(); };
  b.tele({ shape: 'cone', x: h.x, z: h.z, r: D + 2, dir: yaw0, angle: A * 2 + 0.25, delay: T(b, wind), hit: null, faint: true });
}

/** Dornenkranz: wer am Leib klebt, bekommt Kristalldornen aus dem Boden zu spüren. */
function thorns(b) {
  const B = b.body, w = B.want, h = { x: B.hole.x, z: B.hole.z }, hitT = 1.0;
  b.act(null, {
    dur: hitT + 0.7, recover: 0.5,
    update: (dt, t) => { B.stiff = 8; w.f = 0; w.s = 0; w.h = t < T(b, hitT) ? 6 : 9.4; w.jaw = 0.5; B.shiver = t < T(b, hitT) ? 0.1 : 0; },
    events: [[hitT, () => {
      b.sound('crystal'); b.shake(0.6, 0.4);
      const n = 12, sh = [];
      for (let i = 0; i < n; i++) { const a = i / n * TAU + rnd(-0.15, 0.15), r = rnd(3.2, 5.2); sh.push(b.addShard(h.x + Math.sin(a) * r, h.z + Math.cos(a) * r, rnd(0.65, 1))); }
      G.fx?.shockwave?.(h.x, h.z, { radius: 7, color: b.over > 0.5 ? HOT : CRYS });
      G.fx?.lightFlash?.(h.x, 1.5, h.z, b.over > 0.5 ? HOT : CRYS, 34, 13, 0.4);
      b.after(0.9, () => { for (const s of sh) { if (!s.dead) G.fx?.burst('ice_shatter', s.x, 0.8, s.z, { count: 5 }); s.dead = true; } });
    }]],
    onEnd: () => { B.shiver = 0; },
  });
  b.tele({ shape: 'circle', x: h.x, z: h.z, r: 6, delay: T(b, hitT), hit: b.hit(1.2, 'lightning', { knockback: 6, heavy: true }) });
}

/** Abtauchen. next() folgt, sobald er unten ist. */
function dive(b, next) {
  const B = b.body;
  b.busy = true;
  b.act(null, {
    dur: 0.95, recover: 0,
    update: (dt, t) => { B.want.jaw = 0.1; B.want.h = 8.5; B.want.f = 0.6; B.stiff = 7; if (t > T(b, 0.2)) b._tremor(dt, B.hole.x, B.hole.z, 3); },
    events: [[0.2, () => { B.down(1.7); b.sound('burrow'); b.shake(0.35, 0.7); b.vanish(); }]],
    onEnd: () => { B.hide(); if (b.state === 'fight') next(); },
  });
}
/** Auftauchen an neuer Stelle, angekündigt. */
function emerge(b) {
  const q = b.nestSpot(), warn = 0.95;
  b.act(null, {
    dur: warn + 0.75, recover: 0.35,
    update: (dt, t) => { if (t < T(b, warn)) b._tremor(dt, q.x, q.z, 3.2); else if (G.player) b.turnTo(b.angleTo(G.player.pos.x, G.player.pos.z), dt, 4); },
    events: [[0, () => b.sound('rumble')], [warn, () => b.appear(q.x, q.z)]],
  });
  b.tele({ shape: 'circle', x: q.x, z: q.z, r: 3.6, delay: T(b, warn), hit: b.hit(1.2, 'physical', { knockback: 5, heavy: true }) });
}

/** Durchbruch: eine Erdwelle jagt den Helden, dann schießt der ganze Leib unter ihm hervor und taucht im Bogen ein. */
function breach(b) {
  dive(b, () => eruptLeap(b, b.phase >= 3 ? 1 : 0));
}
function eruptLeap(b, again) {
  const p = G.player, B = b.body, A = b.arena;
  if (!p) { emerge(b); return; }
  const c = { x: B.hole.x, z: B.hole.z }, chase = again > 0 || !b._second ? 1.7 : 1.0, warn = 0.95, speed = 18;
  let last = { ...c }, spot = null, step = 0;
  const go = () => {
    let dx = A.x - spot.x, dz = A.z - spot.z;                                // über die Mitte hinweg, damit die Landung in der Arena liegt
    let l = Math.hypot(dx, dz);
    if (l < 3) { const a = Math.random() * TAU; dx = Math.sin(a); dz = Math.cos(a); l = 1; }
    const a = Math.atan2(dx, dz) + rnd(-0.5, 0.5), ux = Math.sin(a), uz = Math.cos(a);
    const land = b.clampArena(spot.x + ux * 15, spot.z + uz * 15, 1.5), L = Math.hypot(land.x - spot.x, land.z - spot.z) || 1;
    const vx = (land.x - spot.x) / L, vz = (land.z - spot.z) / L, P = (f, y) => [spot.x + vx * f, y, spot.z + vz * f], H = 6 + L * 0.32;
    const r = B.startRail([P(-0.8, -50), P(-0.8, -9), P(0, 0), P(L * 0.22, H * 0.78), P(L * 0.5, H), P(L * 0.78, H * 0.78), P(L, 0), P(L + 0.8, -9), P(L + 0.8, -70)], speed, { up: V3(-vx, 0, -vz) });
    let u0 = 0; const q = V3(); while (u0 < r.length && r.at(u0, q).y < -2.6) u0 += 0.4;
    let u1 = u0 + 6; while (u1 < r.length && r.at(u1, q).y > 0) u1 += 0.4;
    B.railU = u0; B.cur.jaw = 1; B.want.jaw = 1;
    b.sound('erupt'); b.shake(1, 0.7); b._eruptFx(spot.x, spot.z, 1.4);
    const tl = (u1 - u0 - 3) / speed;
    b.tele({ shape: 'circle', x: land.x, z: land.z, r: 3.8, delay: tl, hit: b.hit(1.3, 'physical', { knockback: 4, heavy: true }) });
    b.after(tl, () => { b.sound('land'); b.shake(0.9, 0.5); b._eruptFx(land.x, land.z, 1.2); B.want.jaw = 0.2; if (b.phase >= 2) waveRing(b, land.x, land.z, { speed: 9, max: 13, width: 1, color: b.over > 0.5 ? HOT : CRYS, mult: 0.5, element: b.over > 0.5 ? 'fire' : 'lightning', start: 3 }); });
    const total = (u1 - u0 + BODY_LENGTH) / speed + 0.15;
    b.expose();
    b.act(null, {
      dur: total * b.speedK, recover: 0,
      update: () => { b.trackBody(); const h = B.head.pos; if (h.y > 1 && Math.random() < 0.5) G.fx?.burst('dust', h.x, h.y, h.z, { count: 2 }); },
      onEnd: () => { b.vanish(); B.hole.x = land.x; B.hole.z = land.z; B.hide(); if (b.state !== 'fight') return; if (again > 0) { b._second = true; eruptLeap(b, again - 1); } else { b._second = false; emerge(b); } },
    });
  };
  b.act(null, {
    dur: chase + warn, recover: 0,
    update: (dt, t) => {
      if (t < T(b, chase)) {
        const dx = p.pos.x - c.x, dz = p.pos.z - c.z, l = Math.hypot(dx, dz) || 1, v = Math.min(l, (11 + step) * dt);
        c.x += dx / l * v + Math.cos(t * 7) * dt * 2.5 * Math.min(1, l / 6); c.z += dz / l * v + Math.sin(t * 7) * dt * 2.5 * Math.min(1, l / 6);
        if (Math.hypot(c.x - last.x, c.z - last.z) > 1.35) { last = { ...c }; B.holes.touch(c.x, c.z, 0.62, 0.35); G.fx?.burst('dust', c.x, 0.2, c.z, { count: 6 }); G.fx?.debris('stone', c.x, 0.3, c.z, { count: 2, strength: 4 }); }
      } else if (spot) b._tremor(dt, spot.x, spot.z, 3.4);
    },
    events: [
      [0, () => { b.sound('rumble'); b.shake(0.25, chase); }],
      [chase, () => {
        spot = b.clampArena(p.pos.x, p.pos.z, 1.5);
        b.tele({ shape: 'circle', x: spot.x, z: spot.z, r: 4, delay: T(b, warn), hit: b.hit(1.7, 'physical', { knockback: 6, heavy: true }) });
      }],
    ],
    onEnd: () => { if (b.state === 'fight' && spot) go(); else emerge(b); },
  });
}

/** Umschlingung: der Leib schießt im Kreis um den Helden aus der Erde, schließt sich, zieht zu, der Kopf stößt in die Mitte. */
function coil(b) {
  dive(b, () => {
    const p = G.player, B = b.body;
    if (!p) { emerge(b); return; }
    const C = b.clampArena(p.pos.x, p.pos.z, 8.5), R0 = 6.9, R1 = 4.7, TURN = 5.95, speed = 21;
    const a0 = Math.random() * TAU, dir = Math.random() < 0.5 ? 1 : -1;
    const pts = (R) => {
      const at = (a, r, y) => [C.x + Math.sin(a0 + dir * a) * r, y, C.z + Math.cos(a0 + dir * a) * r];
      // Anlauf: senkrecht aus der Tiefe, dann in den Kreis
      const o = [at(-1.0, R, -60), at(-0.95, R, -10), at(-0.75, R, -3.4), at(-0.4, R, -0.4), at(-0.1, R, 0.75)];
      for (let a = 0.2; a < TURN; a += 0.28) o.push(at(a, R, 0.85));
      o.push(at(TURN, R, 1.2));
      const ring = o.length;
      o.push(at(TURN + 0.5, R * 0.95, 4.2), at(TURN + 1.1, R * 0.6, 6.2), at(TURN + 1.9, R * 0.18, 4.2), [C.x, 0, C.z], [C.x, -8, C.z], [C.x, -70, C.z]);
      return { o, ring };
    };
    const build = (R) => {
      const { o, ring } = pts(R), r = B.startRail(o, 0, {}), e = o[ring - 1];
      // Lauf bis zum Ende des Rings
      let best = 0, bd = 1e9;
      for (let i = 0; i < r.n; i++) { const d = (r.p[i * 3] - e[0]) ** 2 + (r.p[i * 3 + 1] - e[1]) ** 2 + (r.p[i * 3 + 2] - e[2]) ** 2; if (d < bd) { bd = d; best = r.l[i]; } }
      return best;
    };
    let end = build(R0), phase = 0, squeeze = 0;
    const q = V3(); let u0 = 0; while (u0 < end && B.cv.rail.at(u0, q).y < -2) u0 += 0.4;
    const tRing = (end - u0) / speed, hold = 0.35, tSq = 0.85, tHead = 0.5, hitT = tRing + hold + tSq + tHead;
    B.railU = u0; B.railSpeed = speed; B.want.jaw = 0.15;
    const k = b.speedK;                                                      // feste Zeiten: der Leib bestimmt den Takt
    b.expose();
    b.sound('erupt'); b.sound('coil'); b.shake(0.5, tRing);
    b.act(null, {
      dur: (hitT + (BODY_LENGTH + 6) / 24) * k, recover: 0,
      update: (dt, t) => {
        b.trackBody();
        if (t < tRing) return;
        if (t < tRing + hold + tSq) {
          if (phase === 0) { phase = 1; B.railSpeed = 0; b.sound('crystal'); }
          squeeze = clamp((t - tRing - hold) / tSq, 0, 1);
          const R = R0 + (R1 - R0) * squeeze * squeeze, up = B.head.up.clone();
          end = build(R); B.railU = end; B.railSpeed = 0; B.head.up.copy(up); B.want.jaw = 0.2 + squeeze * 0.7;
          b._tremor(dt, C.x, C.z, R);
        } else if (phase === 1) { phase = 2; B.railSpeed = 24; B.want.jaw = 1.1; b.sound('growl'); }
      },
      events: [[hitT * k, () => {
        b.sound('crush'); b.shake(1.1, 0.7); b._eruptFx(C.x, C.z, 1.5); B.want.jaw = 0.1;
        G.fx?.column?.(C.x, C.z, { color: b.over > 0.5 ? HOT : CRYS, height: 12, width: 4, dur: 0.9 });
        b.vanish();
      }]],
      onEnd: () => { B.hole.x = C.x; B.hole.z = C.z; B.hide(); if (b.state === 'fight') emerge(b); },
    });
    b.tele({ shape: 'circle', x: C.x, z: C.z, r: R0 - 1.3, delay: hitT, hit: b.hit(2.3, 'physical', { knockback: 2, heavy: true }) });
    if (!b._hintCoil) { b._hintCoil = true; G.ui?.toast?.(tt('boss.ormrath.coil', 'Er zieht den Kreis zu! Raus durch die Lücke oder mit einer Rolle hindurch.'), 3.2); }
  });
}

/** Kristallsaat: sieben Splitter fallen um den Helden, dann springen Blitze im Stern von einem zum nächsten. */
function seed(b) {
  const p = G.player, B = b.body, w = B.want, n = 7;
  if (!p) return;
  const c = b.clampArena(p.pos.x, p.pos.z, 6.5), a0 = Math.random() * TAU, R = 6.6, spots = [];
  for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU; spots.push(b.clampArena(c.x + Math.sin(a) * R, c.z + Math.cos(a) * R, 0.5)); }
  const made = new Array(n).fill(null), el = () => (b.over > 0.5 ? 'fire' : 'lightning'), hue = () => (b.over > 0.5 ? HOT : 0x9ff4ff);
  const fly = 0.95, tLand = 0.8 + fly, tStar = tLand + 0.75, starDelay = 1.35;
  b.act(null, {
    dur: 1.9, recover: 0.4,
    update: (dt, t) => { B.stiff = 8; w.f = t < T(b, 0.7) ? 0 : 3; w.h = t < T(b, 0.7) ? 6.5 : 9.8; w.jaw = 0.8; B.shiver = t < T(b, 0.8) ? 0.18 : 0; B.look.set(c.x, 8, c.z); },
    events: [[0, () => b.sound('growl')], [0.8, () => {
      b.sound('seed'); b.shake(0.4, 0.4);
      const h = B.head.pos;
      spots.forEach((s, i) => {
        const from = B.P[2 + i].y > 0 ? B.P[2 + i] : h;
        G.fx?.trail('frost_sparkle', from.x, from.y + 1.5, from.z, s.x, 9, s.z, { spacing: 1.1 });
      });
      rain(b, {
        spots, r: 1.9, delay: T(b, fly), stagger: 0.05, mult: 0.7, element: el(), fall: 'frost', decal: 'crack', burst: 'ice_shatter', light: hue(),
        onLand: (s) => { const i = spots.indexOf(s); made[i] = b.addShard(s.x, s.z, rnd(0.95, 1.25)); b.sound('crystal'); },
      });
    }]],
    onEnd: () => { B.shiver = 0; },
  });
  b.after(T(b, tStar), () => {
    if (b.state !== 'fight' && b.state !== 'transition') return;
    const links = [];
    for (let i = 0; i < n; i++) if (made[i] && made[(i + 3) % n]) links.push([made[i], made[(i + 3) % n]]);
    links.forEach(([s, e], i) => {
      const dx = e.x - s.x, dz = e.z - s.z, l = Math.hypot(dx, dz) || 1;
      b.tele({
        shape: 'line', x: s.x, z: s.z, dir: { x: dx / l, z: dz / l }, length: l, width: 1.3, delay: T(b, starDelay), sound: i ? false : undefined,
        hit: b.hit(0.9, el(), { knockback: 1 }),
        onResolve: () => {
          G.fx?.bolt?.(s.x, 1.6, s.z, e.x, 1.6, e.z, { color: hue(), dur: 0.4, width: 0.2, intensity: 0.75 });
          if (i === 0) { b.sound('zap'); b.shake(0.55, 0.35); G.fx?.lightFlash?.(c.x, 2, c.z, hue(), 16, 16, 0.3); }
        },
      });
    });
    b.after(T(b, starDelay) + 0.35, () => { for (const s of made) if (s && !s.dead) { s.dead = true; G.fx?.burst('ice_shatter', s.x, 1.2, s.z, { count: 12 }); } b.sound('shatter'); });
  });
}

/** Sog: das Maul steht offen am Boden und zieht alles hinein. Am Ende schnappt es zu und der Kopf steckt fest. */
function maw(b) {
  const p = G.player, B = b.body, w = B.want, h = B.hole;
  if (!p) return;
  const wind = 0.9, dur = 2.6, end = wind + dur, m = V3(), jaw = { x: 0, z: 0 };
  let loop = null, fx = 0;
  const place = () => { jaw.x = h.x + Math.sin(b.rot) * 6.2; jaw.z = h.z + Math.cos(b.rot) * 6.2; };
  place();
  let tele = null;
  const stop = () => { loop?.stop?.(0.4); loop = null; };
  b.act(null, {
    dur: end + 1.9, recover: 0.5,
    update: (dt, t) => {
      if (t < T(b, end)) {
        if (t < T(b, end - 0.75)) { b.turnTo(b.angleTo(p.pos.x, p.pos.z), dt, 1.1); place(); }
        w.f = 4.2; w.s = 0; w.h = 2.5; w.jaw = t < T(b, wind) ? 0.4 : 1.2; B.stiff = 5; B.sway = 0.3; B.look.set(h.x + Math.sin(b.rot) * 16, 1.6, h.z + Math.cos(b.rot) * 16);
        if (t > T(b, wind)) {
          const l = Math.hypot(p.pos.x - jaw.x, p.pos.z - jaw.z);
          if (!p.rolling && l > 0.6) pull(b, p, jaw, 3.1 + 1.3 * clamp((t - T(b, wind)) / T(b, dur), 0, 1), dt);
          fx -= dt;
          if (fx <= 0) {
            fx = 0.045; B.mouth(m, 2);
            const a = b.rot + rnd(-1.1, 1.1), r = rnd(6, 15);
            G.fx?.trail(Math.random() < 0.35 ? 'ember' : 'dust', h.x + Math.sin(a) * r, rnd(0.2, 2.5), h.z + Math.cos(a) * r, m.x, Math.max(0.8, m.y), m.z, { spacing: 1.5 });
          }
        }
      } else if (t < T(b, end + 1.4)) { w.f = 4.0; w.h = 2.5; w.jaw = 0.05; B.stiff = 12; B.shiver = 0.1; B.look.set(jaw.x, -2, jaw.z); } else B.shiver = 0;
    },
    events: [
      [0, () => b.sound('inhale')], [wind, () => { loop = b.sound('maw_loop'); }],
      [end - 0.75, () => { tele = b.tele({ shape: 'circle', x: jaw.x, z: jaw.z, r: 3.4, delay: T(b, 0.75), hit: b.hit(2.2, 'physical', { knockback: 5, heavy: true }) }); }],
      [end, () => { stop(); b.sound('bite'); b.shake(1, 0.5); b._eruptFx(jaw.x, jaw.z, 0.9); b.openWeak(T(b, 1.4), jaw.x, jaw.z); }],
    ],
    onEnd: () => { B.shiver = 0; stop(); },
  });
  b.action.onCancel = () => { B.shiver = 0; stop(); tele?.cancel?.(); };
  b.tele({ shape: 'cone', x: h.x, z: h.z, r: 17, dir: b.angleTo(p.pos.x, p.pos.z), angle: 1.9, delay: T(b, wind), hit: null, faint: true });
}
function pull(b, p, to, speed, dt) {
  const dx = to.x - p.pos.x, dz = to.z - p.pos.z, l = Math.hypot(dx, dz);
  if (l > 18) return;
  const s = Math.min(l, speed * dt), o = b._ps || (b._ps = { x: 0, z: 0, blocked: false });
  if (G.nav?.slide) { G.nav.slide(p.pos.x, p.pos.z, dx / l * s, dz / l * s, p.radius || 0.45, o); p.pos.x = o.x; p.pos.z = o.z; } else { p.pos.x += dx / l * s; p.pos.z += dz / l * s; }
  p._syncVisual?.();
}

// ================================================================================================================
export const ORMRATH = {
  id: 'ormrath', rig: 'ormrath', Actor: OrmrathActor, sound: 'ormrath',
  hpMul: 1.75, dmgMul: 3.7, armorMul: 0.8, resist: { lightning: 0.25, physical: 0.05, frost: -0.1 },
  phases: [0.66, 0.33], mobile: false, zoom: 37, radius: 2.4, height: 9, introSide: 5, introLift: -4.4, introLook: 0.66, introFov: 50, introSound: 'rumble',
  attacks: () => [
    { id: 'bite', w: 3.2, max: 13.5, cd: 4.5, fn: (b) => bite(b, b.phase >= 3 ? 2 : 0) },
    { id: 'tail', w: 2.6, cd: 7, fn: (b) => tailSlam(b, b.phase) },
    { id: 'breath', w: 2.2, min: 4.5, max: 17, cd: 11, fn: breath },
    { id: 'thorns', w: 3.4, max: 5.2, cd: 6, fn: thorns },
    { id: 'breach', w: 1.9, cd: 15, fn: breach },
    { id: 'breachFar', w: 6, min: 15, cd: 6, fn: breach },
    { id: 'coil', w: 2.6, cd: 19, phases: [2, 3], fn: coil },
    { id: 'seed', w: 2.4, cd: 14, phases: [2, 3], fn: seed },
    { id: 'maw', w: 2.6, max: 15, cd: 16, phases: [3], fn: maw },
  ],
  onStart(b) { b.geyserT = 5; b.attackNow = null; },
  onUpdate(b, dt) {
    if (b.phase < 3 || b.hidden) return;
    b.geyserT -= dt;
    if (b.geyserT <= 0) {
      b.geyserT = 5.5;
      rain(b, { n: 4, r: 1.9, delay: 1.5, stagger: 0.16, mult: 0.75, element: 'fire', maxR: 8, burst: 'fire', decal: 'burn', debris: true, light: 0xff7a2a, column: 0xff7a2a, sound: 'boss_ormrath_geyser' });
    }
  },
  onPhase(b, n) {
    if (n === 2) {
      b.overTo = 0.22; b.body.U.uGlowK.value = 1;
      b.cds.set('coil', 0);
      b.summon('burrower', 3, { r: 9, cap: 5 });
    } else if (n === 3) {
      b.overTo = 1; b.speedK = 1.2; b.body.U.uGlowK.value = 1.25;
      b.cds.set('maw', b.fightT + 4);
      G.fx?.screenFlash?.('#ff7a2a', 0.22, 0.5);
      b._eruptFx(b.pos.x, b.pos.z, 1.6);
    }
  },
  onReset(b) { b.recover(); },
};
