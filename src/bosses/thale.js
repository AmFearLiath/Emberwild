// Magister Corvin Thale, der Fadenzieher: Boss des Klangturms (world/areas/belltower.js), Kennung im Spielstand weiterhin
// 'bellWarden'. Er legte einst die Hände in das Geflecht, um die Stimme darunter zu hören; das Siegel schloss sich um seine
// Handgelenke. Die Hände spielen seither weiter, was von ihm blieb, hängt an ihren Fäden. Leib: thaleBody.js, ohne Clips.
//
//   P1 100–66 %  zwei Hände: Handschlag, Fegen, Fingerschnippen (Fäden quer durch den Raum), Klatschen, Glockenzug, Wirbel
//   P2  66–33 %  vier Hände: dazu Griff, Webstuhl, Auftrennen (er löst sich auf und webt sich anderswo neu), mehr Puppen
//   P3    < 33 % die Maske bricht: schneller, rot, dazu das Dirigat und immer wieder Fäden unter dem Helden
//
// Schwachstellen: Nach großen Angriffen hängen die Fäden schlaff (er sinkt, +60 % Schaden). Liegt eine Hand am Boden, ist
// sie angreifbar; wer sie oft genug trifft, reißt die Fäden und wirft ihn ebenfalls nieder.
import * as THREE from 'three';
import { G } from '../core/G.js';
import { BossActor } from './core.js';
import { ThaleBody, GOLDEN, CRIMSON } from './thaleBody.js';
import { waveRing, impactFx, rnd, TAU } from './moves.js';
import { groundY } from '../world/ground.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const CLIPS = { Roar: 2.3, Intro: 6.6, Death: 4.4 };
const T = (b, t) => b.ts(t);
const _a = V3(), _b = V3();

/** Liegende Hand als eigenes Ziel: Treffer gehen auf ihn über, töten können sie ihn nicht. */
class HandTarget {
  constructor(b, h) {
    this.b = b; this.h = h; this.pos = V3(); this.vel = V3(); this.rot = 0; this.radius = 1.25; this.height = 1.3; this.mass = 80; this.open = false;
    this.kind = 'boss'; this.rank = 'boss'; this.faction = 'enemy'; this.hidePlate = true; this.plateScale = 1; this.status = null; this.shield = null; this.thale = b; this.noLoot = true;
  }
  get alive() { return this.open && this.b.alive; }
  get untargetable() { return !this.open || this.b.untargetable && !this.b.alive; }
  get invulnerable() { return this.b.invulnerable; }
  get maxHp() { return this.b.maxHp; }
  get hp() { return this.b.hp; }
  set hp(v) { const d = this.b.hp - Math.max(1, v); this.b.hp = Math.max(1, v); if (d > 0) this.b.handHurt(this.h, d); }
  get level() { return this.b.level; }
  get name() { return this.b.name; }
  get displayName() { return this.b.name; }
  get armor() { return this.b.armor; }
  get resist() { return this.b.resist; }
  get model() { return this.b.model; }
  applyKnockback() { /* liegt fest */ }
}

export class ThaleActor extends BossActor {
  async _load() {
    let body = null;
    try { body = await ThaleBody.load(); } catch (e) { console.error('[thale] Modell fehlt', e); }
    if (this.state === 'removed' || !body) { body?.dispose(); return; }
    this.body = body; this.group.add(body.group); G.scene.add(this.group);
    this.flashMats = body.mats.map((m) => ({ m, base: new THREE.Color(0), baseI: 1 }));
    this.ex = { impact_Roar: 1.0, impact_Intro: 4.4, impact_Death: 1.9 };
    this.script = null; this.busy = false; this.weakT = 0; this.spin = 0; this.tasks = new Set(); this.lines = []; this.dolls = []; this.tied = []; this.spokes = null; this.ravel = null; this.handPain = 0; this.nextHand = 0;
    this.targets = body.hands.map((h) => new HandTarget(this, h));
    this._preHit = (target, hit, mod) => { if (this.weakT > 0 && (target === this || target.thale === this)) mod.mul *= 1.6; };
    G.combat?.preHitHooks?.push(this._preHit);
    if (G.lights) this.light = G.lights.add({ x: this.pos.x, y: 5, z: this.pos.z, color: GOLDEN, intensity: 0, distance: 17, priority: 5, flicker: 0.1 });
    body.extra = (th, c) => this._drawThreads(th, c);
    body.onClack = (p) => { this.sound('mask'); G.fx?.burst('dust', p.x, 0.2, p.z, { count: 8 }); G.fx?.debris('stone', p.x, 0.3, p.z, { count: 4, strength: 3 }); };
    if (G.player) this.rot = this.angleTo(G.player.pos.x, G.player.pos.z);
    body.place(this.pos.x, this.pos.z, this.rot);
    this.state = 'ready';
  }

  has(c) { return c in CLIPS; }
  clipDur(c) { return CLIPS[c] || 0; }
  loopClip() { /* Ruhehaltung stellt sich von selbst ein */ }
  play(name, o = {}) {
    if (!CLIPS[name]) return 0;
    const sp = o.speed ?? 1, B = this.body; this.script = { name, t: 0, sp };
    if (name === 'Intro') { B.lift = B.liftTo = -0.55; B.droop = B.droopTo = 0.6; B.spread = B.spreadTo = -0.35; B.place(this.pos.x, this.pos.z, this.rot, true); for (const h of B.hands) { h.busy = true; h.play = 0; h.aim(this.pos.x, 15, this.pos.z, 0, -1, 0.2, 0, 0, 1); h.snap(); } }
    return CLIPS[name] / sp;
  }

  // ------------------------------------------------ je Bild
  update(dt, rdt) {
    super.update(dt, rdt);
    const B = this.body; if (!B || this.state === 'removed') return;
    this.group.position.set(0, (this.state === 'dead' ? this.pos.y || 0 : 0) + groundY(this.pos.x, this.pos.z), 0); this.group.rotation.y = 0;
    if (!(dt > 0) || this.state === 'ready') return;
    B.pos.x = this.pos.x; B.pos.z = this.pos.z; B.yaw = this.rot + this.spin;
    const p = G.player;
    if (this.script) this._runScript(dt); else if (p && !B.headFree) B.look.set(p.pos.x, 4.2, p.pos.z);
    for (const k of this.tasks) this._runTask(k, dt);
    if (this.weakT > 0) this.weakT -= dt;
    for (let i = this.lines.length - 1; i >= 0; i--) { const l = this.lines[i]; l.t += dt; if (l.t > l.delay + 0.5) this.lines.splice(i, 1); }
    if (this.dolls.length) this._updateDolls(dt);
    for (let i = this.tied.length - 1; i >= 0; i--) if (!this.tied[i].alive) { const m = this.tied[i]; this.tied.splice(i, 1); this.sound('snap', { x: m.pos.x, z: m.pos.z, vol: 0.4 }); }
    B.update(dt);
    for (const t of this.targets) if (t.open) t.pos.set(t.h.center.x, 0, t.h.center.z);
    if (this.light) { const s = this.light.src || this.light; s.x = this.pos.x + Math.sin(this.rot) * 3.2; s.z = this.pos.z + Math.cos(this.rot) * 3.2; s.y = 2.2; s.color?.set?.(this.phase >= 3 ? 0xff4a52 : 0xffb766); s.intensity = this.state === 'dead' ? 0 : (this.state === 'intro' ? 3 : 14) * (1 - B.U.uFray.value) * (1 - B.droop * 0.6); }
  }

