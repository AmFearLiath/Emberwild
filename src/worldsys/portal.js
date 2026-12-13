// G.portal — town portal (Brief #18). T (action 'portal') or a scroll: the hero raises a hand, a column of ember light,
// and a ring of rune stones (env_props portal_ring) with a swirling shader disc opens beside the hero. Walking into it
// (or clicking it) loads Emberwatch at a return portal by the campfire; that portal leads back to the exact saved spot
// (area, level, seed, x, z) and then both close. Uses character.scrolls when that field is a number (economy), else it
// is free with a 30 s cooldown. The open portal is saved (character.portal) and re-created on load.
//
//   G.portal.open() → bool · close() · saved · field (portal object in the field) · back (return portal in town)
import * as THREE from 'three';
import { G } from '../core/G.js';
import { cloneNode, kitNode, root, addCollider, removeCollider, clearOfObjects, TAU } from './common.js';
import { groundY } from '../world/ground.js';

const COOLDOWN = 30;
const ENTER_R = 0.95;

const SWIRL_VERT = /* glsl */`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SWIRL_FRAG = /* glsl */`
  uniform float uTime; uniform float uOpen; uniform vec3 uA; uniform vec3 uB;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > uOpen) discard;
    float a = atan(p.y, p.x);
    float sw = a + uTime * 1.6 + 3.0 / (r + 0.25);
    float n = noise(vec2(sw * 1.6, r * 5.0 - uTime * 1.2)) * 0.6 + noise(vec2(sw * 3.3, r * 9.0 + uTime)) * 0.4;
    float arms = 0.5 + 0.5 * sin(sw * 3.0 + n * 3.0);
    vec3 col = mix(uB, uA, arms * n);
    float core = smoothstep(0.55, 0.0, r);
    col += vec3(1.0, 0.85, 0.6) * core * 0.9;
    float edge = smoothstep(uOpen, uOpen - 0.12, r);
    float rim = smoothstep(uOpen - 0.2, uOpen - 0.02, r) * edge;
    col += uA * rim * 1.8;
    gl_FragColor = vec4(col * (0.9 + arms * 0.6), edge * (0.78 + 0.22 * n));
  }`;

const ARCH_FRAG = /* glsl */`
  uniform float uTime; uniform float uOpen; uniform vec3 uA; uniform vec3 uB;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.05 + vec2(1.7, 3.1); a *= 0.5; }
    return v;
  }
  void main() {
    // Exakte Torbogen-Maske (passend zu portal_travel_gate.glb: Breite 2.36m, Höhe 3.56m, Bogen ab y=0.67)
    vec2 p = vec2((vUv.x - 0.5) * 2.0, vUv.y);
    float archCenterY = 0.65;
    float archR = 1.0;
    float d;
    if (p.y > archCenterY) {
      vec2 q = vec2(p.x, (p.y - archCenterY) / (1.0 - archCenterY));
      d = length(q) - archR;
    } else {
      d = max(abs(p.x) - 1.0, -p.y);
    }
    // Sanftes Öffnen von innen nach außen
    float maskEdge = mix(-0.95, 0.0, uOpen);
    if (d > maskEdge) discard;
    float inside = smoothstep(maskEdge, maskEdge - 0.10, d);
    float rim = smoothstep(maskEdge - 0.16, maskEdge - 0.02, d) * inside;

    // Aufsteigende Geflecht-Schleier & sanfter Wirbel im Zentrum
    vec2 center = vec2(p.x, (p.y - 0.48) * 1.35);
    float r = length(center);
    float ang = atan(center.y, center.x);
    float swirl = ang + uTime * 1.15 + 2.2 / (r + 0.35);
    float w1 = fbm(vec2(p.x * 2.4 + sin(uTime * 0.5 + p.y * 3.0) * 0.35, p.y * 3.6 - uTime * 0.85));
    float w2 = fbm(vec2(swirl * 1.25, r * 4.2 - uTime * 0.9));
    float ribbons = smoothstep(0.28, 0.82, w1 * 0.55 + w2 * 0.65);

    // Funkelnde aufsteigende Glut-/Sternenfunken
    vec2 spGrid = vec2(p.x * 11.0, p.y * 16.0 - uTime * 2.4);
    float spark = smoothstep(0.94, 0.995, noise(spGrid)) * (0.6 + 0.4 * sin(uTime * 6.0 + p.y * 12.0));

    vec3 col = mix(uB, uA, ribbons);
    col += mix(uA, vec3(1.0, 0.92, 0.72), 0.55) * smoothstep(0.62, 0.0, r) * 0.65;
    col += mix(uA, vec3(1.0, 0.88, 0.62), 0.4) * rim * 1.9;
    col += vec3(1.0, 0.92, 0.75) * spark * 1.6;
    float alpha = inside * (0.72 + 0.24 * ribbons + 0.25 * rim) * smoothstep(0.0, 0.14, p.y);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.96));
  }`;

export class Portal {
  constructor() {
    this.field = null;     // portal object in the field
    this.back = null;      // return portal in town
    this.cd = 0;
    this.casting = null;
    this.arrival = null;   // pending placement after a portal load
    this.uses = 0;
  }

  get saved() { return (G.character && G.character.portal) || null; }

  // ------------------------------------------------------------------ objects
  _make(x, z, rot, opts = {}) {
    const g = new THREE.Group();
    g.position.set(x, groundY(x, z), z);
    g.rotation.y = rot;
    const inArch = Boolean(opts.inArch);
    let mat, disc;
    if (inArch) {
      // Kein altes portal_ring-Modell in Hallstein — stattdessen passgenauer Torbogen-Energieschleier!
      mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uOpen: { value: 0 },
          uA: { value: new THREE.Color(opts.colorA ?? 0x70c8ff) },
          uB: { value: new THREE.Color(opts.colorB ?? 0x101c3a) },
        },
        vertexShader: SWIRL_VERT,
        fragmentShader: ARCH_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      disc = new THREE.Mesh(new THREE.PlaneGeometry(2.34, 3.54), mat);
      disc.position.set(0, 2.24, 0);
      disc.renderOrder = 3;
      g.add(disc);
    } else {
      const ring = cloneNode('portal_ring');
      if (ring) g.add(ring);
      const node = kitNode('portal_ring');
      const ex = (node && node.userData) || {};
      const c = (ex.anchors && ex.anchors.center) || [0, 1.75, 0];
      const rad = ex.portal_radius || 1.1;
      mat = new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uOpen: { value: 0 }, uA: { value: new THREE.Color(opts.colorA ?? 0xff9a3a) }, uB: { value: new THREE.Color(opts.colorB ?? 0x2a0c3a) } },
        vertexShader: SWIRL_VERT, fragmentShader: SWIRL_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      });
      disc = new THREE.Mesh(new THREE.PlaneGeometry(rad * 2, rad * 2), mat);
      disc.position.set(c[0], c[1], c[2]);
      disc.renderOrder = 3;
      g.add(disc);
    }
    root().add(g);
    const P = {
      g, disc, mat, x, z, rot, t: 0, open: 0, armed: false, opts,
      colliders: inArch ? [] : [-1.45, 1.45].map((lx) => addCollider(x + Math.cos(rot) * lx, z - Math.sin(rot) * lx, 0.5)),
      light: G.lights ? G.lights.add({ x, y: 2.2, z, color: opts.light ?? 0xff8a3a, intensity: 16, distance: 10, flicker: 0.08, priority: 0.6 }) : null,
      loop: G.audio?.loop ? G.audio.loop('world_portal_loop', { x, z }) : null,
      handle: null,
    };
    try { G.ui?.map?.addMarker?.({ id: 'ws:portal:' + (opts.kind || 'p'), x, z, kind: 'poi', label: opts.label || 'Town Portal', color: '#ffb46a' }); } catch (e) { /* optional */ }
    P.handle = G.interact?.add({
      id: 'portal:' + (opts.kind || 'p'), x, z, r: 1.0, y: 3.6, label: opts.label || 'Town Portal', sub: opts.sub || '', color: '#ffb46a',
      onUse: () => this._enter(P),
    });
    return P;
  }

  _destroy(P) {
    if (!P) return;
    root().remove(P.g);
    P.disc.geometry.dispose(); P.mat.dispose();
    for (const c of P.colliders) removeCollider(c);
    try { P.light?.remove?.(); } catch (e) { /* pool cleared */ }
    try { P.loop?.stop?.(); } catch (e) { /* gone */ }
    P.handle?.remove();
    try { G.ui?.map?.removeMarker?.('ws:portal:' + (P.opts.kind || 'p')); } catch (e) { /* optional */ }
  }

  // ------------------------------------------------------------------ open (T / scroll)
  open() {
    const p = G.player, c = G.character;
    if (!p || !p.alive || G.state !== 'playing' || !c || !G.world.current) return false;
    if (this.casting) return false;
    const here = G.world.current;
    if (here.id === 'town') { G.ui?.toast?.('You are already within the walls of Hallstein.', 2.5); G.audio?.play?.('ui_error'); return false; }
    if (!G.world.has('town')) { G.ui?.toast?.('The way to Hallstein is lost.', 2.5); G.audio?.play?.('ui_error'); return false; }
    if (G.chests?.ambush) { G.ui?.toast?.('The curse holds the portal shut. Kill them first.', 2.5); G.audio?.play?.('ui_error'); return false; }
    // inside a rift no return portal can be anchored (the rift is gone once left): T tears the hero out instead —
    // press twice within 3 s to abandon the run (no scroll used); the rift's own portal home opens after the guardian
    if (here.id === 'rift' && G.rift && typeof G.rift.goHome === 'function') {
      const now = performance.now();
      if (!this._riftAsk || now - this._riftAsk > 3000) { this._riftAsk = now; G.ui?.toast?.('Press T again to tear free of the rift (the run is abandoned).', 3); return false; }
      this._riftAsk = 0;
      G.audio?.play?.('world_portal_open', { x: p.pos.x, z: p.pos.z });
      G.fx?.column?.(p.pos.x, p.pos.z, { color: 0x9a66ff, height: 9, dur: 0.9, width: 1.4 });
      G.events.emit('portal:used', { to: 'town', rift: true });
      G.rift.goHome();
      return true;
    }
    const scrolls = typeof c.scrolls === 'number' ? c.scrolls : null;
    if (scrolls !== null) {
      if (scrolls <= 0) { G.ui?.toast?.('No Town Portal scrolls. Buy more from the merchant.', 3); G.audio?.play?.('ui_error'); return false; }
    } else if (this.cd > 0) { G.ui?.toast?.(`The portal rune is still cooling (${Math.ceil(this.cd)} s).`, 2); G.audio?.play?.('ui_error'); return false; }
    if (scrolls !== null) { c.scrolls = scrolls - 1; G.events.emit('scrolls:changed', { count: c.scrolls }); }
    else this.cd = COOLDOWN;
    // cast: the hero channels for 0.7 s, then the ring rises
    p.stop?.();
    p.lockMovement?.(0.7);
    p.model?.play?.('CastOmni', { once: true, fade: 0.08 });
    G.audio?.play?.('world_portal_open', { x: p.pos.x, z: p.pos.z });
    G.fx?.column?.(p.pos.x, p.pos.z, { color: 0xff9a4a, height: 9, dur: 0.9, width: 1.4 });
    G.fx?.burst?.('portal', p.pos.x, 0.6, p.pos.z, { count: 26, color: 0xffa050 });
    this.casting = { t: 0.65 };
    return true;
  }

  _spawnField() {
    const p = G.player, c = G.character, here = G.world.current;
    if (!p || !c || !here) return;
    // in front of the hero, facing the camera
    const fx = Math.sin(p.rot), fz = Math.cos(p.rot);
    let spot = null;
    for (const d of [2.6, 3.2, 2.0, 3.8, 4.6]) {
      for (const s of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.6, -2.6, Math.PI]) {
        const ang = Math.atan2(fx, fz) + s;
        const x = p.pos.x + Math.sin(ang) * d, z = p.pos.z + Math.cos(ang) * d;
        if ((!G.nav || G.nav.isWalkable(x, z, 0.9)) && clearOfObjects(x, z, 1.8)) { spot = { x, z }; break; }
      }
      if (spot) break;
    }
    if (!spot) spot = G.nav ? G.nav.nearestWalkable(p.pos.x + fx * 2.6, p.pos.z + fz * 2.6, 0.6, 6) || { x: p.pos.x + fx * 2, z: p.pos.z + fz * 2 } : { x: p.pos.x + fx * 2, z: p.pos.z + fz * 2 };
    const rot = this._faceCamera(spot.x, spot.z);
    this.close(false);
    c.portal = {
      area: here.id,
      level: here.level,
      seed: here.seed,
      x: +p.pos.x.toFixed(2),
      z: +p.pos.z.toFixed(2),
      px: +spot.x.toFixed(2),
      pz: +spot.z.toFixed(2),
      rot: +rot.toFixed(3),
      isProvinceDungeon: !!G.isProvinceDungeon,
      province: G.playerZone || G.character?.playerZone
    };
    this.field = this._make(spot.x, spot.z, rot, { kind: 'field', label: 'Town Portal', sub: 'To Hallstein' });
    G.fx?.ring?.(spot.x, spot.z, 0xff9a4a, 3.5, 0.6, { startRadius: 0.4, thickness: 0.3, intensity: 1.8 });
    G.fx?.lightFlash?.(spot.x, 1.8, spot.z, 0xffa050, 26, 10, 0.5);
    G.cam?.shake?.(0.1, 0.18);
    G.events.emit('portal:opened', { area: here.id, x: spot.x, z: spot.z });
    G.save?.autosave?.('portal');
  }

  _faceCamera(x, z) {
    const cam = G.camera;
    if (!cam) return 0;
    return Math.atan2(cam.position.x - x, cam.position.z - z);
  }

  /** Close every portal (and forget the saved one when forget = true). */
  close(forget = true) {
    this._destroy(this.field); this.field = null;
    this._destroy(this.back); this.back = null;
    if (forget && G.character) G.character.portal = null;
  }

  // ------------------------------------------------------------------ travel
  async _enter(P) {
    const c = G.character;
    if (!P || !c || this._busy) return;
    const p = G.player;
    if (p) { G.fx?.burst?.('portal', p.pos.x, 0.8, p.pos.z, { count: 30, color: 0xffa050 }); G.fx?.column?.(p.pos.x, p.pos.z, { color: 0xffa050, height: 8, dur: 0.6 }); }
    G.audio?.play?.('world_portal_travel', p ? { x: p.pos.x, z: p.pos.z } : {});
    this._busy = true;
    this.uses++;
    try {
      if (P === this.field) {
        this.arrival = { kind: 'town' };
        G.events.emit('portal:used', { to: 'town' });
        await G.world.load('town', { entry: 'portal' });
      } else if (P === this.back && c.portal) {
        const s = c.portal;
        this.arrival = { kind: 'back', area: s.area, x: s.x, z: s.z };
        G.events.emit('portal:used', { to: s.area });
        if (s.isProvinceDungeon) {
          G.isProvinceDungeon = true;
          G.playerReturnArea = 'province';
        }
        await G.world.load(s.area, {
          level: s.level,
          seed: s.seed,
          x: s.x,
          z: s.z,
          entry: 'portal',
          isProvinceDungeon: !!s.isProvinceDungeon,
          province: s.province || G.playerZone
        });
      }
    } catch (e) { console.error('[portal] travel', e); }
    finally { this._busy = false; }
  }

  /** Town spot for the return portal: town_portal structure → built.portalSpot → near the town waypoint → near the spawn. */
  _townSpot(built) {
    const tPortal = G.townStructures?.getStructureDef?.('town_portal');
    if (tPortal && Number.isFinite(tPortal.x) && Number.isFinite(tPortal.z)) return { x: tPortal.x, z: tPortal.z };
    if (built && built.portalSpot && Number.isFinite(built.portalSpot.x)) return { x: built.portalSpot.x, z: built.portalSpot.z };
    const wp = G.waypoints?.defs.get('town');
    const cands = [];
    if (wp && Number.isFinite(wp.x)) cands.push([wp.x + 4.5, wp.z], [wp.x - 4.5, wp.z], [wp.x, wp.z + 4.5]);
    const sp = built && built.spawn;
    if (sp) cands.push([sp.x + 3.5, sp.z], [sp.x - 3.5, sp.z], [sp.x, sp.z - 3.5]);
    for (const [x, z] of cands) if (!G.nav || G.nav.isWalkable(x, z, 0.9)) return { x, z };
    const s = G.nav && sp ? G.nav.nearestWalkable(sp.x + 3, sp.z, 0.6, 10) : null;
    return s || (sp ? { x: sp.x + 3, z: sp.z } : { x: 0, z: 0 });
  }

  /** area:enter — rebuild the open portal(s) and place an arriving hero. */
  onEnter(built) {
    const cur = G.world.current, c = G.character, s = c && c.portal;
    const arr = this.arrival; this.arrival = null;
    if (!c) return;
    if (arr && arr.kind === 'back' && s && cur.id === s.area) {
      // back at the saved spot: the portal has done its work
      c.portal = null;
      const p = G.player;
      if (p && G.nav && !G.nav.isWalkable(p.pos.x, p.pos.z, p.radius)) { const q = G.nav.nearestWalkable(s.x, s.z, p.radius, 6); if (q) { p.placeAt(q.x, q.z, p.rot); G.cam?.snap?.(); } }
      if (p) { G.fx?.burst?.('portal', p.pos.x, 0.6, p.pos.z, { count: 26, color: 0xffa050 }); G.fx?.column?.(p.pos.x, p.pos.z, { color: 0xffa050, height: 8, dur: 0.7 }); }
      G.save?.autosave?.('portal');
      return;
    }
    if (!s) return;
    if (cur.id === 'town') {
      const spot = this._townSpot(built);
      const tPortal = G.townStructures?.getStructureDef?.('town_portal');
      const hasArch = Boolean(tPortal);
      const rot = hasArch ? (tPortal.rot || 0) : this._faceCamera(spot.x, spot.z);
      const name = (G.t?.(`areas.${s.area}`) || G.world.registry.get(s.area)?.name || s.area) + (s.level > 1 && s.area !== 'greyfields' ? ` — ${G.t?.('common.level') || 'Level'} ${s.level}` : '');
      this.back = this._make(spot.x, spot.z, rot, { kind: 'back', inArch: hasArch, label: 'Portal', sub: 'Zurück nach ' + name, colorA: 0x6ec8ff, colorB: 0x161238, light: 0x7ab8ff });
      if (arr && arr.kind === 'town') {
        const p = G.player;
        const tx = spot.x + Math.sin(rot) * 2.6, tz = spot.z + Math.cos(rot) * 2.6;
        const q = G.nav ? G.nav.nearestWalkable(tx, tz, p.radius, 6) : { x: tx, z: tz };
        if (p && q) { p.placeAt(q.x, q.z, rot); G.cam?.snap?.(); G.fx?.burst?.('portal', q.x, 0.6, q.z, { count: 26, color: 0xffa050 }); }
      }
    } else if (cur.id === s.area && String(cur.seed) === String(s.seed) && cur.level === s.level && Number.isFinite(s.px)) {
      this.field = this._make(s.px, s.pz, s.rot || 0, { kind: 'field', label: 'Town Portal', sub: 'To Hallstein' });
      this.field.open = 1; this.field.armed = false;
    }
  }

  update(dt, rdt) {
    if (this.cd > 0) this.cd = Math.max(0, this.cd - dt);
    if (this.casting) {
      this.casting.t -= dt;
      if (this.casting.t <= 0) { this.casting = null; this._spawnField(); }
    }
    const p = G.player;
    for (const P of [this.field, this.back]) {
      if (!P) continue;
      P.t += dt;
      P.open = Math.min(1, P.open + dt / 0.6);
      P.mat.uniforms.uTime.value = P.t;
      P.mat.uniforms.uOpen.value = 0.15 + 0.85 * (1 - Math.pow(1 - P.open, 3));
      if (P.light) P.light.set({ intensity: 14 * P.open * (0.85 + Math.sin(P.t * 5) * 0.15) });
      // walk-in trigger (armed once the hero has been outside it)
      if (!p || G.state !== 'playing' || !p.alive || G.world.loadingPromise) continue;
      const d = Math.hypot(p.pos.x - P.x, p.pos.z - P.z);
      // walking through it toward something else (e.g. a drop beyond it) does not enter; clicking it still does
      const passing = p.dest && Math.hypot(p.dest.x - P.x, p.dest.z - P.z) > 2.5;
      if (d > ENTER_R + 0.6) P.armed = true;
      else if (d < ENTER_R && P.armed && P.open >= 1 && !passing) { P.armed = false; this._enter(P); }
    }
    // T key
    if (G.state === 'playing' && G.input && G.input.pressed && G.input.pressed('portal')) this.open();
  }

  /** area:exit — portal objects belong to the area being left. */
  clear() {
    this._destroy(this.field); this.field = null;
    this._destroy(this.back); this.back = null;
    this.casting = null;
  }

  info() { return { saved: this.saved, field: !!this.field, back: !!this.back, cd: +this.cd.toFixed(1), uses: this.uses }; }
}

export { TAU };
