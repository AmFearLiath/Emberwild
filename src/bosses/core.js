// BossActor (src/bosses/**, pass 5, DESIGN §7, Brief #64–#69, #111): one GLB rig (rigs/<rig>.glb, rigid parts, no
// skinning) driven by a THREE.AnimationMixer, registered as an actor (G.spatial / G.combat / statuses) with rank 'boss'
// scaling. A boss definition (thale.js, nereth.js, varkhul.js, guardians.js) supplies the attacks per phase; this
// base runs the intro, the attack scheduler (clip-timed actions whose telegraph delays = the clip's anticipation),
// phase transitions, the hero separation, hover targeting and the death sequence (slow-mo, loot explosion, flags).
import * as THREE from 'three';
import { G, setState } from '../core/G.js';
import { getBanner } from '../data/text/bossBanners.js';
import { groundY } from '../world/ground.js';

const TAU = Math.PI * 2;
const wrap = (a) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;

export class BossActor {
  /**
   * def: {id, rig, name?, sound (audio type prefix), hpMul, dmgMul, armorMul, resist, phases: [thresholds], scale, tint,
   *       mobile, speed, engage, intro: 'cinematic'|'short', attacks(boss) → [...], onPhase(boss, n), onStart(boss),
   *       onUpdate(boss, dt), onDeath(boss), rank ('boss'|'guardian'), bannerId, musicPhase, lightColor}
   * opts: {x, z, rot, level, arena: {x, z, r, hooks}, skipIntro, noLoot, onDeath}
   */
  constructor(def, opts = {}) {
    this.def = def;
    this.opts = opts;
    this.id = def.id; this.bossId = def.id;
    this.kind = 'boss'; this.faction = 'enemy'; this.boss = true;
    this.rank = def.rank || 'boss';
    this.sfx = def.sound || def.id;                  // boss_<sfx>_<action> sound ids
    this.type = def.audioType || this.sfx;           // audio hooks: boss:killed → monster(type, 'death')
    const ban = getBanner(def.bannerId || def.id, G.i18n?.getLocale?.() || 'de') || {};
    this.banner = ban;
    this.name = ban.name || def.name || def.id; this.displayName = this.name; this.title = ban.title || def.title || '';
    this.phases = def.phases || [0.66, 0.33];
    this.phase = 1;
    // keep the area's own arena object (its hooks may change r — Ash Throne floor breaks shrink it); fill defaults
    const A = opts.arena || {};
    if (A.x === undefined) A.x = opts.x ?? 0;
    if (A.z === undefined) A.z = opts.z ?? 0;
    if (!(A.r > 0)) A.r = 16;
    if (!A.hooks) A.hooks = {};
    this.arena = A;
    this.pos = new THREE.Vector3(opts.x ?? this.arena.x, 0, opts.z ?? this.arena.z);
    // leash (journey fix): a boss only fights a hero inside (or at the rim of) its arena; the radius is the arena's
    // starting one (Ash Throne floor breaks shrink A.r later) and the home spot is where the boss spawned
    this.home = { x: this.pos.x, z: this.pos.z };
    this.leashR = A.r + Math.max(6, A.r * 0.45);
    this._evading = false;
    this.vel = new THREE.Vector3();
    this.rot = opts.rot ?? 0;
    this.scale = def.scale || 1;
    this.radius = (def.radius || 2) * this.scale; this.height = (def.height || 6) * this.scale; this.mass = 80;
    this.plateScale = 1; this.hidePlate = true;
    // ---- stats (combat scaling, rank boss / guardian)
    const sc = G.combat?.scaling;
    const level = Math.max(1, Math.round(opts.level || G.world?.current?.level || G.player?.level || 1));
    this.level = level;
    const R = (sc && sc.RANK[this.rank]) || { hp: 80, dmg: 2.2 };
    const hpBase = sc ? sc.monsterHp(level, def.hpMul ?? 1) : 9 * level * (def.hpMul ?? 1);
    const dmgBase = sc ? sc.monsterDmg(level, def.dmgMul ?? 1) : 6 * level * (def.dmgMul ?? 1);
    this.maxHp = Math.max(50, Math.round(hpBase * R.hp));
    this.hp = this.maxHp;
    this.dmg = dmgBase * R.dmg;
    this.armor = sc ? sc.monsterArmor(level, def.armorMul ?? 0.6) : 0;
    this.resist = Object.assign({ physical: 0, fire: 0, frost: 0, lightning: 0, shadow: 0 }, def.resist || {});
    this.xp = sc ? sc.monsterXp(level, this.rank === 'guardian' ? 'guardian' : 'boss') : 100;
    this.noLoot = true;            // the death sequence spawns the loot explosion itself (combat would roll a second set)
    this.status = null; this.alive = true; this.invulnerable = false; this.untargetable = true;
    this.shield = null;
    // ---- runtime
    this.state = 'loading';        // loading → intro → fight → transition → dead (→ removed)
    this.speedK = 1;               // attack speed multiplier (frenzy / enrage)
    this.dmgK = 1;
    this.moveSpeed = (def.speed || 2.2);
    this.action = null; this.cool = 1.2; this.cds = new Map(); this.lastAtk = null;
    this.summons = new Set();
    this.effects = [];             // {update(dt), dispose(), done}
    this.groundFx = new Set();
    this.timers = [];
    this.t = 0; this.fightT = 0;
    this.hovered = false; this.flashT = 0;
    this.hidden = false;
    this.group = new THREE.Group();
    this.group.name = `boss_${this.id}`;
    this.mixer = null; this.actions = {}; this.cur = null; this.curName = '';
    this.root = null;
    this.model = { flash: (c, d) => this.flash(c, d) };   // G.fx.flash(actor) → actor.model.flash()
    this.ex = {};
    this._hurtT = 0;
    this.ready = this._load();
  }