  _runScript(dt) {
    const s = this.script, B = this.body, H = B.hands, p = G.player; s.t += dt * s.sp; const t = s.t, x = this.pos.x, z = this.pos.z, S = Math.sin(this.rot), C = Math.cos(this.rot);
    const pose = (h, f, sd, y, fx, fy, fz, name) => { const q = B.at(f, h.side * sd, y, _a); h.aim(q.x, q.y, q.z, S * fz + C * h.side * fx, fy, C * fz - S * h.side * fx, S * 0.5, -0.35, C * 0.5).pose(name, 9); h.play = 0.4; };
    const free = () => { for (const h of H) if (!h.task) h.busy = false; };
    if (s.name === 'Roar') {
      if (p) B.look.set(p.pos.x, 3, p.pos.z);
      if (t < 0.9) { B.droopTo = 0.55; B.shiver = 0.05; B.spreadTo = -0.2; for (const h of H) if (h.on) { h.busy = true; h.stiff = 6; pose(h, 1.7, 0.9 + (h.i > 1 ? 0.8 : 0), 4 + (h.i > 1 ? 1 : 0), 0, 0.6, 1, 'klaue'); } } else {
        B.droopTo = 0; B.spreadTo = 1; B.leanTo = -0.32; B.shiver = t < 1.7 ? 0.07 : 0; B.robe.flare = t < 1.5 ? 0.7 : 0; B.look.set(x + S * 9, 9, z + C * 9);
        for (const h of H) if (h.on) { h.busy = true; h.stiff = 9; pose(h, 0.9, h.i > 1 ? 3.3 : 4.4, h.i > 1 ? 7.2 : 5, 0.8, 0.7, 0.3, 'offen'); h.shake = t < 1.7 ? 0.05 : 0; }
      }
      if (t >= CLIPS.Roar) { this.script = null; B.leanTo = 0; B.spreadTo = this.phase >= 3 ? 0.75 : 0.3; B.shiver = 0; B.robe.flare = 0; free(); }
    } else if (s.name === 'Intro') {
      // ein Haufen Stoff; zwei Hände senken sich herab, fassen die Fäden und heben ihn auf
      B.look.set(x + S * 4, t < 4.0 ? -2 : 3, z + C * 4); if (t > 4.1 && p) B.look.set(p.pos.x, 2, p.pos.z);
      if (!s.a) { s.a = true; this.pullBell(0.5); this.sound('toll'); }
      const up = smooth((t - 2.4) / 1.9), y = t < 2.4 ? 15 - 12.6 * smooth((t - 0.3) / 1.7) : 2.4 + 4.6 * up;
      for (const h of H) { if (!h.on) continue; h.stiff = 8; const d = 1.5 + 2.4 * smooth((t - 3.2) / 1.3) - 0.5 * smooth((t - 1.9) / 0.5) * (1 - up); const q = B.at(0.5, h.side * d, y, _a); h.aim(q.x, q.y, q.z, -C * h.side * 0.3, -1 + up * 0.75, S * h.side * 0.3 + 0.01, S * 0.8 * (1 - up), -0.3 - up, C * 0.8 * (1 - up)).pose(t < 1.9 ? 'offen' : t < 3.9 ? 'greifen' : 'ruhe', 8); h.play = t > 3.9 ? 1 : 0; }
      if (t > 1.9 && !s.b) { s.b = true; this.sound('thread'); }
      if (t > 2.4) { B.liftTo = 1.05; B.droopTo = t < 3.7 ? 0.55 : 0; B.shiver = t < 3.6 ? 0.035 : 0; } if (t > 2.4 && !s.c) { s.c = true; this.sound('rise'); G.fx?.burst('dust', x, 0.3, z, { count: 26 }); }
      if (t > 4.3) { B.spreadTo = 0.9; B.tiltTo = 0.28; if (!s.d) { s.d = true; this.say('intro'); } }
      if (t > 5.6) { B.spreadTo = 0.3; B.tiltTo = 0; B.liftTo = 1; }
      if (t >= CLIPS.Intro) { this.script = null; free(); }
    } else if (s.name === 'Death') {
      const F = B.U.uGlowK; if (t < 1.35) {
        B.look.set(x + S * 3, 12, z + C * 3); B.shiver = 0.12; B.droopTo = 0.1; B.liftTo = 1.1; for (const h of H) if (h.on) { h.busy = true; h.limp = 0; pose(h, 1, h.i > 1 ? 3 : 3.8, 5.5, 0.5, 1, 0.2, 'klaue'); h.shake = 0.16; }
        F.value = 1 + Math.random() * 0.9; s.n = (s.n ?? 0.1) - dt; if (s.n <= 0) { s.n = 0.2; this.sound('snap'); const q = H[Math.floor(Math.random() * 4)].pos; G.fx?.burst('sparks', q.x, q.y + 1, q.z, { count: 9 }); }
      } else if (!s.fell) { s.fell = true; B.shiver = 0; B.collapse(); this.sound('collapse'); G.fx?.lightFlash?.(x, 3, z, 0xffd9a0, 40, 16, 0.5); }
      if (t > 2.0 && !s.dust) { s.dust = true; this.shake(0.5, 0.5); G.fx?.shockwave?.(x, z, { radius: 7, color: 0xffd9a0 }); G.fx?.burst('dust', x, 0.4, z, { count: 34 }); }
    }
  }

  // ------------------------------------------------ Hände
  /** Läuft neben dem Angriff her: fn(t, dt, h) bewegt die Hand, ev = [[Sekunde, fn]]. */
  task(h, dur, fn, ev = [], end = null) {
    if (h.task) this.endTask(h.task);
    h.busy = true; h.limp = 0; h.play = 0; h.shake = 0; const k = { h, t: 0, dur, fn, end, ev: ev.map(([t, f]) => ({ t, f })) }; h.task = k; this.tasks.add(k); return k;
  }
  _runTask(k, dt) {
    k.t += dt; try { for (const e of k.ev) if (!e.done && k.t >= e.t) { e.done = true; e.f(k.h); } if (this.tasks.has(k)) k.fn?.(k.t, dt, k.h); } catch (e) { console.error('[thale] Hand', e); k.t = 1e9; } if (k.t >= k.dur) this.endTask(k);
  }
  endTask(k) { if (!this.tasks.delete(k)) return; const h = k.h; h.task = null; h.busy = false; h.limp = 0; h.shake = 0; this.openHand(h, false); k.end?.(); }
  releaseHands() { for (const k of [...this.tasks]) this.endTask(k); }
  freeHands() { return this.body ? this.body.hands.filter((h) => h.on && !h.task && h.show > 0.8) : []; }
  /** Nächste freie Hand, auf Wunsch auf einer Seite. */
  pick(side = 0) { const f = this.freeHands(), c = side ? f.filter((h) => h.side === side) : f, l = c.length ? c : f; return l.length ? l[this.nextHand++ % l.length] : null; }
  openHand(h, on) { const t = this.targets[h.i]; if (t.open === on) return; t.open = on; if (on) { t.pos.set(h.center.x, 0, h.center.z); G.spatial?.add(t); } else G.spatial?.remove(t); }
  handHurt(h, d) {
    this.onDamaged({ amount: d }); this.handPain += d; h.shake = 0.12; this.after(0.12, () => { h.shake = 0; });
    if (this.handPain < this.maxHp * 0.055 || this.weakT > 0 || this.state !== 'fight' || this.hidden || this.busy || this.pendingPhase) return;
    this.handPain = 0; this.sound('snap'); this.sound('snap'); const q = h.center; G.fx?.burst('sparks', q.x, 1.4, q.z, { count: 26 }); G.fx?.lightFlash?.(q.x, 2, q.z, GOLDEN, 34, 12, 0.35); this.hint('cut');
    this.cancelAction(); this.slack(3.4);
  }

  // ------------------------------------------------ Schwachstelle
  slack(dur) {
    const B = this.body; if (this.state !== 'fight') return; this.releaseHands(); this.weakT = dur; B.droopTo = 1; B.liftTo = 0.8; B.spreadTo = -0.35; B.tiltTo = 0.3;
    for (const h of B.hands) if (h.on) this.task(h, dur, () => { h.strings = 0.15; }, [[0, () => { h.limp = 1; h.vel.set(0, 0, 0); h.wq.setFromEuler(new THREE.Euler(0.08, this.rot + rnd(-0.5, 0.5), 0)); }], [0.7, () => this.openHand(h, true)]], () => { h.strings = 1; });
    this.sound('slack'); G.fx?.ring(this.pos.x, this.pos.z, 0xffd27a, 4.6, 0.7, { thickness: 0.16, intensity: 1.3 }); this.hint('slack');
    const end = () => { this.weakT = 0; B.droopTo = 0; B.liftTo = 1; B.tiltTo = 0; B.spreadTo = this.phase >= 3 ? 0.75 : 0.3; this.releaseHands(); };
    this.act(null, { dur: dur * this.speedK, recover: 0.4, onEnd: end }); this.action.onCancel = end;
  }
  _checkPhase() { if (!this.busy && this.weakT <= 0) super._checkPhase(); }
  _startTransition() { this.releaseHands(); this.lines.length = 0; this.spokes = null; super._startTransition(); }

  // ------------------------------------------------ Bewegung: er schwebt, hält Abstand und bleibt im Bild
  _think(dt) { super._think(dt); if (!this.action && !this._evading && this.state === 'fight') this.drift(dt); }
  drift(dt, k = 1) {
    const p = G.player; if (!p || !p.alive) return; const a = -Math.PI * 0.75 + Math.sin(this.fightT * 0.27) * 1.25, q = this.clampArena(p.pos.x + Math.sin(a) * 6.2, p.pos.z + Math.cos(a) * 6.2, 2.4), d = Math.hypot(q.x - this.pos.x, q.z - this.pos.z), m = this.status?.moveMul ?? 1;
    this.turnTo(this.angleTo(p.pos.x, p.pos.z), dt, 2.6); if (d > 0.5) this.moveToward(q.x, q.z, Math.min(1, d * 0.5) * (this.phase >= 3 ? 2.7 : 2.1) * k * m, dt);
  }
  /** Kopf und Nadelkranz sollen unter der Lebensleiste bleiben: die Kamera lehnt sich weiter zu ihm. */
  _frame(up, share, max) { super._frame(this.state === 'dead' ? up : 1.15, this.state === 'dead' ? share : 0.58, this.state === 'dead' ? max : 11); }
  glide(x, z, dt, v = 7) { const d = Math.hypot(x - this.pos.x, z - this.pos.z); if (d > 0.05) this.moveToward(x, z, Math.min(v, d * 4), dt); }
  vanish() { this.hidden = true; this.untargetable = true; this.busy = true; G.spatial?.remove(this); if (G.ui && G.ui.hover === this) G.ui.hover = null; }
  show() { this.hidden = false; this.untargetable = false; this.busy = false; if (this.alive) G.spatial?.add(this); }