  // ======================================================================== model
  async _load() {
    const path = `assets/models/rigs/${this.def.rig}.glb`;
    let gltf;
    try { gltf = await G.assets.loadGLB(path); } catch (e) { console.warn('[bosses] rig missing', path); gltf = null; }
    if (this.state === 'removed') return;
    if (gltf) {
      const src = gltf.scene.getObjectByName(this.def.rig) || gltf.scene;
      this.ex = { ...(src.userData || {}) };
      const root = G.assets.clone(gltf.scene);
      const mats = new Map();
      this.flashMats = [];
      const tint = this.def.tint ? new THREE.Color(...this.def.tint) : null;
      root.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true; o.receiveShadow = true;
        const one = (m) => {
          if (!m) return m;
          let c = mats.get(m);
          if (!c) {
            c = m.clone();
            if (tint && c.color && !/glow/i.test(c.name)) c.color.multiply(tint);
            if (this.def.glowHex && /glow/i.test(c.name) && c.emissive) c.emissive.set(this.def.glowHex);
            if (c.emissive) this.flashMats.push({ m: c, base: c.emissive.clone(), baseI: c.emissiveIntensity ?? 1 });
            mats.set(m, c);
          }
          return c;
        };
        o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
      });
      this.root = root;
      root.scale.setScalar(this.scale);
      this.group.add(root);
      this.mixer = new THREE.AnimationMixer(root);
      for (const clip of gltf.animations) this.actions[clip.name] = this.mixer.clipAction(clip);
      if (this.def.radius === undefined && this.ex.radius) this.radius = this.ex.radius * this.scale;
      if (this.def.height === undefined && this.ex.height) this.height = this.ex.height * this.scale;
    } else {
      // no rig: a plain stand-in so the fight still works (never expected in a full build)
      const m = new THREE.Mesh(new THREE.CylinderGeometry(this.radius * 0.7, this.radius, this.height, 10), new THREE.MeshStandardMaterial({ color: 0x554444 }));
      m.position.y = this.height / 2; m.castShadow = true;
      this.group.add(m);
      this.flashMats = [{ m: m.material, base: new THREE.Color(0), baseI: 1 }];
    }
    this.group.position.copy(this.pos);
    this.group.rotation.y = this.rot;
    G.scene.add(this.group);
    if (this.def.lightColor && G.lights) {
      this.light = G.lights.add({ x: this.pos.x, y: this.height * 0.6, z: this.pos.z, color: this.def.lightColor, intensity: this.def.lightIntensity ?? 18, distance: this.radius * 5 + 6, follow: this, offsetY: this.height * 0.55, priority: 6, flicker: 0.08 });
    }
    this.state = 'ready';
  }

  // ======================================================================== animation helpers
  has(clip) { return !!this.actions[clip]; }
  clipDur(clip) { const a = this.actions[clip]; return a ? a.getClip().duration : 0; }
  impact(clip, i = 0) {
    const arr = this.ex[`impacts_${clip}`];
    if (Array.isArray(arr) && arr[i] !== undefined) return arr[i];
    return this.ex[`impact_${clip}`] ?? this.clipDur(clip) * 0.45;
  }

  /** Play a clip. o: {loop, fade, speed, t}. Returns its (scaled) duration. */
  play(name, o = {}) {
    const a = this.actions[name];
    if (!a) return 0;
    const prev = this.cur;
    const fade = o.fade ?? 0.2;
    a.enabled = true;
    a.setLoop(o.loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    a.clampWhenFinished = !o.loop;
    a.timeScale = o.speed ?? 1;
    if (prev !== a || !o.loop) { a.reset(); if (o.t) a.time = o.t; }
    a.setEffectiveWeight(1);
    a.play();
    if (prev && prev !== a) prev.crossFadeTo(a, fade, false);
    else if (!prev) a.fadeIn(Math.min(fade, 0.05));
    this.cur = a; this.curName = name;
    return a.getClip().duration / Math.max(0.05, a.timeScale);
  }

  loopClip(name, speed = 1) {
    if (this.curName === name && this.cur && this.cur.isRunning()) { this.cur.timeScale = speed; return; }
    this.play(name, { loop: true, speed, fade: 0.25 });
  }

  /** Model-space [x, z] (extras hit_<Clip>, scaled) → world point at the current (or given) yaw. */
  hitPoint(clip, idx = 0, rot = this.rot) {
    let h = this.ex[`hit_${clip}`];
    const hs = this.ex[`hits_${clip}`];
    if (Array.isArray(hs) && hs.length >= idx * 2 + 2) h = [hs[idx * 2], hs[idx * 2 + 1]];
    if (!Array.isArray(h)) h = [0, (this.ex[`reach_${clip}`] ?? this.radius + 2) / this.scale];
    const x = h[0] * this.scale, z = h[1] * this.scale;
    const s = Math.sin(rot), c = Math.cos(rot);
    return { x: this.pos.x + x * c + z * s, z: this.pos.z - x * s + z * c };
  }

  // ======================================================================== combat helpers
  hit(mult = 1, element = 'physical', extra = {}) { return { amount: this.dmg * this.dmgK * mult, element, ...extra }; }
  playerDist() { const p = G.player; return p ? Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z) : 99; }
  angleTo(x, z) { return Math.atan2(x - this.pos.x, z - this.pos.z); }
  faceNow(x, z) { this.rot = this.angleTo(x, z); }

  /** Rotate toward a yaw at turn rate (rad/s). */
  turnTo(yaw, dt, rate = 3) {
    const d = wrap(yaw - this.rot);
    const s = rate * dt;
    this.rot = wrap(this.rot + Math.max(-s, Math.min(s, d)));
    return Math.abs(d) < 0.08;
  }

  moveToward(x, z, speed, dt) {
    const dx = x - this.pos.x, dz = z - this.pos.z, l = Math.hypot(dx, dz);
    if (l < 1e-3) return 0;
    const st = Math.min(l, speed * dt);
    let nx = this.pos.x + dx / l * st, nz = this.pos.z + dz / l * st;
    const nav = G.nav;
    if (nav && nav.slide) {
      const out = nav.slide(this.pos.x, this.pos.z, dx / l * st, dz / l * st, Math.min(1.2, this.radius * 0.5), this._slide || (this._slide = { x: 0, z: 0, blocked: false }));
      nx = out.x; nz = out.z;
    }
    this.pos.x = nx; this.pos.z = nz;
    return st;
  }

  /** Keep a point inside the arena (minus margin). */
  clampArena(x, z, margin = 2) {
    const A = this.arena, dx = x - A.x, dz = z - A.z, l = Math.hypot(dx, dz), R = Math.max(3, A.r - margin);
    if (l > R) { x = A.x + dx / l * R; z = A.z + dz / l * R; }
    if (G.nav && !G.nav.isWalkable(x, z, 0.5)) { const s = G.nav.nearestWalkable(x, z, 0.5, 8); if (s) { x = s.x; z = s.z; } }
    return { x, z };
  }

  /** Telegraphed attack (G.combat.telegraph; faction = the hero side). */
  tele(o) {
    if (!G.combat) return null;
    return G.combat.telegraph({ faction: 'hero', source: this, ...o });
  }

  after(s, fn) { this.timers.push({ t: s, fn }); }

  addEffect(e) { this.effects.push(e); return e; }

  ground(o) {
    if (!G.combat) return null;
    const ge = G.combat.groundEffects.add({ faction: 'hero', source: this, ...o });
    if (ge) this.groundFx.add(ge);
    return ge;
  }

  summon(type, n, o = {}) {
    if (!G.monsters) return [];
    let alive = 0;
    for (const m of this.summons) { if (m.alive) alive++; else this.summons.delete(m); }
    const cap = o.cap ?? 14;
    const k = Math.max(0, Math.min(n, cap - alive));
    const out = [];
    const cx = o.x ?? this.pos.x, cz = o.z ?? this.pos.z;
    for (let i = 0; i < k; i++) {
      const a = (i / Math.max(1, k)) * TAU + Math.random() * 0.6;
      const r = (o.r ?? this.radius + 2.5) + Math.random() * 2.5;
      const p = this.clampArena(cx + Math.sin(a) * r, cz + Math.cos(a) * r, 1.5);
      const m = G.monsters.spawn(type, p.x, p.z, { level: Math.max(1, this.level - 1), aggro: true, emerge: o.emerge !== false, rot: a });
      if (m) { m._bossSummon = this.id; m.noLoot = o.loot === false ? true : m.noLoot; this.summons.add(m); out.push(m); G.fx?.burst('dust', p.x, 0.1, p.z, { count: 8 }); }
    }
    return out;
  }

  /** Kill every summon (no loot / XP: they crumble with their master or vanish on a reset). */
  clearSummons() {
    for (const m of this.summons) {
      if (!m.alive || !G.combat) continue;
      m.noLoot = true; m.xp = 0;
      G.combat.damage(m, { amount: m.hp + 1e6, source: null, noNumber: true, element: 'shadow', deathStyle: 'ash' });
    }
    this.summons.clear();
  }

  sound(action, o = {}) {
    const map = this.def.soundMap;
    if (map && action in map) { if (!map[action]) return null; action = map[action]; }
    const id = `boss_${this.sfx}_${action}`;
    if (!G.audio || (G.audio.has && !G.audio.has(id))) return null;
    return G.audio.play(id, { x: this.pos.x, z: this.pos.z, ...o });
  }

  shake(a = 0.5, d = 0.4) { G.cam?.shake(a, d); }

  /** Stun the hero (Toll rings): no move, no skills, no dodge for `dur`; orbiting stars. */
  stunPlayer(dur = 1.2) {
    const p = G.player;
    if (!p || !p.alive) return;
    p.lockMovement?.(dur); p.stop?.();
    if (p.roll) p.roll.cd = Math.max(p.roll.cd, dur);
    if (G.skills && G.skills.attack) G.skills._setAttack?.(null);
    G.fx?.statusFx?.(p, 'stun', true);
    G.fx?.damageNumber(p.pos.x, (p.height || 1.8) + 0.5, p.pos.z, 0, { text: 'Stunned', toPlayer: true });
    clearTimeout(this._stunTO);
    const until = (G.time?.realNow || 0) + dur;
    this._stunUntil = until;
    this.after(dur, () => { if ((G.time?.realNow || 0) >= this._stunUntil - 0.05) G.fx?.statusFx?.(G.player, 'stun', false); });
  }

  /** Pull the hero toward (x, z) at speed m/s for this frame (resisted by walking away; a roll ignores it). */
  pullPlayer(x, z, speed, dt) {
    const p = G.player;
    if (!p || !p.alive || p.rolling || !(dt > 0)) return 0;
    const dx = x - p.pos.x, dz = z - p.pos.z, l = Math.hypot(dx, dz);
    if (l < this.radius + 1.2 || l > Math.max(18, this.arena.r * 1.3)) return l;   // only inside the arena
    const st = Math.min(l, speed * dt);
    if (G.nav && G.nav.slide) {
      const out = G.nav.slide(p.pos.x, p.pos.z, dx / l * st, dz / l * st, p.radius || 0.45, this._pslide || (this._pslide = { x: 0, z: 0, blocked: false }));
      p.pos.x = out.x; p.pos.z = out.z;
    } else { p.pos.x += dx / l * st; p.pos.z += dz / l * st; }
    p._syncVisual?.();
    return l;
  }

  // ======================================================================== actions
  /**
   * Run a clip-timed action. o: {speed, fade, events: [[clipTime, fn]], update(dt, t), onEnd, recover, dur, face}
   * Event times are in clip seconds (scaled by speed × speedK).
   */
  act(clip, o = {}) {
    this._stopWalkLoop();
    const speed = (o.speed ?? 1) * this.speedK;
    const dur = clip ? this.play(clip, { fade: o.fade ?? 0.18, speed }) : 0;
    const a = {
      clip, t: 0, speed, dur: o.dur !== undefined ? o.dur / speed : (dur || 1),
      events: (o.events || []).map(([t, fn]) => ({ t: t / speed, fn, done: false })),
      update: o.update || null, onEnd: o.onEnd || null, recover: o.recover ?? 0.5,
    };
    this.action = a;
    return a;
  }

  /** Clip-time → real seconds of the running action speed. */
  ts(clipT, speed = this.speedK) { return clipT / Math.max(0.05, speed); }

  _runAction(dt) {
    const a = this.action;
    a.t += dt;
    for (const e of a.events) {
      if (!e.done && a.t >= e.t) { e.done = true; try { e.fn(); } catch (err) { console.error(`[bosses] ${this.id} event`, err); } }
    }
    if (a.update) { try { a.update(dt, a.t); } catch (err) { console.error(`[bosses] ${this.id} update`, err); } }
    if (a.t >= a.dur && this.action === a) {
      this.action = null;
      this.cool = a.recover / Math.max(0.5, this.speedK);
      try { a.onEnd?.(); } catch (err) { console.error(`[bosses] ${this.id} onEnd`, err); }
    }
  }

  cancelAction() {
    if (this.action) { const a = this.action; this.action = null; try { a.onCancel?.(); } catch (e) { /* ignore */ } }
  }

  // ======================================================================== attack selection
  _choose(d) {
    const list = this.attackList || [];
    const now = this.fightT;
    const ok = [];
    let tw = 0;
    for (const at of list) {
      if (at.phases && !at.phases.includes(this.phase)) continue;
      if ((this.cds.get(at.id) || -99) > now) continue;
      if (at.min !== undefined && d < at.min) continue;
      if (at.max !== undefined && d > at.max) continue;
      if (at.when && !at.when(this)) continue;
      let w = at.w ?? 1;
      if (this.lastAtk === at.id) w *= 0.35;
      ok.push([at, w]); tw += w;
    }
    if (!ok.length) return null;
    let r = Math.random() * tw;
    for (const [at, w] of ok) { r -= w; if (r <= 0) return at; }
    return ok[ok.length - 1][0];
  }

  // ======================================================================== lifecycle
  /** Begin: intro (cinematic camera swoop + banner) or a short intro, then the fight. */
  begin() {
    if (this.state !== 'ready') return;
    this.attackList = this.def.attacks ? this.def.attacks(this) : [];
    try { this.def.onStart?.(this); } catch (e) { console.error('[bosses] onStart', e); }
    G.audio?.prefetch?.(`boss_${this.sfx}_`);
    const p = G.player;
    if (p) this.faceNow(p.pos.x, p.pos.z);
    if (this.opts.skipIntro || this.def.intro === 'short' || !this.has('Intro')) this._shortIntro();
    else this._cinematicIntro();
  }

  _announce() {
    if (this._announced) return;
    this._announced = true;
    G.spatial?.add(this);
    G.events.emit('boss:intro', { boss: this, phase: 1, id: this.id });
  }

  _shortIntro() {
    this.state = 'intro';
    G.ui?.notify?.({ kind: 'boss', kicker: this.title || undefined, title: this.name, text: this.banner.intro, urgent: true, dur: 3.6, key: 'boss' });
    const clip = this.def.introClip && this.has(this.def.introClip) ? this.def.introClip : (this.has('Roar') ? 'Roar' : null);
    const d = clip ? this.play(clip, { fade: 0.1, speed: 1.2 }) : 0.8;
    this.sound('roar');
    this.shake(0.45, 0.5);
    this._announce();
    this.introT = Math.min(2.2, d || 1);
  }

  _cinematicIntro() {
    this.state = 'intro';
    const p = G.player;
    if (G.state === 'playing') setState('cinematic');
    p?.stop?.();
    // the hero cannot act during the swoop: nothing may hurt him meanwhile (area monsters keep moving)
    if (G.combat?.player) G.combat.player.protectedT = Math.max(G.combat.player.protectedT || 0, 6.5);
    const speed = 1.3;
    const dur = this.play('Intro', { fade: 0, speed });
    if (this.def.introSound) this.sound(this.def.introSound);
    const roarT = this.impact('Intro') / speed;
    this.introT = Math.min(dur, roarT + 1.6);
    // camera: current → low shot in front of the boss face → back to the follow pose
    const cam = G.cam;
    if (cam && cam.cinematic && p) {
      const f = { x: Math.sin(this.rot), z: Math.cos(this.rot) };
      const h = this.height;
      const look = [this.pos.x, h * (this.def.introLook ?? 0.62), this.pos.z], fov = this.def.introFov ?? 38;
      const side = this.def.introSide ?? 3, rise = this.def.introLift ?? 0;   // per boss: clear arena props in the foreground
      const close = [this.pos.x + f.x * (h * 1.9 + 4) + f.z * side, h * 0.55 + 2.2 + rise, this.pos.z + f.z * (h * 1.9 + 4) - f.x * side];
      const lift = cam.heroLift * (cam.distance / 22);
      const fx = p.pos.x + Math.sin(cam.yaw) * lift, fz = p.pos.z + Math.cos(cam.yaw) * lift;
      const cp = Math.cos(cam.pitch);
      const back = [fx + Math.sin(cam.yaw) * cp * cam.distance, 0.9 + Math.sin(cam.pitch) * cam.distance, fz + Math.cos(cam.yaw) * cp * cam.distance];
      const hold = Math.max(0.4, this.introT - 1.4 - 1.1);
      cam.cinematic([
        { from: 'current' },
        { pos: close, look, dur: 1.4, ease: 'inOut', fov },
        { pos: [close[0] + f.z * 0.8, close[1] - 0.4, close[2] - f.x * 0.8], look, dur: hold, ease: 'inOut', fov: fov - 2 },
        { pos: back, look: [fx, 0.9, fz], dur: 1.1, ease: 'inOut' },
      ], null);
    }
    G.ui?.banner?.(this.name, this.banner.intro || this.title, Math.max(3.2, this.introT));
    // intro key light: a soft light in front of the boss so the reveal reads even in a dark arena
    if (G.lights) {
      const f = { x: Math.sin(this.rot), z: Math.cos(this.rot) };
      try { G.lights.add({ x: this.pos.x + f.x * 5, y: this.height * 0.75, z: this.pos.z + f.z * 5, color: 0xffd6b0, intensity: 26, distance: this.height * 2.6 + 6, ttl: this.introT + 0.6, priority: 8 }); } catch (e) { /* optional */ }
    }
    this.after(roarT, () => { this.sound('roar'); this.shake(0.7, 0.8); this._announce(); G.fx?.shockwave?.(this.pos.x, this.pos.z, { radius: this.radius * 3 }); });
  }

  _endIntro() {
    this.state = 'fight';
    this.untargetable = false;
    this._announce();
    if (G.state === 'cinematic') setState('playing');
    if (G.cam && G.cam.mode === 'cinematic') G.cam.stopCinematic(false);
    // big bosses: the camera pulls back a little for the fight (restored on death / leaving)
    if (G.cam && G.cam.setZoom && this._zoomPrev === undefined) { this._zoomPrev = G.cam.zoomTarget; if (this.def.zoom > G.cam.zoomMax) { this._zoomMaxPrev = G.cam.zoomMax; G.cam.zoomMax = this.def.zoom; } G.cam.setZoom(Math.max(G.cam.zoomTarget, this.def.zoom ?? 24)); }
    this.cool = 0.6;
  }

  _checkPhase() {
    if (this.state !== 'fight' || this.pendingPhase) return;
    const th = this.phases[this.phase - 1];
    if (th !== undefined && this.hp / this.maxHp <= th) this.pendingPhase = this.phase + 1;
  }

  _startTransition() {
    const n = this.pendingPhase;
    this.pendingPhase = 0;
    this.phase = n;
    this.state = 'transition';
    this.invulnerable = true;
    this.cancelAction();
    G.events.emit('boss:phase', { boss: this, phase: n, id: this.id });
    G.ui?.notify?.({ kind: 'boss', kicker: `Phase ${n}`, title: this.banner.phases?.[n] || this.name, urgent: true, dur: 2.8, key: 'boss' });
    const d = this.has('Roar') ? this.play('Roar', { fade: 0.15, speed: 1.1 }) : 1.5;
    const roarT = this.impact('Roar') / 1.1;
    this.after(roarT, () => {
      this.sound('roar'); this.shake(0.8, 0.9);
      G.fx?.shockwave?.(this.pos.x, this.pos.z, { radius: this.radius * 3.5 });
      // the roar knocks the hero back a little (breathing room for the new phase)
      const p = G.player;
      if (p && this.playerDist() < this.radius + 5) G.combat?.knockback(p, p.pos.x - this.pos.x, p.pos.z - this.pos.z, 3);
      try { this.def.onPhase?.(this, n); } catch (e) { console.error('[bosses] onPhase', e); }
    });
    this.transT = Math.max(1.6, d);
  }

  // ======================================================================== frame
  update(dt, rdt) {
    if (this.state === 'removed' || this.state === 'loading') return;
    if (this.state === 'ready') { if (this.autoBegin) this.begin(); else return; }
    this.t += dt;
    // timers
    for (let i = this.timers.length - 1; i >= 0; i--) {
      const tm = this.timers[i];
      tm.t -= dt;
      if (tm.t <= 0) { this.timers.splice(i, 1); try { tm.fn(); } catch (e) { console.error(`[bosses] ${this.id} timer`, e); } }
    }
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      try { e.update(dt); } catch (err) { console.error('[bosses] effect', err); e.done = true; }
      if (e.done) this.effects.splice(i, 1);
    }
    if (this.state === 'intro') {
      this.introT -= dt;
      if (this.introT <= 0) this._endIntro();
    } else if (this.state === 'transition') {
      this.transT -= dt;
      if (G.cam && G.cam.attend && !this.hidden && this.playerDist() < 22) this._frame(0.75, 0.45, 7.5);   // keep the phase roar framed
      if (this.transT <= 0) { this.state = 'fight'; this.invulnerable = false; this.cool = 0.4; this.loopClip('Idle'); }
    } else if (this.state === 'fight') {
      this.fightT += dt;
      this._checkPhase();
      // arena hazards on their own rhythm (debris, geysers, flood ticks) only while the hero is in the arena
      if (this.heroInArena()) { try { this.def.onUpdate?.(this, dt); } catch (e) { console.error('[bosses] onUpdate', e); } }
      // keep the boss in frame: the follow camera leans toward him while the hero is within ~22 m
      // (journey: the aim point sits up-screen by part of his height, so a tall boss's head / glow clears the boss bar)
      if (G.cam && G.cam.attend && !this.hidden && this.playerDist() < 22) this._frame(0.75, 0.45, 7.5);
      // a phase change interrupts the running attack (its pending markers vanish: the roar is a breather) unless the
      // boss is mid-relocation (submerged / burrowed), which must finish first
      if (this.pendingPhase && (!this.action || (!this.hidden && !this.untargetable))) {
        G.combat?.telegraphs?.clear((t) => t.source === this);
        this._startTransition();
      } else if (this.action) this._runAction(dt);
      else this._think(dt);
      this._separate();
    } else if (this.state === 'dead') {
      this.deadT += dt;
      // death moment: the camera leans onto the collapsing body + loot burst for a few seconds (ranged / rim kills)
      if (this.deadT < (this.def.deathView ?? 4) && this.rank !== 'guardian' && G.cam && G.cam.attend && this.playerDist() < 32) this._frame(0.2, 0.6, 14);
      if (this.deadT > 20) this.pos.y = -(this.deadT - 20) * 0.6;   // the corpse sinks before it is removed (25 s)
    }
    if (this.mixer && dt > 0) this.mixer.update(dt);
    this.group.position.set(this.pos.x, (this.pos.y || 0) + groundY(this.pos.x, this.pos.z), this.pos.z);
    this.group.rotation.y = this.rot;
    this._updateFlash(dt);
    if (this._hurtT > 0) this._hurtT -= dt;
    if (this._walkLoop && this._walkLoop.setPos) this._walkLoop.setPos(this.pos.x, this.pos.z);
  }

  /** Lean the follow camera toward the boss (aim point up-screen by `up` × his height). */
  _frame(up, share, max) {
    const f = G.cam.forward2D ? G.cam.forward2D(this._fwd || (this._fwd = { x: 0, z: 0 })) : { x: 0, z: 0 };
    const h = Math.max(4, Math.min(12, this.height || 6)) * up;
    G.cam.attend(this.pos.x + f.x * h, this.pos.z + f.z * h, { share, max, dur: 0.4 });
  }

  /** True while the hero stands inside the arena (+ rim margin). Rift guardians have no leash (they chase). */
  heroInArena() {
    const p = G.player;
    if (!p || this.rank === 'guardian') return true;
    return Math.hypot(p.pos.x - this.arena.x, p.pos.z - this.arena.z) <= this.leashR;
  }

  /** Hero left the arena (door, stairs, checkpoint after a death): no attacks, the boss returns home and is immune
   *  (no ranged cheese from outside) until the hero comes back. */
  _evade(dt) {
    const p = G.player;
    if (!this._evading) {
      this._evading = true; this.invulnerable = true; this._stopWalkLoop();
      if (p && p._bossSlow) { p.speedMul = 1; p._bossSlow = false; }
      // say why hits stop landing (only when the hero is close enough to be fighting from the rim)
      if (p && p.alive && this.playerDist() < 45 && !(this.t - (this._evadeToastT ?? -99) < 12)) {
        this._evadeToastT = this.t;
        G.ui?.toast?.(G.t('boss.leash', { name: this.name }), 3.5);
      }
    }
    this.invulnerable = true;
    this.cool = Math.max(this.cool, 0.8);
    const hx = this.home.x - this.pos.x, hz = this.home.z - this.pos.z, hd = Math.hypot(hx, hz);
    const mobile = this.def.mobile !== false && this.has('Walk') || (this.def.mobile && this.def.walkClip);
    if (mobile && hd > 2 && !this.hidden) {
      this.turnTo(this.angleTo(this.home.x, this.home.z), dt, 2.6);
      this.moveToward(this.home.x, this.home.z, this.moveSpeed, dt);
      this.loopClip(this.def.walkClip || 'Walk');
    } else {
      if (p) this.turnTo(this.angleTo(p.pos.x, p.pos.z), dt, 1.2);
      this.loopClip(this.def.idleClip || 'Idle');
    }
  }

  _think(dt) {
    const p = G.player;
    if (!p || !p.alive) { this.loopClip('Idle'); return; }
    if (!this.heroInArena()) { this._evade(dt); return; }
    if (this._evading) { this._evading = false; this.invulnerable = false; this.cool = Math.max(this.cool, 0.8); }
    const d = this.playerDist();
    this.cool -= dt;
    if (this.cool <= 0) {
      const at = this._choose(d);
      if (at) {
        this.cds.set(at.id, this.fightT + (at.cd ?? 4) / Math.max(0.6, this.speedK));
        this.lastAtk = at.id;
        try { at.fn(this, d); } catch (e) { console.error(`[bosses] ${this.id} attack ${at.id}`, e); this.action = null; this.cool = 1; }
        if (this.action) return;
      }
    }
    // locomotion
    const yaw = this.angleTo(p.pos.x, p.pos.z);
    const engage = this.def.engage ?? this.radius + 3;
    const mobile = this.def.mobile !== false && this.has('Walk') || (this.def.mobile && this.def.walkClip);
    if (mobile && d > engage) {
      this.turnTo(yaw, dt, 2.6);
      const mm = this.status && this.status.moveMul !== undefined ? this.status.moveMul : 1;
      const sp = this.moveSpeed * mm * (this.speedK > 1 ? 1.15 : 1);
      this.moveToward(p.pos.x, p.pos.z, sp, dt);
      const wc = this.def.walkClip || 'Walk';
      const sw = this.ex.speed_Walk ? this.ex.speed_Walk * this.scale : sp;
      const ts = Math.max(0.5, Math.min(2.2, sp / sw));
      this.loopClip(wc, ts);
      // heavy footfalls: step sound + dust + a faint camera thud near the hero (two steps per Walk cycle)
      this._stepT = (this._stepT ?? 0.3) - dt;
      if (this._stepT <= 0) {
        this._stepT = (this.clipDur(wc) || 1.6) / 2 / ts;
        this.sound('step');
        G.fx?.burst('dust', this.pos.x, 0.1, this.pos.z, { count: 5 });
        if (this.height > 5 && this.playerDist() < 14) G.cam?.shake(0.08, 0.12);
      }
      if (this.def.walkLoop && !this._walkLoop) this._walkLoop = this.sound(this.def.walkLoop);
    } else {
      this.turnTo(yaw, dt, 1.8);
      this.loopClip(this.def.idleClip || 'Idle');
      this._stopWalkLoop();
    }
  }

  _stopWalkLoop() { if (this._walkLoop) { try { this._walkLoop.stop?.(0.4); } catch (e) { /* ignore */ } this._walkLoop = null; } }

  /** The hero cannot stand inside the boss. */
  _separate() {
    const p = G.player;
    if (!p || !p.alive || this.hidden || this.untargetable) return;
    const dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, l = Math.hypot(dx, dz), R = this.radius * 0.85 + (p.radius || 0.45);
    if (l < R && l > 1e-4) {
      const push = R - l;
      if (G.nav && G.nav.slide) {
        const out = G.nav.slide(p.pos.x, p.pos.z, dx / l * push, dz / l * push, p.radius || 0.45, this._sslide || (this._sslide = { x: 0, z: 0, blocked: false }));
        p.pos.x = out.x; p.pos.z = out.z;
      } else { p.pos.x += dx / l * push; p.pos.z += dz / l * push; }
      p._syncVisual?.();
    }
  }

  // ======================================================================== feedback
  flash(color = 0xffffff, dur = 0.12) { this._flashCol = (this._flashCol || new THREE.Color()).set(color); this._flashDur = dur; this.flashT = dur; }

  _updateFlash(dt) {
    const fm = this.flashMats;
    if (!fm) return;
    if (this.flashT > 0 && !this._flashCol) this._flashCol = new THREE.Color(0xffffff);
    const k = this.flashT > 0 ? Math.min(1, this.flashT / (this._flashDur || 0.12)) : 0;
    const hov = this.hovered ? 0.1 : 0;   // journey: 0.18 (linear) tinted the whole boss orange while the cursor rests on it
    const glow = this.glowK || 0;
    if (k <= 0 && !hov && !glow && !this._flashWas) return;
    if (this.flashT > 0) this.flashT = Math.max(0, this.flashT - dt);
    const pulse = glow ? 0.75 + 0.25 * Math.sin(this.t * 5) : 0;
    for (const f of fm) {
      const isGlow = /glow/i.test(f.m.name);
      f.m.emissive.copy(f.base);
      if (glow && !isGlow) f.m.emissive.lerp(this.glowColor || f.base, glow * 0.07 * pulse);
      if (hov) f.m.emissive.lerp(_hoverCol, hov);
      // journey: softer than a monster's flash — a boss fills a third of the screen and is hit several times a second
      // (LMB + skills); at 0.6 / +0.7 bloom turned the whole body white on every swing
      // (normalised by the material's own emissive intensity; emissive is linear: 0.38 → 0xa6 sRGB still rendered
      // Varkhul flat white, 0.16 flat grey; 0.06 is a visible lift without losing the body's shading)
      const fk = k / Math.max(1, f.baseI);
      if (k > 0) f.m.emissive.lerp(this._flashCol, fk * 0.06);
      f.m.emissiveIntensity = isGlow ? f.baseI * (1 + glow * 0.45 * pulse) + fk * 0.2 : f.baseI + fk * 0.1;
    }
    this._flashWas = k > 0 || hov > 0 || glow > 0;
  }

  get model3d() { return this.group; }

  applyKnockback() { /* bosses do not budge */ }

  onDamaged(e) {
    if (this._hurtT <= 0 && e.amount > this.maxHp * 0.012) { this._hurtT = 2.2; this.sound('hurt'); }
  }

  // ======================================================================== death
  /** Called by G.combat._kill (actor kill handler). */
  onKilled() {
    if (this.state === 'dead') return;
    this.state = 'dead'; this.deadT = 0;
    this.alive = false;
    this.cancelAction();
    this._stopWalkLoop();
    this.timers.length = 0;
    G.spatial?.remove(this);
    G.combat?.telegraphs?.clear((t) => t.source === this);
    for (const e of this.effects) { try { e.dispose?.(); } catch (err) { /* ignore */ } }
    this.effects.length = 0;
    for (const ge of this.groundFx) { try { ge.remove(); } catch (err) { /* ignore */ } }
    this.groundFx.clear();
    // summons crumble with their master
    this.clearSummons();
    const guardian = this.rank === 'guardian';
    G.time?.slowMo?.(0.25, guardian ? 1.0 : 1.5);
    const d = this.has('Death') ? this.play('Death', { fade: 0.15, speed: 1 }) : 1.5;
    if (guardian || G.audio?.isStub) this.sound('death');   // bosses: the audio hooks play boss_<type>_death on boss:killed
    this.shake(0.9, 1.2);
    G.fx?.screenFlash?.('#ffffff', 0.25, 0.3);
    G.ui?.notify?.({ kind: 'boss', kicker: G.t('herald.boss_down'), title: this.name, text: this.banner.death, key: 'boss' });
    G.events.emit('boss:killed', { boss: this, id: this.id, phase: this.phase });
    try { this.def.onDeath?.(this); } catch (e) { console.error('[bosses] onDeath', e); }
    const x = this.pos.x, z = this.pos.z;
    // loot explosion at the body's collapse (death impact), real-time so the slow-mo frames show the build-up
    const lootT = this.def.lootDelay ?? Math.min(d * 0.75, (this.ex.impact_Death ?? 2) * 0.6 + 0.2), area = G.world?.current;   // lootDelay: a quiet farewell first
    const drop = () => {
      if (!this.def.lootDelay || G.world?.current === area) { this._lootExplosion(x, z); return; }
      if (!G.world?.current || G.world.loadingPromise || !G.player) { setTimeout(drop, 1000); return; }
      this._lootExplosion(G.player.pos.x, G.player.pos.z, true);   // left early: the reward follows the hero
    };
    setTimeout(drop, lootT * 1000);
    if (!guardian) {
      const c = G.character;
      if (c) { c.flags = c.flags || {}; c.flags[this.id] = true; }
      G.events.emit('boss:defeated', { id: this.id, boss: this });
      try { G.save?.write?.('boss'); } catch (e) { /* ignore */ }
    } else {
      G.events.emit('guardian:defeated', { id: this.id, template: this.def.id, boss: this });
    }
    try { this.opts.onDeath?.(this); } catch (e) { console.error('[bosses] opts.onDeath', e); }
    if (this.light) { this.light.remove?.(); this.light = null; }
    setTimeout(() => this._restoreZoom(), 4000);
  }

  _restoreZoom() {
    if (this._zoomMaxPrev !== undefined && G.cam) { G.cam.zoomMax = this._zoomMaxPrev; this._zoomMaxPrev = undefined; }   // colossal bosses widen the range
    if (this._zoomPrev !== undefined && G.cam?.setZoom) G.cam.setZoom(this._zoomPrev);
    this._zoomPrev = undefined;
  }

  _lootExplosion(x, z, late = false) {
    if ((this.state === 'removed' && !late) || this.opts.noLoot || !G.items || !G.loot) return;
    const rank = this.rank === 'guardian' ? 'guardian' : 'boss';
    const p = G.player, s = (p && p.stats) || {};
    const ctx = { rank, level: this.level, difficulty: G.character?.difficulty || 'normal', magicFind: s.magicFind || 0, goldFind: s.goldFind || 0, cls: p?.cls };
    let drops = [];
    try { drops = G.items.rollDrops(ctx) || []; } catch (e) { console.error('[bosses] rollDrops', e); }
    // DESIGN §7: one guaranteed legendary — make sure the table delivered it
    if (!drops.some((d) => d.kind === 'item' && (d.item.rarity === 'legendary' || d.item.rarity === 'unique')) && G.items.generate) {
      try { const it = G.items.generate({ rarity: 'legendary', ilvl: this.level, cls: p?.cls }); if (it) drops.push({ kind: 'item', item: it }); } catch (e) { /* ignore */ }
    }
    G.fx?.burst('gold', x, 1.4, z, { count: 40 });
    G.fx?.lightFlash?.(x, 2.5, z, 0xffd27a, 40, 16, 0.6);
    G.fx?.column?.(x, z, { color: 0xffc860, height: 14, dur: 1.4 });
    G.loot.spawnDrops(drops, x, z, { rank, fountain: true, consumables: true, delay: 0.05 });
    // extra gold fountain over the corpse (big gold shower)
    const gp = 5 + Math.floor(Math.random() * 4);
    const gold = drops.filter((d) => d.kind === 'gold').reduce((s2, d) => s2 + d.amount, 0) || this.level * 40;
    if (G.loot.dropGold) for (let i = 0; i < gp; i++) G.loot.dropGold(Math.max(1, Math.round(gold / gp * 0.35)), x, z, { delay: 0.25 + i * 0.07, burst: { i, n: gp, a0: Math.random() * TAU, fountain: true, rank } });
    this.lootDropped = drops.length;
  }

  // ======================================================================== cleanup
  dispose() {
    if (this.state === 'removed') return;
    const wasDead = this.state === 'dead';
    this.state = 'removed';
    this.alive = wasDead ? false : this.alive;
    G.spatial?.remove(this);
    G.combat?.telegraphs?.clear((t) => t.source === this);
    for (const e of this.effects) { try { e.dispose?.(); } catch (err) { /* ignore */ } }
    this.effects.length = 0;
    for (const ge of this.groundFx) { try { ge.remove(); } catch (err) { /* ignore */ } }
    this.groundFx.clear();
    try { this.def.onDispose?.(this); } catch (e) { /* ignore */ }
    this._stopWalkLoop();
    this._restoreZoom();
    if (this.light) { this.light.remove?.(); this.light = null; }
    if (this.group.parent) this.group.parent.remove(this.group);
    if (this.mixer) this.mixer.stopAllAction();
    if (G.assets) G.assets.disposeObject(this.group);
    if (G.ui && G.ui.hover === this) G.ui.hover = null;
  }
}

const _hoverCol = new THREE.Color(0xff9a60);