  // ------------------------------------------------ Fäden als Waffe
  /** Faden quer durch den Raum durch (px, pz) in Richtung a: hängt durch, zittert, spannt sich. */
  strand(px, pz, a, delay, o = {}) {
    const A = this.arena, R = A.r + 0.9, dx = Math.sin(a), dz = Math.cos(a), ox = px - A.x, oz = pz - A.z, m = ox * dx + oz * dz, c = ox * ox + oz * oz - R * R, D = m * m - c; if (D <= 1) return;
    const r = Math.sqrt(D), x0 = px + dx * (-m - r), z0 = pz + dz * (-m - r), x1 = px + dx * (-m + r), z1 = pz + dz * (-m + r); const l = { a: V3(x0, 1.1, z0), b: V3(x1, 1.1, z1), t: 0, delay, ph: Math.random() * 9 }; this.lines.push(l);
    this.tele({ shape: 'line', x: x0, z: z0, dir: { x: dx, z: dz }, length: 2 * r, width: o.width ?? 1.15, delay, sound: o.sound ? undefined : false, hit: this.hit(o.mult ?? 0.8, 'lightning', { knockback: 1 }), onResolve: () => { l.t = Math.max(l.t, delay); o.onSnap?.(); G.fx?.burst('sparks', (x0 + x1) / 2, 1, (z0 + z1) / 2, { count: 6 }); } });
  }
  _drawThreads(th, c) {
    const B = this.body;
    for (const l of this.lines) { const k = l.t / l.delay; if (k < 1) th.line(l.a, l.b, { c, w: 0.02, a: 0.25 + 0.65 * k, sag: 0.95 * (1 - k * k), wob: 0.05 + 0.1 * k, ph: l.ph }); else { const f = 1 - (l.t - l.delay) / 0.5; th.line(l.a, l.b, { c, w: 0.075 * f + 0.01, a: 1.5 * f, wob: 0.28 * f, ph: l.ph }); } }
    if (this.spokes) for (const s of this.spokes.list) for (const y of [0.3, 1.15]) th.line(_a.set(this.pos.x + s.x * 0.9, y, this.pos.z + s.z * 0.9), _b.set(s.ex, y, s.ez), { c, w: this.spokes.live ? 0.06 : 0.015, a: this.spokes.live ? 1.25 : 0.5, wob: this.spokes.live ? 0.05 : 0.2, ph: y * 3 + s.x });
    for (const d of this.dolls) for (const [x, y] of [[0, 0], [0.4, 0.2], [-0.4, 0.2]]) th.up(_a.set(d.x + Math.cos(d.r) * x, d.y + y, d.z - Math.sin(d.r) * x), { c, w: 0.013, a: 0.6 });
    for (const m of this.tied) for (const x of [0, 0.35, -0.35]) th.up(_a.set(m.pos.x + Math.cos(m.rot || 0) * x, (m.height || 1.8) * (x ? 0.75 : 1), m.pos.z - Math.sin(m.rot || 0) * x), { c, w: 0.013, a: 0.5, wob: 0.06, ph: x * 9 });
    if (this.ravel) { const r = this.ravel, k = r.k, f = Math.sin(Math.PI * clamp(k, 0, 1)); for (let i = 0; i < 26; i++) { const u = i / 26 * TAU, q = 0.35 + 0.9 * ((i * 0.618) % 1), y = 1 + (i % 7) * 0.8, u0 = smooth(k * 1.5 - 0.5), u1 = smooth(k * 1.5); _a.set(r.x0 + Math.sin(u) * q, y, r.z0 + Math.cos(u) * q); _b.set(r.x1 + Math.sin(u) * q, y, r.z1 + Math.cos(u) * q); const A = _a.clone().lerp(_b, u0), E = _a.clone().lerp(_b, u1); A.y += Math.sin(u0 * Math.PI) * (1 + i % 5); E.y += Math.sin(u1 * Math.PI) * (1 + i % 5); th.line(A, E, { c, w: 0.022, a: 0.6 * f, wob: 0.18, ph: i * 1.7 }); } }
    if (this.pullT > 0) { const bl = this.arena.bell; if (bl) th.line(_a.set(bl.x, 7.6, bl.z), this.pullH.center, { c, w: 0.045, a: 1 }); }
    void B;
  }
  pullBell(k = 1) { this.arena.hooks?.pullBell?.(k); }

  // ------------------------------------------------ Puppen an Fäden
  dropDolls(n, cap = 5) {
    let alive = this.dolls.length; for (const m of this.summons) if (m.alive) alive++; n = Math.min(n, cap - alive); const p = G.player, B = this.body;
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, q = this.clampArena((p ? p.pos.x : 0) + Math.sin(a) * rnd(4, 8), (p ? p.pos.z : 0) + Math.cos(a) * rnd(4, 8), 1.5), m = new THREE.Mesh(B.geo.doll, B.mat); m.castShadow = true; m.scale.setScalar(1.12); m.frustumCulled = false; B.group.add(m); this.dolls.push({ m, x: q.x, z: q.z, y: 15, r: Math.random() * TAU, t: -i * 0.28 }); }
    return n;
  }
  _updateDolls(dt) {
    for (let i = this.dolls.length - 1; i >= 0; i--) { const d = this.dolls[i]; d.t += dt; const k = clamp(d.t / 1.5, 0, 1); d.y = 15 - 13.2 * (1 - (1 - k) ** 3) + Math.sin(d.t * 7) * 0.06; d.m.position.set(d.x + Math.sin(d.t * 2.3) * 0.12, d.y, d.z); d.m.rotation.set(Math.sin(d.t * 3) * 0.08, d.r + Math.sin(d.t * 1.7) * 0.3, Math.sin(d.t * 2.1) * 0.1); if (k < 1) continue;
      B_remove(d.m); this.dolls.splice(i, 1); if (this.state === 'dead' || !G.monsters) continue; const m = G.monsters.spawn('ghoul', d.x, d.z, { level: Math.max(1, this.level - 1), aggro: true, emerge: false, rot: d.r }); G.fx?.burst('dust', d.x, 0.2, d.z, { count: 10 }); this.sound('doll', { x: d.x, z: d.z }); if (m) { m._bossSummon = this.id; this.summons.add(m); this.tied.push(m); } }
  }
  clearFx() { this.releaseHands(); this.lines.length = 0; this.spokes = null; this.ravel = null; this.pullT = 0; for (const d of this.dolls) B_remove(d.m); this.dolls.length = 0; }

  // ------------------------------------------------ Stimme und Hinweise
  say(k) { const s = G.t?.(`boss.thale.${k}`); if (s && s !== `boss.thale.${k}`) G.ui?.toast?.(s, 4); }
  hint(k) { const h = this._hints || (this._hints = new Set()); if (h.has(k)) return; h.add(k); this.say(k); }

  recover() { const B = this.body; this.clearFx(); this.script = null; this.weakT = 0; this.spin = 0; this.handPain = 0; if (B) { B.U.uFray.value = 0; B.droopTo = 0; B.liftTo = 1; B.leanTo = 0; B.tiltTo = 0; B.shiver = 0; B.robe.flare = 0; for (const h of B.hands) h.busy = false; } if (this.hidden || this.busy) this.show(); }
  onKilled() { if (this.state === 'dead') return; const B = this.body; this.clearFx(); this.weakT = 0; this.spin = 0; this.hidden = false; this.tied.length = 0; if (B) { B.U.uFray.value = 0; B.robe.flare = 0; B.leanTo = 0; B.tiltTo = 0; } super.onKilled(); this.say('death'); }
  dispose() {
    if (this.state === 'removed') return; const H = G.combat?.preHitHooks, i = H ? H.indexOf(this._preHit) : -1; if (i >= 0) H.splice(i, 1);
    if (this.body) this.clearFx(); for (const t of this.targets || []) { t.open = false; G.spatial?.remove(t); } const body = this.body; this.body = null; if (body) { body.group.parent?.remove(body.group); body.dispose(); } super.dispose();
  }
}
const B_remove = (m) => m.parent?.remove(m);

// ================================================================================================================ Angriffe
const heroDir = (b) => { const p = G.player, a = b.angleTo(p.pos.x, p.pos.z); return { a, x: Math.sin(a), z: Math.cos(a) }; };

/** Eine Hand schwebt über dem Helden, hält inne und schlägt zu. stay: so lange bleibt sie liegen und ist angreifbar. */
function slamHand(b, h, hover, lock, stay, o = {}) {
  const p = G.player, d = heroDir(b), q = { x: p.pos.x, z: p.pos.z }, r = o.r ?? 2.35, back = 0.95 * h.scale, hit = hover + lock;
  b.task(h, hit + stay, (t, dt) => {
    if (t < hover) { const e = 1 - Math.exp(-dt * 9); q.x += (p.pos.x - q.x) * e; q.z += (p.pos.z - q.z) * e; }
    const down = t > hit - 0.13; h.stiff = down ? 36 : 10; h.turn = down ? 30 : 9; h.shake = !down && t > hover ? 0.03 : h.shake > 0.1 ? h.shake : 0;
    h.aim(q.x - d.x * back, down ? 0.36 : t > hover ? 5 : 4.2, q.z - d.z * back, d.x, down ? 0 : 0.35, d.z, 0, -1, 0).pose(down ? 'flach' : 'klaue', down ? 40 : 10);
  }, [
    [hover, () => { const c = b.clampArena(q.x, q.z, 0.6); q.x = c.x; q.z = c.z; b.tele({ shape: 'circle', x: q.x, z: q.z, r, delay: lock, hit: b.hit(o.mult ?? 1.2, 'physical', { knockback: 3, heavy: true }) }); }],
    [hit - 0.22, () => b.sound('whoosh', { x: q.x, z: q.z })],
    [hit, () => { b.sound('slam', { x: q.x, z: q.z }); b.shake(0.55, 0.3); impactFx(q.x, q.z, r, { color: b.body.glow.getHex() }); if (o.ring) waveRing(b, q.x, q.z, { speed: 8, max: 9, width: 0.8, start: 2, color: b.body.glow.getHex(), mult: 0.4, element: 'lightning' }); if (stay > 0.8) { b.openHand(h, true); b.hint('hand'); } }],
  ]);
}
function handSlam(b) {
  const n = [2, 3, 5][b.phase - 1], per = T(b, b.phase >= 3 ? 0.72 : 0.9), hover = T(b, 0.6), lock = T(b, 0.72), stay = 1.9, ev = [];
  for (let k = 0; k < n; k++) ev.push([k * per * b.speedK, () => { const h = b.pick(k % 2 ? 1 : -1); if (h) slamHand(b, h, hover, lock, k === n - 1 ? stay : 0.28, { ring: k === n - 1 && b.phase >= 2 }); }]);
  b.act(null, { dur: ((n - 1) * per + hover + lock + stay * 0.75) * b.speedK, recover: 0.5, events: ev, update: (dt) => b.drift(dt, 0.6) });
}

/** Fegen: die flache Hand wischt einmal quer vor ihm vorbei, ab Phase 2 die Gegenhand gleich zurück. */
function sweep(b) {
  const yaw = heroDir(b).a, s0 = Math.random() < 0.5 ? 1 : -1, n = b.phase >= 2 ? 2 : 1, wind = 1.0, go = 0.36, gap = 0.8, B = b.body, R = 5.2, A = 1.35, ev = [];
  for (let k = 0; k < n; k++) {
    const s = k ? -s0 : s0, t0 = k * gap;
    ev.push([t0, () => {
      const h = b.pick(s); if (!h) return; const w = T(b, wind), g = T(b, go);
      b.task(h, w + g + 0.35, (t) => { const u = clamp((t - w) / g, 0, 1), a = yaw + s * A * (1 - 2 * smooth(u)) + s * 0.3 * Math.min(1, t / w) * (u > 0 ? 0 : 1), X = Math.sin(a), Z = Math.cos(a), l = R - 1.2; h.stiff = u > 0 ? 40 : 8; h.turn = u > 0 ? 30 : 9; h.aim(b.pos.x + X * l, 1.15, b.pos.z + Z * l, X, -0.08, Z, -s * Z, 0, s * X).pose('flach', 14); h.shake = u > 0 || t < w * 0.6 ? 0 : 0.04; if (u > 0 && u < 1) { const c = h.center; G.fx?.burst('dust', c.x, 0.2, c.z, { count: 3 }); } });
      b.tele({ shape: 'cone', x: b.pos.x, z: b.pos.z, r: 8, dir: yaw, angle: A * 2, delay: w + g * 0.5, hit: b.hit(1.05, 'physical', { knockback: 5, heavy: true }) });
      b.after(w, () => { b.sound('sweep'); b.shake(0.35, 0.3); G.fx?.slash?.(b.pos.x, b.pos.z, yaw, { heavy: true, radius: 7.6, color: B.glow.getHex() }); });
    }]);
  }
  b.act(null, { dur: wind + go + (n - 1) * gap + 0.35, recover: 0.5, events: ev, update: (dt, t) => { if (t < T(b, 0.3)) b.turnTo(yaw, dt, 5); B.leanTo = -0.12; }, onEnd: () => { B.leanTo = 0; } });
  b.action.onCancel = () => { B.leanTo = 0; };
}

/** Fingerschnippen: je Schnipp spannen sich Fäden quer durch den Raum. */
function snap(b) {
  const h = b.pick(), p = G.player; if (!h) return; const n = b.phase, per = 1.15, d = 1.05, k = [3, 4, 5][b.phase - 1], ev = [], B = b.body; let last = -9;
  for (let w = 0; w < n; w++) ev.push([0.35 + w * per, () => {
    const a0 = Math.random() * Math.PI; for (let i = 0; i < k; i++) { const a = a0 + i / k * Math.PI + rnd(-0.2, 0.2), o = i ? rnd(2.1, 5) * (i % 2 ? 1 : -1) : 0; b.strand(p.pos.x + Math.cos(a) * o, p.pos.z - Math.sin(a) * o, a, T(b, d), { sound: i === 0, onSnap: i ? null : () => { last = h.task ? h.task.t : -9; b.sound('fingers'); b.sound('snap'); b.shake(0.3, 0.2); } }); }
  }]);
  const dur = 0.35 + (n - 1) * per + d + 0.4;
  b.task(h, T(b, dur), (t) => { const q = B.at(2.1, h.side * 1.7, 5.6, _a), x = Math.sin(b.rot), z = Math.cos(b.rot), j = t - last < 0.3; h.stiff = 9; h.aim(q.x, q.y + (j ? 0.35 : 0), q.z, x * 0.35, 1, z * 0.35, x - z * h.side * 0.4, 0, z + x * h.side * 0.4).pose(j ? 'geschnippt' : 'schnippen', j ? 60 : 9); });
  b.act(null, { dur, recover: 0.4, events: ev, update: (dt) => b.drift(dt, 0.8) });
}

/** Klatschen: zwei Hände schlagen den Helden zwischen sich zusammen, die Wucht läuft als Ring davon. */
function clap(b) {
  const p = G.player, R = b.pick(1), L = b.pick(-1); if (!R || !L || R === L) return; const q = { x: p.pos.x, z: p.pos.z }, w = T(b, 0.65), lock = T(b, 0.75), hit = w + lock, d = heroDir(b), stay = 1.2; let ax = d.z, az = -d.x;
  for (const h of [R, L]) b.task(h, hit + stay, (t, dt) => { if (h === R && t < w) { const e = 1 - Math.exp(-dt * 10); q.x += (p.pos.x - q.x) * e; q.z += (p.pos.z - q.z) * e; } const shut = t > hit - 0.12, o = shut ? 0.36 : t > w ? 5 : 4.3, s = h.side; h.stiff = shut ? 42 : 10; h.turn = 14; h.aim(q.x + ax * s * o - d.x * 0.3, 0.75, q.z + az * s * o - d.z * 0.3, d.x * 0.35, 1, d.z * 0.35, -ax * s, 0, -az * s).pose('flach', 12); if (shut && t > hit + 0.1) h.pose('schlaff', 6); });
  b.act(null, {
    dur: 0.65 + 0.75 + stay * b.speedK * 0.8, recover: 0.5, update: (dt) => b.drift(dt, 0.35), events: [[0.65, () => { b.tele({ shape: 'circle', x: q.x, z: q.z, r: 2.6, delay: lock, hit: b.hit(1.45, 'physical', { knockback: 2, heavy: true }) }); }], [1.4, () => {
      b.sound('clap'); b.shake(0.85, 0.45); impactFx(q.x, q.z, 2.6, { color: b.body.glow.getHex(), light: b.body.glow.getHex() }); waveRing(b, q.x, q.z, { speed: 8.5, width: 0.95, start: 1.6, color: b.body.glow.getHex(), mult: 0.55, element: 'lightning' }); if (b.phase >= 3) b.after(0.45, () => waveRing(b, q.x, q.z, { speed: 8.5, width: 0.95, start: 1.6, color: CRIMSON, mult: 0.55, element: 'lightning' })); b.openHand(R, true); b.openHand(L, true);
    }]],
  });
}

/** Glockenzug: eine Hand läutet. Jeder Schlag schickt einen Ring durch den Raum, der betäubt. */
function bellPull(b) {
  const h = b.pick(-1), bl = b.arena.bell || { x: b.pos.x, z: b.pos.z }; if (!h) return; const n = b.phase, first = 1.35, per = 1.3, ev = [[0, () => b.sound('thread')]];
  for (let k = 0; k < n; k++) ev.push([first + k * per, () => { b.sound('toll', { x: bl.x, z: bl.z }); b.shake(0.5, 0.5); b.pullBell(1); G.fx?.lightFlash?.(bl.x, 3, bl.z, b.body.glow.getHex(), 40, 15, 0.4); waveRing(b, bl.x, bl.z, { speed: 7.6, max: 27, width: 1.0, start: 2.6, color: b.body.glow.getHex(), mult: 0.5, element: 'lightning', stun: 1.1 }); b.hint('bell'); }]);
  const dur = first + (n - 1) * per + 0.7; b.pullH = h; b.pullT = 0;
  b.task(h, T(b, dur), (t) => { const u = t * b.speedK, k = u < first - 0.3 ? 0 : ((u - first + 0.3) % per) / per, y = u < first - 0.3 ? 4.6 : 4.6 - 2.5 * Math.sin(Math.min(1, k * 2.2) * Math.PI); b.pullT = u > 0.55 ? 1 : 0; h.stiff = u < 0.9 ? 7 : 16; h.aim(bl.x + 2.2, y, bl.z + 2.6, -0.5, 0.9, -0.5, -0.6, -0.3, -0.6).pose('faust', 9); }, [], () => { b.pullT = 0; });
  b.act(null, { dur, recover: 0.4, events: ev, update: (dt) => b.drift(dt, 0.8) });
}

/** Wirbel: wer ihm zu nahe ist, dem schlägt die Robe entgegen. */
function whirl(b) {
  const B = b.body, w = 0.95; b.sound('cloth');
  b.act(null, { dur: w + 0.75, recover: 0.5, update: (dt, t) => { const u = t * b.speedK; B.leanTo = u < w ? 0.25 : 0; B.robe.flare = u > w - 0.25 && u < w + 0.3 ? 1.5 : 0; if (u > w - 0.4) b.spin += dt * 15 * clamp((w + 0.75 - u) / 0.6, 0, 1); }, events: [[w, () => { b.sound('sweep'); b.shake(0.45, 0.3); impactFx(b.pos.x, b.pos.z, 4.3, { color: B.glow.getHex(), decal: false, debris: false }); }]], onEnd: () => { b.spin = 0; B.leanTo = 0; B.robe.flare = 0; b.body.yaw = b.rot; } });
  b.action.onCancel = () => { b.spin = 0; B.leanTo = 0; B.robe.flare = 0; };
  b.tele({ shape: 'circle', x: b.pos.x, z: b.pos.z, r: 4.3, delay: T(b, w), hit: b.hit(1.0, 'physical', { knockback: 6, heavy: true }) });
}

/** Marionetten: er lässt Hüllen an Fäden herab. */
function puppets(b) {
  const hs = b.freeHands().slice(0, 2), B = b.body; for (const h of hs) b.task(h, T(b, 1.5), (t) => { const q = B.at(1.8, h.side * 2.2, 5.8 - Math.min(1, t) * 1.6, _a); h.stiff = 7; h.play = 1.6; h.aim(q.x, q.y, q.z, Math.sin(b.rot), 0.1, Math.cos(b.rot), 0, -1, 0).pose('ruhe', 9); });
  b.act(null, { dur: 1.6, recover: 0.5, events: [[0.2, () => { b.sound('summon'); b.dropDolls([3, 4, 4][b.phase - 1]); b.hint('dolls'); }]], update: (dt) => b.drift(dt, 0.6) });
}

/** Griff: eine Klaue jagt den Helden, während er weiter angreift, und packt zu. */
function grab(b) {
  const h = b.pick(), p = G.player; if (!h) return; const chase = T(b, 2.5), lock = T(b, 0.5), q = { x: h.center.x, z: h.center.z }, d = heroDir(b), stay = 1.7; let missed = true, f = 0;
  b.sound('thread'); b.hint('grab');
  b.task(h, chase + lock + stay, (t, dt) => {
    if (t < chase) { const dx = p.pos.x - q.x, dz = p.pos.z - q.z, l = Math.hypot(dx, dz) || 1, v = Math.min(l * 6, 4.4 + t * 1.1) * dt; q.x += dx / l * v; q.z += dz / l * v; d.x += (dx / l - d.x) * Math.min(1, dt * 3); d.z += (dz / l - d.z) * Math.min(1, dt * 3); f -= dt; if (f <= 0) { f = 0.28; G.fx?.ring(q.x, q.z, b.body.glow.getHex(), 1.8, 0.35, { thickness: 0.1, intensity: 0.8 }); } }
    const l = Math.hypot(d.x, d.z) || 1, shut = t > chase + lock - 0.1; h.stiff = shut ? 34 : 13; h.turn = 14; h.aim(q.x - d.x / l * 0.9, shut ? 0.5 : t > chase ? 2.7 : 1.9, q.z - d.z / l * 0.9, d.x / l, shut ? -0.1 : 0.2, d.z / l, 0, -1, 0).pose(shut ? 'greifen' : 'klaue', shut ? 30 : 9);
  }, [
    [chase, () => { b.tele({ shape: 'circle', x: q.x, z: q.z, r: 1.8, delay: lock, hit: b.hit(1.0, 'physical', { heavy: true }), onResolve: (hits) => { if (hits.includes(p)) { missed = false; b.stunPlayer(1.1); } } }); }],
    [chase + lock, () => { b.sound('slam', { x: q.x, z: q.z }); b.shake(0.4, 0.3); G.fx?.burst('dust', q.x, 0.2, q.z, { count: 12 }); if (missed) b.openHand(h, true); }],
  ]);
  b.act(null, { dur: 0.9, recover: 0.2, update: (dt) => b.drift(dt, 0.7) });
}

/** Webstuhl: Scharen von Fäden schießen durch den Raum, Kette, Schuss und Schräge. Danach hängt er schlaff. */
function loom(b) {
  const A = b.arena, B = b.body, p = G.player, n = b.phase >= 3 ? 4 : 3, first = 0.9, per = 1.3, d = 1.25, gap = b.phase >= 3 ? 3.1 : 3.4, a0 = Math.random() * Math.PI, ev = [[0, () => { b.sound('thread'); b.hint('loom'); }]];
  for (let w = 0; w < n; w++) ev.push([first + w * per, () => {
    const a = a0 + [0, 0.5, 0.25, 0.75][w] * Math.PI, nx = Math.cos(a), nz = -Math.sin(a), at = (p.pos.x - A.x) * nx + (p.pos.z - A.z) * nz, o = ((at % gap) + gap) % gap + rnd(-0.5, 0.5);
    let first1 = true; for (let s = -Math.ceil((A.r + 2) / gap) * gap + o; s < A.r; s += gap) { if (Math.abs(s) > A.r - 0.5) continue; b.strand(A.x + nx * s, A.z + nz * s, a, T(b, d), { mult: 0.85, sound: first1, onSnap: first1 ? () => { b.sound('loom'); b.sound('snap'); b.shake(0.45, 0.25); } : null }); first1 = false; }
  }]);
  const dur = first + (n - 1) * per + d + 0.25; B.hands.filter((h) => h.on).forEach((h, i, l) => b.task(h, T(b, dur), (t) => { const a = -Math.PI * 0.75 + (l.length > 1 ? i / (l.length - 1) - 0.5 : 0) * 2.7 + Math.sin(t * 0.9) * 0.15, x = Math.sin(a), z = Math.cos(a); h.stiff = 6; h.play = 1.8; h.aim(A.x + x * 9, 5 + Math.sin(t * 3 + i) * 0.5, A.z + z * 9, -x * 0.4, 0.75, -z * 0.4, -x, -0.5, -z).pose('offen', 8); }));
  b.act(null, { dur, recover: 0, events: ev, update: (dt) => { b.glide(A.x, A.z, dt, 6); b.turnTo(b.angleTo(p.pos.x, p.pos.z), dt, 2); B.liftTo = 1.25; B.spreadTo = 1; }, onEnd: () => { B.liftTo = 1; b.slack(3.4); } });
  b.action.onCancel = () => { B.liftTo = 1; B.spreadTo = 0.3; };
}

/** Auftrennen: er zerfällt in Fäden und webt sich an anderer Stelle neu. */
function unravel(b) {
  const p = G.player, B = b.body, F = B.U.uFray, A = b.arena; let best = null, bs = -1e9;
  for (let i = 0; i < 18; i++) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * (A.r - 3), q = b.clampArena(A.x + Math.sin(a) * r, A.z + Math.cos(a) * r, 3), s = -Math.abs(Math.hypot(q.x - p.pos.x, q.z - p.pos.z) - 7) - (q.x + q.z) * 0.12 + Math.min(5, Math.hypot(q.x - b.pos.x, q.z - b.pos.z)) * 0.5 + Math.random(); if (s > bs) { bs = s; best = q; } }
  const out = 0.5, mid = 0.95, end = 1.5, r = b.ravel = { x0: b.pos.x, z0: b.pos.z, x1: best.x, z1: best.z, k: 0 }; b.releaseHands(); b.sound('unravel'); b.vanish();
  const done = () => { F.value = 0; b.ravel = null; b.show(); };
  b.act(null, { dur: end, recover: 0.15, update: (dt, t) => { const u = t * b.speedK; r.k = clamp(u / 1.25, 0, 1); F.value = u < mid ? smooth(u / out) * 1.2 : 1.2 * (1 - smooth((u - mid) / (end - mid))); }, events: [[mid - 0.05, () => { b.pos.x = best.x; b.pos.z = best.z; b.rot = b.angleTo(p.pos.x, p.pos.z); B.place(best.x, best.z, b.rot); }], [mid + 0.2, () => { b.sound('thread'); G.fx?.lightFlash?.(best.x, 3, best.z, B.glow.getHex(), 30, 12, 0.35); G.fx?.shockwave?.(best.x, best.z, { radius: 4.5, color: B.glow.getHex() }); }]], onEnd: done });
  b.action.onCancel = done; b.tele({ shape: 'circle', x: best.x, z: best.z, r: 3, delay: T(b, mid + 0.2), hit: b.hit(1.0, 'lightning', { knockback: 4 }) });
}

/** Dirigat: vier Fäden drehen sich um ihn durch den Raum, dazu Ringe. Zur Halbzeit wechselt die Richtung. */
function conduct(b) {
  const A = b.arena, B = b.body, p = G.player, warm = 1.2, dur = 7.2, N = 4, S = b.spokes = { live: false, list: [] }; let a = Math.random() * TAU, dir = Math.random() < 0.5 ? 1 : -1, v = 0, cd = 0, fx = 0; const t0 = T(b, warm), t1 = T(b, warm + dur), R = A.r + 0.8; b.hint('conduct');
  const set = () => { S.list.length = 0; for (let i = 0; i < N; i++) { const x = Math.sin(a + i / N * TAU), z = Math.cos(a + i / N * TAU), ox = b.pos.x - A.x, oz = b.pos.z - A.z, m = ox * x + oz * z, l = -m + Math.sqrt(Math.max(1, m * m - (ox * ox + oz * oz - R * R))); S.list.push({ x, z, l, ex: b.pos.x + x * l, ez: b.pos.z + z * l }); } }; set();
  const ev = [[0, () => b.sound('thread')], [warm, () => { S.live = true; b.sound('snap'); b.sound('conduct'); }]]; for (let i = 0; i < 3; i++) ev.push([warm + 1 + i * 2.2, () => { b.sound('chord'); waveRing(b, b.pos.x, b.pos.z, { speed: 5.6, width: 0.9, start: 2, color: CRIMSON, mult: 0.45, element: 'lightning' }); }]); ev.push([warm + dur * 0.5 - 0.35, () => { b.sound('fingers'); G.fx?.ring(b.pos.x, b.pos.z, 0xffffff, 6, 0.5, { thickness: 0.12, intensity: 1.4 }); }]);
  for (const h of B.hands) if (h.on) b.task(h, T(b, warm + dur), (t) => { const w = t * 2.6 + h.ph, q = B.at(1.2 + Math.sin(w) * 0.8, h.side * (h.i > 1 ? 3.4 : 2.6) + Math.cos(w) * 0.6, (h.i > 1 ? 6.2 : 4.6) + Math.sin(w * 2) * 0.9, _a); h.stiff = 9; h.aim(q.x, q.y, q.z, Math.sin(b.rot), 0.5 + Math.sin(w * 2) * 0.5, Math.cos(b.rot), 0, -1, 0.1).pose(h.i > 1 ? 'offen' : 'zeigen', 9); });
  b.act(null, {
    dur: warm + dur + 0.1, recover: 0, events: ev, onEnd: () => { b.spokes = null; b.slack(4.4); }, update: (dt, t) => {
      if (t < t0) b.glide(A.x, A.z, dt, 7); b.turnTo(b.angleTo(p.pos.x, p.pos.z), dt, 1.6); B.spreadTo = 1; const half = (t - t0) / (t1 - t0); v += ((t < t0 ? 0.12 : half < 0.5 ? 0.5 : -0.56) * dir - v) * Math.min(1, dt * 3.2); a += v * dt; set(); if (t < t0) return; cd -= dt; fx -= dt;
      if (fx <= 0) { fx = 0.09; const s = S.list[Math.floor(Math.random() * N)], k = rnd(2, s.l); G.fx?.burst('sparks', b.pos.x + s.x * k, 0.6, b.pos.z + s.z * k, { count: 2 }); }
      if (cd > 0 || !p.alive || p.rolling) return; const dx = p.pos.x - b.pos.x, dz = p.pos.z - b.pos.z; for (const s of S.list) { const al = dx * s.x + dz * s.z; if (al > 1 && al < s.l + 0.5 && Math.abs(dx * s.z - dz * s.x) < 0.62) { cd = 0.75; G.combat?.damage(p, { source: b, ...b.hit(0.6, 'lightning'), origin: { x: b.pos.x, z: b.pos.z } }); b.sound('snap'); G.fx?.burst('sparks', p.pos.x, 1, p.pos.z, { count: 10 }); break; } }
    },
  });
  b.action.onCancel = () => { b.spokes = null; };
}

// ================================================================================================================
export const THALE = {
  id: 'bellWarden', rig: 'thale', Actor: ThaleActor, sound: 'thale', hpMul: 1.7, dmgMul: 3.6, armorMul: 0.6, resist: { lightning: 0.25, shadow: 0.15, fire: -0.15 },
  phases: [0.66, 0.33], mobile: false, zoom: 36, radius: 1.6, height: 6, introSide: 2.4, introLift: -2.2, introLook: 0.6, introFov: 44,
  attacks: () => [
    { id: 'slam', w: 3.4, cd: 4.5, when: (b) => b.freeHands().length >= 2, fn: handSlam },
    { id: 'sweep', w: 2.8, max: 8, cd: 6, when: (b) => b.freeHands().length >= 2, fn: sweep },
    { id: 'snap', w: 2.6, cd: 8, when: (b) => b.freeHands().length >= 1, fn: snap },
    { id: 'clap', w: 2.4, cd: 9, when: (b) => { const f = b.freeHands(); return f.some((h) => h.side > 0) && f.some((h) => h.side < 0); }, fn: clap },
    { id: 'bell', w: 2.2, cd: 15, when: (b) => b.freeHands().length >= 1, fn: bellPull },
    { id: 'whirl', w: 4.5, max: 3.6, cd: 8, fn: whirl },
    { id: 'puppets', w: 1.8, cd: 24, when: (b) => b.fightT > 12 && b.dolls.length + [...b.summons].filter((m) => m.alive).length < 2, fn: puppets },
    { id: 'grab', w: 2.6, cd: 11, phases: [2, 3], when: (b) => b.freeHands().length >= 3, fn: grab },
    { id: 'loom', w: 2.6, cd: 24, phases: [2, 3], when: (b) => !b.tasks.size, fn: loom },
    { id: 'unravel', w: 1.8, cd: 13, phases: [2, 3], when: (b) => !b.tasks.size, fn: unravel },
    { id: 'conduct', w: 8, cd: 30, phases: [3], when: (b) => !b.tasks.size, fn: conduct },
  ],
  onStart(b) { b.strandT = 6; b.cds.set('bell', 7); },
  onUpdate(b, dt) {
    if (b.phase < 3 || b.hidden || b.weakT > 0 || b.spokes || b.action && b.lastAtk === 'loom') return; b.strandT -= dt; if (b.strandT > 0) return; b.strandT = 5; const p = G.player, a = Math.random() * Math.PI; for (let i = 0; i < 2; i++) b.strand(p.pos.x, p.pos.z, a + i * Math.PI / 2, 1.3, { mult: 0.7, sound: i === 0, onSnap: i ? null : () => b.sound('snap') });
  },
  onPhase(b, n) {
    const B = b.body; if (n === 2) { B.hands[2].on = B.hands[3].on = true; for (const h of [B.hands[2], B.hands[3]]) { h.pos.copy(B.at(-0.5, h.side * 2, 7)); } b.cds.set('loom', b.fightT + 5); b.cds.set('grab', b.fightT + 2); b.dropDolls(3); b.say('p2'); } else if (n === 3) { B.breakMask(); B.glow.set(CRIMSON); B.spreadTo = 0.75; B.U.uGlowK.value = 1.15; b.speedK = 1.16; b.strandT = 7; b.cds.set('conduct', b.fightT + 4); G.fx?.screenFlash?.('#ff3048', 0.2, 0.5); b.sound('mask'); b.say('p3'); }
  },
  onReset(b) { b.recover(); },
};
